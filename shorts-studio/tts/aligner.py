"""Local word-level alignment engine producing karaoke-compatible `words.json`.

Design rules (AGENTS.md §5 & Phase 3 §7):
- Uses ACTUAL WAV audio bytes as alignment input (never estimates word timing by
  dividing sentence duration or counting syllables!).
- Decodes WAV via Python stdlib `wave` -> 16 kHz mono float32 numpy array,
  bypassing PyAV 19.x (`metadata_errors` TypeError with faster-whisper 1.2.1).
- NEVER modifies the original WAV audio (no time-stretch, no pitch-shift).
- Preserves the original reference transcript spelling, casing, and punctuation
  (strips angle-bracket inline vocal tags like `<short pause>` before matching).
- Reconciles Indonesian number words against numeric/clock ASR tokens (`tts/numbers_id.py`)
  and splits compound tokens ONLY via measured acoustic RMS valleys when real waveform
  samples are supplied — keeping ambiguous / reconciled tokens honestly marked
  `alignment_status = "needs_review"`.
- Snaps post-pause sentence-opening words where Whisper includes leading silence up to
  the actual acoustic speech onset (first 10 ms hop >= RMS threshold).
- NEVER fabricates fake interpolated timestamps for unmatched/missing words!
  Unmatched reference words are recorded transparently in `unaligned_reference_words`
  with `start: null, end: null, duration: null` and raise `alignment_summary.status`
  to `"needs_review"`.
- Uses JS-exact rounding `frame_at(s, fps=30) = math.floor(s * fps + 0.5)` to
  match TypeScript `Math.round(seconds * fps)` with zero cumulative drift.
"""

from __future__ import annotations

import difflib
import json
import math
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Mapping, Sequence

import numpy as np

from .config import DEFAULT_FPS, DEFAULT_LANGUAGE, DEFAULT_NARRATOR_ID, strip_inline_vocal_tags
from .numbers_id import expand_asr_numeric_candidates
from .wav_utils import decode_wav_to_16k_mono_float32

WORDS_SCHEMA_VERSION = "1.0.0"
ROUNDING_POLICY = "Math.round(seconds * fps)"
_STRIP_PUNCT_RE = re.compile(r"^[^\w]+|[^\w]+$", re.UNICODE)
_NON_ALNUM_RE = re.compile(r"[^\w]", re.UNICODE)


def frame_at(seconds: float, fps: int = DEFAULT_FPS) -> int:
    """JS-exact `Math.round(seconds * fps)` (half toward +infinity, zero drift)."""
    if not math.isfinite(seconds):
        raise ValueError(f"frame_at expected finite seconds, got {seconds!r}")
    if fps <= 0:
        raise ValueError(f"frame_at expected positive fps, got {fps!r}")
    return int(math.floor(seconds * fps + 0.5))


def normalize_token(token: str) -> str:
    """Normalize a word token for order-preserving transcript comparison."""
    nfc = unicodedata.normalize("NFC", token).lower().strip()
    stripped = _STRIP_PUNCT_RE.sub("", nfc)
    # Keep hyphenated Indonesian reduplications (e.g., 'tiba-tiba') comparable even if split/joined
    return _NON_ALNUM_RE.sub("", stripped)


def tokenize_reference_transcript(transcript: str) -> list[str]:
    """Split spoken transcript into tokens preserving original punctuation/casing."""
    spoken = strip_inline_vocal_tags(transcript)
    if not spoken:
        return []
    return [tok for tok in re.split(r"\s+", spoken) if tok.strip()]


@dataclass(frozen=True)
class RawAlignedToken:
    """Raw word timestamp produced by a local audio aligner (e.g. faster-whisper)."""

    word: str
    start: float
    end: float
    probability: float | None = None


TranscribeFn = Callable[[np.ndarray, int, str], Sequence[RawAlignedToken]]


def make_faster_whisper_transcriber(
    *,
    model_size_or_path: str = "small",
    device: str = "cpu",
    compute_type: str = "int8",
    local_files_only: bool = True,
    beam_size: int = 5,
    vad_filter: bool = False,
) -> TranscribeFn:
    """Create a local `faster-whisper` word-timestamp transcriber.

    Defaults to `local_files_only=True` so no large model downloads trigger silently.
    Receives pre-decoded 16 kHz mono float32 samples (bypasses PyAV).
    """
    from faster_whisper import WhisperModel  # type: ignore

    model = WhisperModel(
        model_size_or_path,
        device=device,
        compute_type=compute_type,
        local_files_only=local_files_only,
    )

    def _run(samples: np.ndarray, sample_rate: int, language: str) -> list[RawAlignedToken]:
        assert sample_rate == 16000, "faster-whisper expects 16 kHz mono float32 audio."
        lang_code = language.split("-")[0].lower() if language else "id"
        segments, _info = model.transcribe(
            samples,
            language=lang_code,
            word_timestamps=True,
            vad_filter=vad_filter,
            beam_size=beam_size,
            condition_on_previous_text=True,
        )
        tokens: list[RawAlignedToken] = []
        for seg in segments:
            for w in getattr(seg, "words", None) or []:
                txt = str(w.word).strip()
                if not txt:
                    continue
                s = float(w.start)
                e = max(s, float(w.end))
                prob = float(w.probability) if getattr(w, "probability", None) is not None else None
                tokens.append(RawAlignedToken(word=txt, start=s, end=e, probability=prob))
        return tokens

    return _run


def _token_similarity(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    return difflib.SequenceMatcher(None, a, b).ratio()


def find_acoustic_onset(
    samples: np.ndarray,
    sr: int,
    t_start: float,
    t_end: float,
    *,
    thresh: float = 0.016,
    window_s: float = 0.020,
    hop_s: float = 0.010,
    lead_in_s: float = 0.020,
    min_tail_s: float = 0.120,
) -> float:
    """Find first 10 ms hop inside `[t_start, t_end - min_tail_s]` whose RMS >= `thresh`."""
    win = max(1, int(round(window_s * sr)))
    hop = max(1, int(round(hop_s * sr)))
    i0 = max(0, int(round(t_start * sr)))
    i_max = max(i0, min(len(samples) - win, int(round((t_end - min_tail_s) * sr))))
    if i_max < i0 or len(samples) < win:
        return round(float(t_start), 4)
    for i in range(i0, i_max + 1, hop):
        seg = samples[i : i + win]
        rms = float(np.sqrt(np.mean(seg * seg)))
        if rms >= thresh:
            return round(max(float(t_start), i / float(sr) - lead_in_s), 4)
    return round(float(t_start), 4)


def find_acoustic_rms_split_points(
    samples: np.ndarray,
    sr: int,
    t_start: float,
    t_end: float,
    num_parts: int,
    *,
    min_part_s: float = 0.06,
    window_s: float = 0.020,
    hop_s: float = 0.005,
) -> tuple[list[float], list[float], bool] | None:
    """Locate `num_parts - 1` acoustic RMS valley boundaries inside `[t_start, t_end]`.

    Returns `(boundaries_s, valley_rms_values, has_clear_valleys)` or `None` if the
    span is too short or silent to support genuine acoustic splitting.
    Note: Does NOT invent splits on flat/zero waveforms (`peak_rms < 1e-4`).
    """
    if num_parts < 2:
        return [], [], True
    dur = float(t_end - t_start)
    if dur < num_parts * min_part_s:
        return None
    i0 = max(0, int(round(t_start * sr)))
    i1 = min(len(samples), int(round(t_end * sr)))
    win = max(1, int(round(window_s * sr)))
    hop = max(1, int(round(hop_s * sr)))
    if i1 - i0 < win * 2:
        return None

    times: list[float] = []
    rms_vals: list[float] = []
    for idx in range(i0, i1 - win + 1, hop):
        seg = samples[idx : idx + win]
        times.append((idx + 0.5 * win) / float(sr))
        rms_vals.append(float(np.sqrt(np.mean(seg * seg))))
    if len(rms_vals) < num_parts + 1:
        return None

    arr = np.asarray(rms_vals, dtype=np.float32)
    peak_rms = float(np.max(arr))
    if peak_rms < 1e-4:
        return None

    # Gentle 3-frame smoothing to avoid single-sample zero-crossing artifacts
    if len(arr) >= 3:
        smooth = np.convolve(arr, np.array([0.25, 0.5, 0.25], dtype=np.float32), mode="same")
    else:
        smooth = arr

    boundaries: list[float] = []
    valleys: list[float] = []
    prev_t = float(t_start)
    clear_all = True

    for k in range(1, num_parts):
        center = t_start + dur * (k / float(num_parts))
        half_span = dur / (1.8 * num_parts)
        lo_t = max(prev_t + min_part_s, center - half_span)
        hi_t = min(t_end - (num_parts - k) * min_part_s, center + half_span)
        if hi_t < lo_t:
            return None
        cand_indices = [j for j, tj in enumerate(times) if lo_t <= tj <= hi_t]
        if not cand_indices:
            return None
        best_j = min(cand_indices, key=lambda j: float(smooth[j]))
        bt = round(times[best_j], 4)
        v_rms = round(float(smooth[best_j]), 5)
        # Check valley contrast vs local peak
        local_peak = max(float(np.max(smooth[cand_indices])), 1e-6)
        if v_rms / local_peak > 0.88:
            clear_all = False
        boundaries.append(bt)
        valleys.append(v_rms)
        prev_t = bt

    return boundaries, valleys, clear_all


def apply_post_pause_onset_snaps(
    words: list[dict[str, Any]],
    samples_16k: np.ndarray,
    *,
    sample_rate: int = 16000,
    fps: int = DEFAULT_FPS,
    pause_threshold_s: float = 0.40,
    min_word_duration_s: float = 0.25,
    rms_threshold: float = 0.016,
    min_shift_s: float = 0.10,
    min_remaining_s: float = 0.18,
) -> list[dict[str, Any]]:
    """Trim Whisper leading silence on post-pause words to actual acoustic speech onset.

    Mutates `words` in place (updating `start`, `start_time`, `duration`, `start_frame`
    via `frame_at`) and returns structured details for every snap applied.
    """
    snaps: list[dict[str, Any]] = []
    prev_end = 0.0
    for idx, w in enumerate(words):
        s = float(w["start"])
        e = float(w["end"])
        is_post_pause = (idx == 0) or ((s - prev_end) >= pause_threshold_s)
        if is_post_pause and (e - s) > min_word_duration_s:
            snapped = find_acoustic_onset(
                samples_16k,
                sample_rate,
                s,
                e,
                thresh=rms_threshold,
            )
            if (snapped - s) >= min_shift_s and (e - snapped) >= min_remaining_s:
                snaps.append(
                    {
                        "index": w["index"],
                        "reference_index": w.get("reference_index", w["index"]),
                        "word": w["word"],
                        "whisper_start": round(s, 4),
                        "acoustic_onset": round(snapped, 4),
                        "shift_ms": int(round((snapped - s) * 1000)),
                    }
                )
                s_new = round(snapped, 6)
                w["start"] = s_new
                w["start_time"] = s_new
                w["duration"] = round(max(0.0, e - s_new), 6)
                w["start_frame"] = frame_at(s_new, fps)
                w["onset_snapped_ms"] = int(round((snapped - s) * 1000))
        prev_end = float(w["end"])
    return snaps


def align_tokens_to_reference(
    reference_tokens: Sequence[str],
    asr_tokens: Sequence[RawAlignedToken],
    *,
    audio_duration: float,
    fps: int = DEFAULT_FPS,
    narrator_id: str = DEFAULT_NARRATOR_ID,
    low_confidence_threshold: float = 0.60,
    fuzzy_match_threshold: float = 0.72,
    default_block_id: str = "B01",
    default_delivery: str | None = None,
    reconcile_indonesian_numbers: bool = True,
    audio_samples_16k: np.ndarray | None = None,
    sample_rate: int = 16000,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Order-preserving reconciliation between reference transcript and ASR timestamps.

    Rules:
    - Exact normalized matches -> preserve reference spelling/punctuation + real ASR timestamp.
    - Indonesian numeric ASR tokens (`"2"`, `"13,"`, `"02:13"`, `"1984"`) matched against
      spelled-out Indonesian reference words via `tts/numbers_id.py`:
        * 1-to-1 digit match -> real ASR timestamp, `match_kind="asr_digit_exact"`,
          honestly marked `alignment_status="needs_review"`.
        * 1-to-N compound digit match -> split ONLY via measured acoustic RMS valleys
          when `audio_samples_16k` is supplied (`match_kind="asr_digit_rms_split"`,
          `alignment_status="needs_review"`). Without waveform samples, never invents
          synthetic splits!
    - Compound word merges (`"tiba-tiba"` <-> `["tiba", "tiba"]`) & acoustic compound splits
      (`["di", "dalam"]` <-> `"didalam"` when waveform is present).
    - Monotonic fuzzy pairing (>= `fuzzy_match_threshold`) -> `alignment_status="needs_review"`.
    - Unmatched reference words -> NEVER invent fake timestamps! Logged in
      `unaligned_reference_words` (`start=None`).
    """
    ref_norm = [normalize_token(t) for t in reference_tokens]
    asr_norm = [normalize_token(t.word) for t in asr_tokens]

    matcher = difflib.SequenceMatcher(None, ref_norm, asr_norm, autojunk=False)
    aligned_words: list[dict[str, Any]] = []
    unaligned_ref: list[dict[str, Any]] = []
    extra_asr: list[dict[str, Any]] = []
    mismatches: list[dict[str, Any]] = []

    exact_count = 0
    fuzzy_count = 0
    digit_reconciled_count = 0
    compound_split_count = 0
    low_conf_count = 0

    def _append_word(
        ref_idx: int,
        ref_word: str,
        tok: RawAlignedToken,
        match_kind: str,
        similarity: float,
        *,
        force_needs_review: bool = False,
        extra_fields: Mapping[str, Any] | None = None,
    ) -> None:
        nonlocal low_conf_count
        start_s = round(max(0.0, min(float(tok.start), audio_duration)), 6)
        end_s = round(max(start_s, min(float(tok.end), audio_duration)), 6)
        dur_s = round(max(0.0, end_s - start_s), 6)
        conf = round(float(tok.probability), 4) if tok.probability is not None else None
        is_low_conf = conf is not None and conf < low_confidence_threshold
        if is_low_conf:
            low_conf_count += 1
        status = (
            "auto_aligned"
            if (match_kind == "exact" and not is_low_conf and not force_needs_review)
            else "needs_review"
        )

        entry: dict[str, Any] = {
            "index": len(aligned_words),
            "reference_index": ref_idx,
            "word": ref_word,
            "start": start_s,
            "end": end_s,
            "duration": dur_s,
            # Remotion WordTiming compatible fields (cartoon-short-kit/src/lib/types.ts)
            "narrator_id": narrator_id,
            "block_id": default_block_id,
            "start_time": start_s,
            "end_time": end_s,
            "start_frame": frame_at(start_s, fps),
            "end_frame": frame_at(end_s, fps),
            "confidence": conf,
            "alignment_status": status,
            "match_kind": match_kind,
            "similarity": round(similarity, 4),
            "emphasis": False,
            "is_foreign": False,
        }
        if default_delivery:
            entry["delivery"] = default_delivery
        if match_kind != "exact":
            entry["asr_word"] = tok.word
        if extra_fields:
            entry.update(extra_fields)
        aligned_words.append(entry)

    def _reconcile_replace_block(ref_slice: list[int], asr_slice: list[int]) -> None:
        nonlocal exact_count, fuzzy_count, digit_reconciled_count, compound_split_count

        # 1. Handle 1 ref <-> >=2 ASR compound merge like "tiba-tiba" <-> ["tiba", "tiba"]
        if len(ref_slice) == 1 and len(asr_slice) >= 2:
            joined_asr = "".join(asr_norm[j] for j in asr_slice)
            sim = _token_similarity(ref_norm[ref_slice[0]], joined_asr)
            if sim >= fuzzy_match_threshold:
                merged_probs = [
                    asr_tokens[j].probability
                    for j in asr_slice
                    if asr_tokens[j].probability is not None
                ]
                merged_tok = RawAlignedToken(
                    word=" ".join(asr_tokens[j].word for j in asr_slice),
                    start=asr_tokens[asr_slice[0]].start,
                    end=asr_tokens[asr_slice[-1]].end,
                    probability=(sum(merged_probs) / len(merged_probs)) if merged_probs else None,
                )
                if sim == 1.0:
                    exact_count += 1
                    _append_word(ref_slice[0], reference_tokens[ref_slice[0]], merged_tok, "exact", 1.0)
                else:
                    fuzzy_count += 1
                    _append_word(ref_slice[0], reference_tokens[ref_slice[0]], merged_tok, "fuzzy_merged", sim)
                return

        # 2. Scan for ordered Indonesian numeric token matches & compound acoustic splits
        #    inside `replace` regions (preserving exact monotonicity!).
        n_r, n_a = len(ref_slice), len(asr_slice)
        # Candidate multi-or-single ref anchors: (r_pos, r_len, a_pos, kind, label)
        anchors: list[tuple[int, int, int, str, str]] = []
        r_cursor = 0
        a_cursor = 0
        while r_cursor < n_r and a_cursor < n_a:
            found_anchor: tuple[int, int, int, str, str] | None = None
            for ap in range(a_cursor, n_a):
                tok = asr_tokens[asr_slice[ap]]
                # 2a. Indonesian number / clock expansion
                if reconcile_indonesian_numbers:
                    num_cands = expand_asr_numeric_candidates(tok.word)
                    if num_cands:
                        # Prefer longest matching reference span
                        num_cands_sorted = sorted(num_cands, key=len, reverse=True)
                        for rp in range(r_cursor, n_r):
                            for cand_words in num_cands_sorted:
                                k = len(cand_words)
                                if rp + k <= n_r:
                                    ref_window = [ref_norm[ref_slice[rp + off]] for off in range(k)]
                                    if ref_window == cand_words:
                                        kind = "asr_digit_exact" if k == 1 else "asr_digit_rms_split"
                                        found_anchor = (rp, k, ap, kind, tok.word)
                                        break
                            if found_anchor:
                                break
                if found_anchor:
                    break
                # 2b. Non-numeric compound split: >=2 ref words joined == 1 ASR token (e.g. "di dalam" <-> "didalam")
                if audio_samples_16k is not None and len(asr_norm[asr_slice[ap]]) >= 4:
                    an = asr_norm[asr_slice[ap]]
                    for rp in range(r_cursor, n_r - 1):
                        for k in (2, 3):
                            if rp + k <= n_r:
                                joined_ref = "".join(ref_norm[ref_slice[rp + off]] for off in range(k))
                                if joined_ref == an:
                                    found_anchor = (rp, k, ap, "compound_rms_split", tok.word)
                                    break
                        if found_anchor:
                            break
                if found_anchor:
                    break
            if not found_anchor:
                break
            rp, k, ap, kind, label = found_anchor
            anchors.append(found_anchor)
            r_cursor = rp + k
            a_cursor = ap + 1

        if anchors:
            prev_r = 0
            prev_a = 0
            for rp, k, ap, kind, label in anchors:
                if rp > prev_r or ap > prev_a:
                    _dp_pair_slice(ref_slice[prev_r:rp], asr_slice[prev_a:ap])
                tok = asr_tokens[asr_slice[ap]]
                if k == 1:
                    ri = ref_slice[rp]
                    digit_reconciled_count += 1
                    _append_word(
                        ri,
                        reference_tokens[ri],
                        tok,
                        "asr_digit_exact",
                        1.0,
                        force_needs_review=True,
                    )
                    mismatches.append(
                        {
                            "type": "indonesian_number_reconciled",
                            "reference_index": ri,
                            "reference_word": reference_tokens[ri],
                            "asr_word": tok.word,
                            "match_kind": "asr_digit_exact",
                        }
                    )
                else:
                    split_res = (
                        find_acoustic_rms_split_points(
                            audio_samples_16k, sample_rate, tok.start, tok.end, k
                        )
                        if audio_samples_16k is not None
                        else None
                    )
                    if split_res is not None:
                        bounds, valleys, clear_valleys = split_res
                        edges = [float(tok.start)] + bounds + [float(tok.end)]
                        for off in range(k):
                            ri = ref_slice[rp + off]
                            sub_tok = RawAlignedToken(
                                word=f"{tok.word} [{reference_tokens[ri]}]",
                                start=edges[off],
                                end=edges[off + 1],
                                probability=tok.probability,
                            )
                            if kind == "asr_digit_rms_split":
                                digit_reconciled_count += 1
                            else:
                                compound_split_count += 1
                            _append_word(
                                ri,
                                reference_tokens[ri],
                                sub_tok,
                                kind,
                                1.0,
                                force_needs_review=True,
                                extra_fields={
                                    "rms_split_clear": clear_valleys,
                                    "rms_split_valleys": valleys,
                                },
                            )
                        mismatches.append(
                            {
                                "type": "acoustic_rms_compound_split",
                                "reference_indices": [ref_slice[rp + off] for off in range(k)],
                                "reference_words": [reference_tokens[ref_slice[rp + off]] for off in range(k)],
                                "asr_word": tok.word,
                                "split_boundaries_s": bounds,
                                "valley_rms": valleys,
                                "clear_valleys": clear_valleys,
                                "match_kind": kind,
                            }
                        )
                    else:
                        # No waveform or span too short/flat -> NEVER invent fake split timestamps!
                        reason = (
                            "compound_numeric_requires_waveform_rms_split"
                            if audio_samples_16k is None
                            else "compound_rms_split_insufficient_acoustic_detail"
                        )
                        for off in range(k):
                            ri = ref_slice[rp + off]
                            unaligned_ref.append(
                                {
                                    "reference_index": ri,
                                    "word": reference_tokens[ri],
                                    "start": None,
                                    "end": None,
                                    "duration": None,
                                    "reason": reason,
                                    "candidate_asr_word": tok.word,
                                }
                            )
                        extra_asr.append(
                            {
                                "asr_index": asr_slice[ap],
                                "word": tok.word,
                                "start": round(float(tok.start), 6),
                                "end": round(float(tok.end), 6),
                                "confidence": round(float(tok.probability), 4) if tok.probability is not None else None,
                            }
                        )
                        mismatches.append(
                            {
                                "type": "compound_unsplit_needs_review",
                                "reference_words": [reference_tokens[ref_slice[rp + off]] for off in range(k)],
                                "asr_word": tok.word,
                                "reason": reason,
                            }
                        )
                prev_r = rp + k
                prev_a = ap + 1
            if prev_r < n_r or prev_a < n_a:
                _dp_pair_slice(ref_slice[prev_r:], asr_slice[prev_a:])
            return

        _dp_pair_slice(ref_slice, asr_slice)

    def _dp_pair_slice(ref_slice: list[int], asr_slice: list[int]) -> None:
        nonlocal fuzzy_count
        if not ref_slice and not asr_slice:
            return
        used_ref: set[int] = set()
        used_asr: set[int] = set()
        n_r, n_a = len(ref_slice), len(asr_slice)
        dp = [[(0.0, 0) for _ in range(n_a + 1)] for _ in range(n_r + 1)]
        choice: list[list[str]] = [["" for _ in range(n_a + 1)] for _ in range(n_r + 1)]
        for r_pos in range(n_r - 1, -1, -1):
            for a_pos in range(n_a - 1, -1, -1):
                best = dp[r_pos + 1][a_pos]
                act = "skip_r"
                if dp[r_pos][a_pos + 1] > best:
                    best = dp[r_pos][a_pos + 1]
                    act = "skip_a"
                sim = _token_similarity(ref_norm[ref_slice[r_pos]], asr_norm[asr_slice[a_pos]])
                if sim >= fuzzy_match_threshold:
                    cand_score, cand_cnt = dp[r_pos + 1][a_pos + 1]
                    cand = (cand_score + sim, cand_cnt + 1)
                    if cand > best:
                        best = cand
                        act = "match"
                dp[r_pos][a_pos] = best
                choice[r_pos][a_pos] = act

        r_pos, a_pos = 0, 0
        while r_pos < n_r and a_pos < n_a:
            act = choice[r_pos][a_pos]
            if act == "match":
                ri = ref_slice[r_pos]
                aj = asr_slice[a_pos]
                sim = _token_similarity(ref_norm[ri], asr_norm[aj])
                fuzzy_count += 1
                _append_word(ri, reference_tokens[ri], asr_tokens[aj], "fuzzy", sim)
                used_ref.add(ri)
                used_asr.add(aj)
                mismatches.append(
                    {
                        "type": "fuzzy_substitution",
                        "reference_index": ri,
                        "reference_word": reference_tokens[ri],
                        "asr_word": asr_tokens[aj].word,
                        "similarity": round(sim, 4),
                    }
                )
                r_pos += 1
                a_pos += 1
            elif act == "skip_r":
                r_pos += 1
            else:
                a_pos += 1

        for ri in ref_slice:
            if ri not in used_ref:
                unaligned_ref.append(
                    {
                        "reference_index": ri,
                        "word": reference_tokens[ri],
                        "start": None,
                        "end": None,
                        "duration": None,
                        "reason": "transcript_mismatch_no_fake_timestamp",
                    }
                )
        for aj in asr_slice:
            if aj not in used_asr:
                t = asr_tokens[aj]
                extra_asr.append(
                    {
                        "asr_index": aj,
                        "word": t.word,
                        "start": round(float(t.start), 6),
                        "end": round(float(t.end), 6),
                        "confidence": round(float(t.probability), 4) if t.probability is not None else None,
                    }
                )
        if len(used_ref) < len(ref_slice) or len(used_asr) < len(asr_slice):
            mismatches.append(
                {
                    "type": "substitution_unmatched",
                    "reference_words": [reference_tokens[ri] for ri in ref_slice if ri not in used_ref],
                    "asr_words": [asr_tokens[aj].word for aj in asr_slice if aj not in used_asr],
                }
            )

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            for offset in range(i2 - i1):
                exact_count += 1
                _append_word(
                    i1 + offset,
                    reference_tokens[i1 + offset],
                    asr_tokens[j1 + offset],
                    "exact",
                    1.0,
                )
        elif tag == "replace":
            _reconcile_replace_block(list(range(i1, i2)), list(range(j1, j2)))
        elif tag == "delete":
            for ri in range(i1, i2):
                unaligned_ref.append(
                    {
                        "reference_index": ri,
                        "word": reference_tokens[ri],
                        "start": None,
                        "end": None,
                        "duration": None,
                        "reason": "missing_in_audio_no_fake_timestamp",
                    }
                )
            mismatches.append(
                {
                    "type": "missing_in_audio",
                    "reference_indices": list(range(i1, i2)),
                    "reference_words": [reference_tokens[ri] for ri in range(i1, i2)],
                }
            )
        elif tag == "insert":
            for aj in range(j1, j2):
                t = asr_tokens[aj]
                extra_asr.append(
                    {
                        "asr_index": aj,
                        "word": t.word,
                        "start": round(float(t.start), 6),
                        "end": round(float(t.end), 6),
                        "confidence": round(float(t.probability), 4) if t.probability is not None else None,
                    }
                )
            mismatches.append(
                {
                    "type": "extra_in_audio",
                    "asr_indices": list(range(j1, j2)),
                    "asr_words": [asr_tokens[aj].word for aj in range(j1, j2)],
                }
            )

    # Guarantee monotonic non-decreasing timestamps among real aligned tokens
    monotonic_ok = True
    for i in range(1, len(aligned_words)):
        if aligned_words[i]["start"] < aligned_words[i - 1]["start"]:
            monotonic_ok = False
            aligned_words[i]["alignment_status"] = "needs_review"

    total_ref = len(reference_tokens)
    aligned_count = len(aligned_words)
    match_ratio = round(aligned_count / float(total_ref), 4) if total_ref > 0 else 1.0
    exact_ratio = round(exact_count / float(total_ref), 4) if total_ref > 0 else 1.0
    needs_review_count = sum(1 for w in aligned_words if w["alignment_status"] == "needs_review")

    has_issues = bool(
        unaligned_ref
        or extra_asr
        or fuzzy_count
        or digit_reconciled_count
        or compound_split_count
        or low_conf_count
        or not monotonic_ok
    )
    if total_ref > 0 and aligned_count == 0:
        overall_status = "mismatch_failed"
    elif has_issues:
        overall_status = "needs_review"
    else:
        overall_status = "aligned"

    report = {
        "status": overall_status,
        "reference_word_count": total_ref,
        "asr_word_count": len(asr_tokens),
        "aligned_word_count": aligned_count,
        "exact_match_count": exact_count,
        "fuzzy_match_count": fuzzy_count,
        "digit_reconciled_count": digit_reconciled_count,
        "compound_split_count": compound_split_count,
        "low_confidence_count": low_conf_count,
        "needs_review_count": needs_review_count,
        "unaligned_reference_count": len(unaligned_ref),
        "extra_asr_count": len(extra_asr),
        "match_ratio": match_ratio,
        "exact_ratio": exact_ratio,
        "order_monotonic": monotonic_ok,
        "fake_timestamps_generated": False,
        "unaligned_reference_words": unaligned_ref,
        "extra_asr_words": extra_asr,
        "mismatches": mismatches,
    }
    return aligned_words, report


def tag_words_from_voice_direction(
    words: list[dict[str, Any]],
    voice_direction: Mapping[str, Any],
) -> None:
    """Assign `block_id`, `delivery`, and `emphasis` to aligned words from `voice_direction`."""
    from .voice_direction import normalize_voice_direction

    doc = normalize_voice_direction(voice_direction)
    segments = doc.get("segments") or []
    if not segments or not words:
        return

    ref_to_meta: dict[int, tuple[str, str, set[str]]] = {}
    ref_cursor = 0
    for seg in segments:
        seg_tokens = tokenize_reference_transcript(seg.get("spoken_text", ""))
        emp_set: set[str] = set()
        for phrase in seg.get("emphasis_words") or []:
            for pt in tokenize_reference_transcript(str(phrase)):
                npt = normalize_token(pt)
                if npt:
                    emp_set.add(npt)
        sid = str(seg.get("segment_id") or "SEG-01")
        delivery = str(seg.get("subtitle_delivery") or "calm")
        for _ in seg_tokens:
            ref_to_meta[ref_cursor] = (sid, delivery, emp_set)
            ref_cursor += 1

    for w in words:
        ridx = int(w.get("reference_index", w["index"]))
        meta = ref_to_meta.get(ridx)
        if meta:
            sid, delivery, emp_set = meta
            w["block_id"] = sid
            w["delivery"] = delivery
            if normalize_token(str(w.get("word", ""))) in emp_set:
                w["emphasis"] = True


def apply_alignment_overrides(
    words: list[dict[str, Any]],
    overrides: Sequence[Mapping[str, Any]],
    *,
    audio_duration: float,
    fps: int = DEFAULT_FPS,
) -> int:
    """Apply explicit human-verified per-word timing overrides (keeping provenance)."""
    by_ref = {int(w.get("reference_index", w["index"])): w for w in words}
    applied = 0
    for ov in overrides:
        if "reference_index" not in ov:
            continue
        ridx = int(ov["reference_index"])
        target = by_ref.get(ridx)
        if target is None:
            continue
        s = round(max(0.0, min(float(ov.get("start", target["start"])), audio_duration)), 6)
        e = round(max(s, min(float(ov.get("end", target["end"])), audio_duration)), 6)
        target["start"] = s
        target["end"] = e
        target["start_time"] = s
        target["end_time"] = e
        target["duration"] = round(max(0.0, e - s), 6)
        target["start_frame"] = frame_at(s, fps)
        target["end_frame"] = frame_at(e, fps)
        if ov.get("alignment_status") in {"verified", "auto_aligned", "needs_review"}:
            target["alignment_status"] = ov["alignment_status"]
        if "emphasis" in ov:
            target["emphasis"] = bool(ov["emphasis"])
        if ov.get("delivery"):
            target["delivery"] = str(ov["delivery"])
        if ov.get("note"):
            target["override_note"] = str(ov["note"])
        applied += 1
    return applied


def export_words_ts(
    manifest: Mapping[str, Any],
    ts_out_path: str | Path,
    *,
    symbol_prefix: str = "EPISODE",
    types_import_path: str = "../../lib/types",
) -> Path:
    """Emit a deterministic typed TypeScript `WordTiming[]` module for Remotion bundling."""
    prefix = re.sub(r"[^A-Za-z0-9_]", "_", symbol_prefix).upper() or "EPISODE"
    if prefix[0].isdigit():
        prefix = f"EP_{prefix}"
    fps = int(manifest.get("fps") or DEFAULT_FPS)
    narr_s = float(manifest.get("duration_seconds") or 0.0)
    vid_s = float(manifest.get("video_duration_seconds") or narr_s)
    vid_f = int(manifest.get("video_duration_frames") or frame_at(vid_s, fps))

    ts_words = [
        {
            "index": w["index"],
            "word": w["word"],
            "narrator_id": w["narrator_id"],
            "block_id": w.get("block_id", "B01"),
            "start_time": w["start_time"],
            "end_time": w["end_time"],
            "start_frame": w["start_frame"],
            "end_frame": w["end_frame"],
            "confidence": w.get("confidence"),
            "alignment_status": w["alignment_status"],
            **({"delivery": w["delivery"]} if w.get("delivery") else {}),
            "emphasis": bool(w.get("emphasis", False)),
            "is_foreign": bool(w.get("is_foreign", False)),
        }
        for w in (manifest.get("words") or [])
    ]
    ts_src = (
        f'import type {{ WordTiming }} from "{types_import_path}";\n\n'
        f"export const {prefix}_NARRATION_SECONDS = {narr_s};\n"
        f"export const {prefix}_VIDEO_SECONDS = {vid_s};\n"
        f"export const {prefix}_VIDEO_FRAMES = {vid_f};\n\n"
        f"export const {prefix}_WORDS: readonly WordTiming[] = "
        f"{json.dumps(ts_words, indent=2, ensure_ascii=False)};\n"
    )
    out_p = Path(ts_out_path)
    out_p.parent.mkdir(parents=True, exist_ok=True)
    out_p.write_text(ts_src, encoding="utf-8")
    return out_p


def align_wav_to_words_manifest(
    wav_path: str | Path,
    reference_transcript: str,
    *,
    content_id: str = "episode_001",
    fps: int = DEFAULT_FPS,
    narrator_id: str = DEFAULT_NARRATOR_ID,
    language: str = DEFAULT_LANGUAGE,
    transcribe_fn: TranscribeFn | None = None,
    alignment_method: str = "faster-whisper-small-local-wave-float32",
    output_json_path: str | Path | None = None,
    low_confidence_threshold: float = 0.60,
    fuzzy_match_threshold: float = 0.72,
    default_delivery: str | None = None,
    reconcile_indonesian_numbers: bool = True,
    snap_post_pause_onsets: bool = True,
    onset_rms_threshold: float = 0.016,
    voice_direction: Mapping[str, Any] | None = None,
    alignment_overrides: Sequence[Mapping[str, Any]] | Mapping[str, Any] | None = None,
    video_duration_seconds: float | None = None,
) -> dict[str, Any]:
    """Align a local WAV file against *reference_transcript* and build `words.json`."""
    wav_p = Path(wav_path)
    samples_16k, wav_info = decode_wav_to_16k_mono_float32(wav_p, target_sample_rate=16000)

    runner = transcribe_fn or make_faster_whisper_transcriber(local_files_only=True)
    asr_tokens = list(runner(samples_16k, 16000, language))
    ref_tokens = tokenize_reference_transcript(reference_transcript)

    aligned_words, summary = align_tokens_to_reference(
        ref_tokens,
        asr_tokens,
        audio_duration=wav_info.duration_seconds,
        fps=fps,
        narrator_id=narrator_id,
        low_confidence_threshold=low_confidence_threshold,
        fuzzy_match_threshold=fuzzy_match_threshold,
        default_delivery=default_delivery,
        reconcile_indonesian_numbers=reconcile_indonesian_numbers,
        audio_samples_16k=samples_16k,
        sample_rate=16000,
    )

    onset_snaps: list[dict[str, Any]] = []
    if snap_post_pause_onsets and aligned_words:
        onset_snaps = apply_post_pause_onset_snaps(
            aligned_words,
            samples_16k,
            sample_rate=16000,
            fps=fps,
            rms_threshold=onset_rms_threshold,
        )
    summary["post_pause_onset_snaps"] = len(onset_snaps)
    summary["onset_snap_details"] = onset_snaps

    if voice_direction is not None:
        tag_words_from_voice_direction(aligned_words, voice_direction)

    overrides_applied = 0
    if alignment_overrides is not None:
        ov_list = (
            alignment_overrides.get("overrides", [])
            if isinstance(alignment_overrides, Mapping)
            else list(alignment_overrides)
        )
        overrides_applied = apply_alignment_overrides(
            aligned_words,
            ov_list,
            audio_duration=wav_info.duration_seconds,
            fps=fps,
        )
    summary["overrides_applied"] = overrides_applied
    summary["needs_review_count"] = sum(
        1 for w in aligned_words if w["alignment_status"] == "needs_review"
    )
    summary["verified_count"] = sum(
        1 for w in aligned_words if w["alignment_status"] == "verified"
    )
    summary["auto_aligned_count"] = sum(
        1 for w in aligned_words if w["alignment_status"] == "auto_aligned"
    )

    vid_dur = (
        round(max(float(video_duration_seconds), wav_info.duration_seconds), 4)
        if video_duration_seconds is not None
        else wav_info.duration_seconds
    )

    method_label = alignment_method
    if reconcile_indonesian_numbers or snap_post_pause_onsets:
        if "+generic-id-rms" not in method_label:
            method_label = f"{method_label}+generic-id-rms"

    manifest: dict[str, Any] = {
        "schema_version": WORDS_SCHEMA_VERSION,
        "content_id": content_id,
        "fps": fps,
        "rounding_policy": ROUNDING_POLICY,
        "narrator_id": narrator_id,
        "language": language,
        "audio_source": wav_p.name,
        "audio_sha256": wav_info.sha256,
        "audio_sample_rate_hz": wav_info.sample_rate,
        "duration_seconds": wav_info.duration_seconds,
        "duration_frames": frame_at(wav_info.duration_seconds, fps),
        "video_duration_seconds": vid_dur,
        "video_duration_frames": frame_at(vid_dur, fps),
        "alignment_method": method_label,
        "alignment_note": (
            "Aligned directly against actual WAV audio (decoded via stdlib wave to 16 kHz mono float32; "
            "no PyAV dependency, no time-stretch/pitch-shift, no synthetic syllable-divided timestamps). "
            "Indonesian digit/compound reconciliations use real ASR spans & measured RMS valleys and remain "
            "marked 'needs_review' until verified."
        ),
        "reference_transcript": strip_inline_vocal_tags(reference_transcript),
        "alignment_summary": summary,
        "words": aligned_words,
    }

    if output_json_path is not None:
        out_p = Path(output_json_path)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return manifest


def validate_words_manifest(manifest: Mapping[str, Any]) -> list[str]:
    """Validate `words.json` compatibility with Phase 3 & Remotion `WordsManifest`."""
    errors: list[str] = []
    required_top = (
        "schema_version",
        "content_id",
        "fps",
        "rounding_policy",
        "narrator_id",
        "language",
        "audio_source",
        "duration_seconds",
        "duration_frames",
        "alignment_method",
        "words",
    )
    for key in required_top:
        if key not in manifest:
            errors.append(f"Missing top-level field: '{key}'")

    fps = int(manifest.get("fps") or DEFAULT_FPS)
    if manifest.get("rounding_policy") != ROUNDING_POLICY:
        errors.append(f"Expected rounding_policy='{ROUNDING_POLICY}', got {manifest.get('rounding_policy')!r}")

    dur_s = manifest.get("duration_seconds")
    if isinstance(dur_s, (int, float)):
        expected_dur_f = frame_at(float(dur_s), fps)
        if manifest.get("duration_frames") != expected_dur_f:
            errors.append(
                f"duration_frames drift: expected {expected_dur_f}, got {manifest.get('duration_frames')}"
            )

    words = manifest.get("words")
    if not isinstance(words, list):
        errors.append("'words' must be a list")
        return errors

    valid_statuses = {"verified", "auto_aligned", "needs_review", "dummy_fixture"}
    for idx, w in enumerate(words):
        if not isinstance(w, Mapping):
            errors.append(f"words[{idx}] is not an object")
            continue
        for req_k in (
            "index",
            "word",
            "start",
            "end",
            "duration",
            "narrator_id",
            "start_time",
            "end_time",
            "start_frame",
            "end_frame",
            "alignment_status",
        ):
            if req_k not in w or w[req_k] is None:
                errors.append(f"words[{idx}] missing required field '{req_k}'")
        if w.get("index") != idx:
            errors.append(f"words[{idx}].index expected {idx}, got {w.get('index')}")
        s = w.get("start")
        e = w.get("end")
        d = w.get("duration")
        if isinstance(s, (int, float)) and isinstance(e, (int, float)):
            if e < s:
                errors.append(f"words[{idx}] end ({e}) < start ({s})")
            if w.get("start_time") != s or w.get("end_time") != e:
                errors.append(f"words[{idx}] start/end mismatch with start_time/end_time")
            if isinstance(d, (int, float)) and abs(d - (e - s)) > 1e-4:
                errors.append(f"words[{idx}] duration ({d}) != end - start ({e - s})")
            if w.get("start_frame") != frame_at(float(s), fps):
                errors.append(
                    f"words[{idx}] start_frame drift: expected {frame_at(float(s), fps)}, got {w.get('start_frame')}"
                )
            if w.get("end_frame") != frame_at(float(e), fps):
                errors.append(
                    f"words[{idx}] end_frame drift: expected {frame_at(float(e), fps)}, got {w.get('end_frame')}"
                )
        if w.get("alignment_status") not in valid_statuses:
            errors.append(f"words[{idx}] invalid alignment_status: {w.get('alignment_status')!r}")

    return errors
