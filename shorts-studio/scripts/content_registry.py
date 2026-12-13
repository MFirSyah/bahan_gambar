"""Deterministic Content Registry validator & multipart batch manager.

Supports:
- Standalone Shorts AND Multipart Series (`series_id`, `part_number`, `total_parts`,
  `previous_part_id`, `next_part_id`, `batch_id`, `story_status`, `production_status`).
- Atomic JSON writes (temp file + os.replace) for restart/crash safety.
- Draft 2020-12 JSON Schema validation (`production/templates/content_registry.schema.json`)
  plus cross-record continuity & uniqueness invariants.
- Multipart-aware deduplication:
  1. Distinct `part_number` entries sharing a `series_id` are NOT falsely rejected
     solely because their titles share a series prefix (e.g. "Part 1" vs "Part 2").
  2. Exact normalized title duplicates and duplicate `(series_id, part_number)` pairs
     are ALWAYS blocked.
  3. Same-series premise/conflict/script similarity is STILL checked so real content
     duplication between Part 1 and Part 2 is rejected.
  4. Cross-series / standalone items keep strict lexical & n-gram thresholds.
- Important limitation: similarity uses deterministic lexical & character n-gram
  heuristics (no offline neural embedding model); zero-overlap synonym paraphrases
  still require conceptual review.
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import difflib
import json
import math
import os
import pathlib
import re
import sys
import unicodedata
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_REGISTRY = ROOT / "production" / "content_registry.json"
DEFAULT_SCHEMA = ROOT / "production" / "templates" / "content_registry.schema.json"

ALLOWED_NICHES = {
    "Forgotten History",
    "History Revisited",
    "Horor & Misteri Psikologis",
    "Urban Legend & Folklore",
    "Kisah Nyata Misterius",
}
ALLOWED_STORY_TYPES = {"forgotten_history", "history_revisited", "fiction", "folklore", "true_story"}
ALLOWED_STATUSES = {
    "proposed",
    "rejected",
    "approved",
    "scripted",
    "tts_complete",
    "preview",
    "rendered",
    "published",
    "blocked",
    "pending_quota",
}
ALLOWED_STORY_STATUSES = {"proposed", "approved", "rejected", "scripted", "locked"}
ALLOWED_PRODUCTION_STATUSES = {
    "PLANNED",
    "BUILDING",
    "BUILT",
    "VALIDATED",
    "QUEUED",
    "RENDERING",
    "RENDERED",
    "QA_PASSED",
    "BUILD_FAILED",
    "VALIDATION_FAILED",
    "RENDER_FAILED",
    "QA_FAILED",
    "PENDING_QUOTA",
    "BLOCKED",
}

# Valid legacy/registry status transitions enforcing approval BEFORE production starts
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "proposed": {"approved", "rejected", "blocked"},
    "rejected": set(),  # terminal: rejected ideas must never be re-proposed/produced
    "approved": {"scripted", "blocked", "pending_quota"},
    "scripted": {"tts_complete", "blocked", "pending_quota"},
    "tts_complete": {"preview", "rendered", "blocked"},
    "preview": {"rendered", "scripted", "blocked"},
    "rendered": {"published", "preview", "blocked"},
    "published": set(),
    "pending_quota": {"approved", "scripted", "tts_complete", "blocked"},
    "blocked": {"proposed", "approved", "scripted", "tts_complete", "preview", "rejected"},
}

ID_STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "ini", "itu",
    "sebuah", "seorang", "saat", "ketika", "setelah", "sebelum", "dalam", "oleh",
    "karena", "namun", "tetapi", "tapi", "atau", "juga", "sudah", "telah", "akan",
    "tidak", "tak", "ada", "para", "mereka", "dia", "ia", "nya", "pun", "lagi",
    "the", "a", "an", "of", "in", "on", "to", "and", "is", "was", "for", "with",
    "part", "bagian", "eps", "episode", "bab",
}

_PART_SUFFIX_RE = re.compile(
    r"(?:\s*[-:|/()]\s*|\s+)(?:part|bagian|episode|eps|ep|bab)\.?\s*\d+(?:\s*(?:of|dari)\s*\d+)?\s*(?::\s*(.*))?$",
    re.IGNORECASE,
)


class RegistryError(ValueError):
    """Raised when a registry rule, schema constraint, or transition is violated."""


def utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def normalize_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_ish = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    lowered = ascii_ish.casefold()
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", lowered)
    return re.sub(r"\s+", " ", cleaned).strip()


def split_series_title_and_subtitle(title: str) -> tuple[str, str]:
    """Return `(normalized_base_title, normalized_part_subtitle)` stripping `Part N` markers."""
    m = _PART_SUFFIX_RE.search(title.strip())
    if not m:
        return normalize_text(title), ""
    base = normalize_text(title[: m.start()])
    sub = normalize_text(m.group(1) or "")
    return base, sub


def tokenize(text: str, *, extra_stopwords: set[str] | None = None) -> list[str]:
    sw = ID_STOPWORDS | extra_stopwords if extra_stopwords else ID_STOPWORDS
    return [t for t in normalize_text(text).split() if len(t) > 1 and t not in sw]


def _counter_cosine(a: collections.Counter[str], b: collections.Counter[str]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(a[k] * b[k] for k in a.keys() & b.keys())
    na = math.sqrt(sum(v * v for v in a.values()))
    nb = math.sqrt(sum(v * v for v in b.values()))
    return dot / (na * nb) if na and nb else 0.0


def _char_ngrams(text: str, n: int = 3) -> collections.Counter[str]:
    norm = normalize_text(text)
    if len(norm) < n:
        return collections.Counter([norm] if norm else [])
    return collections.Counter(norm[i : i + n] for i in range(len(norm) - n + 1))


def compute_lexical_similarity(
    cand_title: str,
    cand_premise: str,
    other_title: str,
    other_premise: str,
    idf: dict[str, float] | None = None,
    *,
    premise_only: bool = False,
    ignore_tokens: set[str] | None = None,
) -> dict[str, Any]:
    nt_a, nt_b = normalize_text(cand_title), normalize_text(other_title)
    exact_norm_title = bool(nt_a and nt_a == nt_b)
    title_seq = difflib.SequenceMatcher(None, nt_a, nt_b).ratio() if (nt_a and nt_b) else 0.0

    src_a = cand_premise if premise_only else f"{cand_title} {cand_premise}"
    src_b = other_premise if premise_only else f"{other_title} {other_premise}"
    tok_a = tokenize(src_a, extra_stopwords=ignore_tokens)
    tok_b = tokenize(src_b, extra_stopwords=ignore_tokens)
    set_a, set_b = set(tok_a), set(tok_b)
    jaccard = (len(set_a & set_b) / len(set_a | set_b)) if (set_a or set_b) else 0.0

    if idf and not premise_only:
        wa = collections.Counter({k: c * idf.get(k, 1.0) for k, c in collections.Counter(tok_a).items()})
        wb = collections.Counter({k: c * idf.get(k, 1.0) for k, c in collections.Counter(tok_b).items()})
        tfidf_cos = _counter_cosine(wa, wb)
    else:
        tfidf_cos = _counter_cosine(collections.Counter(tok_a), collections.Counter(tok_b))

    char_cos = _counter_cosine(_char_ngrams(cand_premise, 3), _char_ngrams(other_premise, 3))
    premise_seq = difflib.SequenceMatcher(
        None, normalize_text(cand_premise), normalize_text(other_premise)
    ).ratio()

    # Composite lexical/n-gram score (explicitly NOT neural semantic embeddings)
    composite = max(tfidf_cos, 0.45 * jaccard + 0.35 * char_cos + 0.20 * premise_seq)
    return {
        "similarity_mode": "lexical_ngram_heuristic",
        "premise_only": premise_only,
        "exact_normalized_title": exact_norm_title,
        "title_seq_ratio": round(title_seq, 4),
        "token_jaccard": round(jaccard, 4),
        "tfidf_cosine": round(tfidf_cos, 4),
        "char_3gram_cosine": round(char_cos, 4),
        "premise_seq_ratio": round(premise_seq, 4),
        "composite_score": round(composite, 4),
    }


def _build_idf(items: list[dict[str, Any]], extra_doc: str) -> dict[str, float]:
    docs = [set(tokenize(f"{it.get('title', '')} {it.get('premise', '')}")) for it in items]
    docs.append(set(tokenize(extra_doc)))
    n_docs = len(docs)
    df: collections.Counter[str] = collections.Counter()
    for d in docs:
        for tok in d:
            df[tok] += 1
    return {tok: math.log((n_docs + 1) / (freq + 1)) + 1.0 for tok, freq in df.items()}


def load_registry(path: pathlib.Path = DEFAULT_REGISTRY) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def save_registry_atomic(
    data: dict[str, Any],
    path: pathlib.Path = DEFAULT_REGISTRY,
    schema_path: pathlib.Path = DEFAULT_SCHEMA,
) -> None:
    data["updated_at"] = utc_now_iso()
    errors = validate_registry_data(data, schema_path=schema_path)
    if errors:
        raise RegistryError(f"Refusing to write invalid registry: {errors[0]}")
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def validate_registry_data(
    data: dict[str, Any],
    schema_path: pathlib.Path = DEFAULT_SCHEMA,
) -> list[str]:
    errors: list[str] = []
    try:
        import jsonschema  # type: ignore

        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        validator = jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker())
        for err in sorted(validator.iter_errors(data), key=lambda e: list(e.path)):
            loc = ".".join(str(p) for p in err.path) or "<root>"
            errors.append(f"{loc}: {err.message}")
    except ImportError:
        for key in (
            "schema_version",
            "studio",
            "channel_umbrella",
            "allowed_niches",
            "allowed_story_types",
            "allowed_statuses",
            "items",
        ):
            if key not in data:
                errors.append(f"<root>: missing required key '{key}'")
        id_re = re.compile(r"^[a-z0-9][a-z0-9_-]{2,63}$")
        for idx, item in enumerate(data.get("items") or []):
            if not isinstance(item, dict):
                errors.append(f"items[{idx}]: must be an object")
                continue
            for rk in ("content_id", "title", "premise", "niche", "hook", "story_type", "date_proposed", "status"):
                if rk not in item or item.get(rk) in (None, ""):
                    errors.append(f"items[{idx}]: missing or empty required field '{rk}'")
            cid_v = str(item.get("content_id") or "")
            if cid_v and not id_re.match(cid_v):
                errors.append(f"items[{idx}]: invalid content_id '{cid_v}'")
            if item.get("niche") and item["niche"] not in ALLOWED_NICHES:
                errors.append(f"items[{idx}]: invalid niche '{item['niche']}'")
            if item.get("story_type") and item["story_type"] not in ALLOWED_STORY_TYPES:
                errors.append(f"items[{idx}]: invalid story_type '{item['story_type']}'")
            if item.get("status") and item["status"] not in ALLOWED_STATUSES:
                errors.append(f"items[{idx}]: invalid status '{item['status']}'")
            if item.get("story_status") not in (None, *ALLOWED_STORY_STATUSES):
                errors.append(f"items[{idx}]: invalid story_status '{item['story_status']}'")
            if item.get("production_status") not in (None, *ALLOWED_PRODUCTION_STATUSES):
                errors.append(f"items[{idx}]: invalid production_status '{item['production_status']}'")

    items = data.get("items", [])
    seen_ids: set[str] = set()
    seen_titles: dict[str, str] = {}
    seen_series_parts: dict[tuple[str, int], str] = {}
    items_by_id: dict[str, dict[str, Any]] = {}

    for idx, item in enumerate(items):
        cid = item.get("content_id", "")
        if cid in seen_ids:
            errors.append(f"items[{idx}]: duplicate content_id '{cid}'")
        seen_ids.add(cid)
        items_by_id[cid] = item

        ep_id = item.get("episode_id")
        if ep_id is not None and ep_id != cid:
            errors.append(f"items[{idx}] ({cid}): episode_id '{ep_id}' must match content_id '{cid}'")

        nt = normalize_text(item.get("title", ""))
        if nt in seen_titles:
            errors.append(
                f"items[{idx}]: duplicate normalized title '{item.get('title')}' (matches {seen_titles[nt]})"
            )
        else:
            seen_titles[nt] = cid

        if item.get("status") in {"approved", "scripted", "tts_complete", "preview", "rendered", "published"}:
            if not item.get("date_approved"):
                errors.append(
                    f"items[{idx}] ({cid}): status '{item.get('status')}' requires non-null date_approved"
                )

        sid = item.get("series_id")
        pnum = item.get("part_number")
        tparts = item.get("total_parts")
        if pnum is not None and not sid:
            errors.append(f"items[{idx}] ({cid}): part_number={pnum} requires non-null series_id")
        if sid is not None and pnum is not None:
            key = (str(sid), int(pnum))
            if key in seen_series_parts:
                errors.append(
                    f"items[{idx}] ({cid}): duplicate series part ({sid}, part {pnum}) "
                    f"(already owned by {seen_series_parts[key]})"
                )
            else:
                seen_series_parts[key] = cid
        if pnum is not None and tparts is not None and int(pnum) > int(tparts):
            errors.append(f"items[{idx}] ({cid}): part_number ({pnum}) exceeds total_parts ({tparts})")

    # Cross-record continuity link invariants
    for idx, item in enumerate(items):
        cid = item.get("content_id", "")
        sid = item.get("series_id")
        prev_id = item.get("previous_part_id")
        next_id = item.get("next_part_id")
        if prev_id is not None:
            if prev_id == cid:
                errors.append(f"items[{idx}] ({cid}): previous_part_id cannot reference itself")
            elif prev_id not in items_by_id:
                errors.append(f"items[{idx}] ({cid}): previous_part_id '{prev_id}' does not exist in items")
            elif sid and items_by_id[prev_id].get("series_id") != sid:
                errors.append(
                    f"items[{idx}] ({cid}): previous_part_id '{prev_id}' belongs to a different series_id"
                )
        if next_id is not None:
            if next_id == cid:
                errors.append(f"items[{idx}] ({cid}): next_part_id cannot reference itself")
            elif next_id not in items_by_id:
                errors.append(f"items[{idx}] ({cid}): next_part_id '{next_id}' does not exist in items")
            elif sid and items_by_id[next_id].get("series_id") != sid:
                errors.append(
                    f"items[{idx}] ({cid}): next_part_id '{next_id}' belongs to a different series_id"
                )
    return errors


def check_candidate(
    data: dict[str, Any],
    title: str,
    premise: str,
    title_threshold: float = 0.85,
    premise_threshold: float = 0.48,
    *,
    series_id: str | None = None,
    part_number: int | None = None,
    conflict_or_question: str = "",
    same_series_premise_threshold: float = 0.72,
    same_series_seq_threshold: float = 0.78,
    same_series_conflict_threshold: float = 0.84,
) -> dict[str, Any]:
    """Check candidate title/premise/conflict for duplication with multipart awareness.

    - Cross-series / standalone items use strict `title_threshold` (0.85) & `premise_threshold` (0.48).
    - Distinct `part_number` items inside the SAME `series_id`:
      * STILL block exact normalized title duplicates.
      * STILL block duplicate `(series_id, part_number)`.
      * STILL block identical/near-identical part subtitles (e.g., `Part 1: X` vs `Part 2: X`).
      * Do NOT falsely reject sequential part titles solely due to shared series prefix (`Part 1` vs `Part 2`).
      * STILL inspect premise-only similarity & conflict similarity to block real content duplication!
    """
    items = data.get("items", [])
    idf = _build_idf(items, f"{title} {premise}")
    matches: list[dict[str, Any]] = []
    same_series_comparisons: list[dict[str, Any]] = []

    cand_base, cand_sub = split_series_title_and_subtitle(title)
    norm_cand_conflict = normalize_text(conflict_or_question)

    for it in items:
        other_sid = it.get("series_id")
        other_pnum = it.get("part_number")
        same_series = bool(series_id and other_sid and series_id == other_sid)
        distinct_part = bool(
            same_series
            and part_number is not None
            and other_pnum is not None
            and int(part_number) != int(other_pnum)
        )

        reasons: list[str] = []

        if same_series and part_number is not None and other_pnum is not None and int(part_number) == int(other_pnum):
            reasons.append(f"duplicate_series_part_number(series={series_id}, part={part_number})")

        if distinct_part:
            other_base, other_sub = split_series_title_and_subtitle(it.get("title", ""))
            shared_title_tokens = set(tokenize(cand_base)) & set(tokenize(other_base))
            sim_premise = compute_lexical_similarity(
                title,
                premise,
                it.get("title", ""),
                it.get("premise", ""),
                premise_only=True,
                ignore_tokens=shared_title_tokens,
            )
            if sim_premise["exact_normalized_title"]:
                reasons.append("exact_normalized_title_duplicate")
            if cand_sub and other_sub:
                sub_ratio = difflib.SequenceMatcher(None, cand_sub, other_sub).ratio()
                if sub_ratio >= 0.88:
                    reasons.append(f"same_series_duplicate_subtitle({sub_ratio:.2f})")

            # Content duplication guard within the same series (never bypassed!)
            if sim_premise["composite_score"] >= same_series_premise_threshold:
                reasons.append(f"same_series_high_premise_overlap({sim_premise['composite_score']:.2f})")
            if sim_premise["premise_seq_ratio"] >= same_series_seq_threshold:
                reasons.append(f"same_series_near_identical_premise({sim_premise['premise_seq_ratio']:.2f})")

            other_conflict = normalize_text(str(it.get("conflict_or_question") or ""))
            conflict_ratio = 0.0
            if norm_cand_conflict and other_conflict:
                conflict_ratio = round(
                    difflib.SequenceMatcher(None, norm_cand_conflict, other_conflict).ratio(), 4
                )
                if conflict_ratio >= same_series_conflict_threshold:
                    reasons.append(f"same_series_duplicate_conflict({conflict_ratio:.2f})")

            metrics = {
                **sim_premise,
                "same_series": True,
                "distinct_part": True,
                "other_part_number": other_pnum,
                "conflict_seq_ratio": conflict_ratio,
                "ignored_shared_series_title_tokens": sorted(shared_title_tokens),
            }
            same_series_comparisons.append(
                {
                    "content_id": it.get("content_id"),
                    "part_number": other_pnum,
                    "title": it.get("title"),
                    "blocked": bool(reasons),
                    "reasons": reasons,
                    "premise_composite_score": sim_premise["composite_score"],
                    "premise_seq_ratio": sim_premise["premise_seq_ratio"],
                    "conflict_seq_ratio": conflict_ratio,
                }
            )
            sim = metrics
        else:
            sim = compute_lexical_similarity(title, premise, it.get("title", ""), it.get("premise", ""), idf=idf)
            if sim["exact_normalized_title"]:
                reasons.append("exact_normalized_title_duplicate")
            elif sim["title_seq_ratio"] >= title_threshold:
                reasons.append(f"near_duplicate_title({sim['title_seq_ratio']:.2f})")
            if sim["composite_score"] >= premise_threshold:
                reasons.append(f"high_lexical_premise_overlap({sim['composite_score']:.2f})")

        if reasons:
            matches.append(
                {
                    "content_id": it.get("content_id"),
                    "title": it.get("title"),
                    "series_id": other_sid,
                    "part_number": other_pnum,
                    "status": it.get("status"),
                    "reasons": reasons,
                    "metrics": sim,
                }
            )

    blocked = len(matches) > 0
    return {
        "allowed": not blocked,
        "checked_records": len(items),
        "series_id": series_id,
        "part_number": part_number,
        "similarity_engine": "lexical_ngram_heuristic_multipart_aware",
        "neural_semantic_embedding_available": False,
        "limitation_note": (
            "Checks exact/normalized title, SequenceMatcher, token Jaccard, TF-IDF cosine, "
            "and char 3-gram cosine against local registry only. Multipart parts sharing a "
            "series_id still undergo premise & conflict deduplication. Zero-overlap synonym "
            "paraphrases still require conceptual review."
        ),
        "same_series_comparisons": same_series_comparisons,
        "matches": matches,
    }


def propose_item(
    data: dict[str, Any],
    *,
    content_id: str,
    title: str,
    premise: str,
    niche: str,
    hook: str,
    story_type: str,
    conflict_or_question: str = "",
    twist_or_payoff: str = "",
    cliffhanger_hook: str = "",
    target_duration_s: float | None = None,
    series_id: str | None = None,
    part_number: int | None = None,
    total_parts: int | None = None,
    previous_part_id: str | None = None,
    next_part_id: str | None = None,
    batch_id: str | None = None,
    composition_id: str | None = None,
    subtitle_preset: str | None = None,
    story_status: str = "proposed",
    production_status: str = "PLANNED",
    source_references: list[dict[str, str]] | None = None,
    keywords: list[str] | None = None,
    link_previous: bool = True,
) -> dict[str, Any]:
    if niche not in ALLOWED_NICHES:
        raise RegistryError(f"Invalid niche: {niche}")
    if story_type not in ALLOWED_STORY_TYPES:
        raise RegistryError(f"Invalid story_type: {story_type}")
    if story_status not in ALLOWED_STORY_STATUSES:
        raise RegistryError(f"Invalid story_status: {story_status}")
    if production_status not in ALLOWED_PRODUCTION_STATUSES:
        raise RegistryError(f"Invalid production_status: {production_status}")
    if any(it["content_id"] == content_id for it in data["items"]):
        raise RegistryError(f"Duplicate content_id: {content_id}")

    if part_number is not None and not series_id:
        raise RegistryError("part_number requires a non-empty series_id")
    if part_number is not None and (not isinstance(part_number, int) or isinstance(part_number, bool) or not (1 <= part_number <= 9)):
        raise RegistryError(f"part_number must be an integer between 1 and 9, got {part_number!r}")
    if total_parts is not None and (not isinstance(total_parts, int) or isinstance(total_parts, bool) or not (1 <= total_parts <= 9)):
        raise RegistryError(f"total_parts must be an integer between 1 and 9, got {total_parts!r}")
    if part_number is not None and total_parts is not None and part_number > total_parts:
        raise RegistryError(f"part_number ({part_number}) cannot exceed total_parts ({total_parts})")
    if target_duration_s is not None and not (10.0 <= float(target_duration_s) <= 90.0):
        raise RegistryError(f"target_duration_s must be within 10..90s, got {target_duration_s!r}")

    # Validate previous_part_id if given, or auto-resolve previous part (part_number - 1) in same series
    prev_item: dict[str, Any] | None = None
    if previous_part_id is not None:
        prev_item = _find_item(data, previous_part_id)
        if series_id and prev_item.get("series_id") != series_id:
            raise RegistryError(
                f"previous_part_id '{previous_part_id}' belongs to series '{prev_item.get('series_id')}', expected '{series_id}'"
            )
    elif series_id and part_number is not None and part_number > 1:
        for it in data["items"]:
            if it.get("series_id") == series_id and it.get("part_number") == part_number - 1:
                prev_item = it
                previous_part_id = it["content_id"]
                break

    dup = check_candidate(
        data,
        title,
        premise,
        series_id=series_id,
        part_number=part_number,
        conflict_or_question=conflict_or_question,
    )
    if not dup["allowed"]:
        hit = dup["matches"][0]
        raise RegistryError(
            f"Candidate blocked by existing '{hit['content_id']}' (status={hit['status']}): {', '.join(hit['reasons'])}"
        )

    record: dict[str, Any] = {
        "content_id": content_id,
        "episode_id": content_id,
        "batch_id": batch_id,
        "composition_id": composition_id,
        "title": title,
        "premise": premise,
        "niche": niche,
        "hook": hook,
        "conflict_or_question": conflict_or_question,
        "twist_or_payoff": twist_or_payoff,
        "cliffhanger_hook": cliffhanger_hook,
        "target_duration_s": target_duration_s,
        "story_type": story_type,
        "series_id": series_id,
        "part_number": part_number,
        "total_parts": total_parts,
        "previous_part_id": previous_part_id,
        "next_part_id": next_part_id,
        "date_proposed": utc_now_iso(),
        "date_approved": None,
        "status": "proposed",
        "story_status": story_status,
        "production_status": production_status,
        "rejection_reason": None,
        "source_references": source_references or [],
        "output_path": None,
        "subtitle_preset": subtitle_preset,
        "keywords": keywords or [],
    }
    data["items"].append(record)

    if link_previous and prev_item is not None and not prev_item.get("next_part_id"):
        prev_item["next_part_id"] = content_id

    return record


def register_batch(
    data: dict[str, Any],
    *,
    batch_id: str,
    batch_type: str,
    niche: str,
    story_type: str,
    episodes: list[dict[str, Any]],
    series_id: str | None = None,
    series_title: str | None = None,
    series_logline: str = "",
    approve: bool = False,
    session_id: str | None = None,
) -> dict[str, Any]:
    """Atomically register a full standalone or multipart batch (1..9 episodes)."""
    if batch_type not in {"standalone", "multipart"}:
        raise RegistryError(f"Invalid batch_type: {batch_type!r} (expected 'standalone' or 'multipart')")
    if not episodes or not (1 <= len(episodes) <= 9):
        raise RegistryError(f"Batch must contain 1..9 episodes, got {len(episodes)}")
    if batch_type == "multipart" and not series_id:
        raise RegistryError("Multipart batch requires non-empty series_id")

    # Work on a deep copy so partial failures leave `data` uncorrupted
    staged = json.loads(json.dumps(data))
    total = len(episodes)
    created: list[dict[str, Any]] = []
    prev_cid: str | None = None

    for idx, ep in enumerate(episodes, start=1):
        cid = str(ep.get("content_id") or ep.get("episode_id") or "").strip()
        if not cid:
            raise RegistryError(f"episodes[{idx - 1}] missing content_id/episode_id")
        pnum = int(ep["part_number"]) if ep.get("part_number") is not None else (idx if batch_type == "multipart" else None)
        tparts = int(ep["total_parts"]) if ep.get("total_parts") is not None else (total if batch_type == "multipart" else None)
        rec = propose_item(
            staged,
            content_id=cid,
            title=str(ep["title"]),
            premise=str(ep["premise"]),
            niche=str(ep.get("niche") or niche),
            hook=str(ep["hook"]),
            story_type=str(ep.get("story_type") or story_type),
            conflict_or_question=str(ep.get("conflict_or_question") or ""),
            twist_or_payoff=str(ep.get("twist_or_payoff") or ""),
            cliffhanger_hook=str(ep.get("cliffhanger_hook") or ""),
            target_duration_s=ep.get("target_duration_s"),
            series_id=series_id if batch_type == "multipart" else ep.get("series_id"),
            part_number=pnum,
            total_parts=tparts,
            previous_part_id=ep.get("previous_part_id") or (prev_cid if batch_type == "multipart" else None),
            batch_id=batch_id,
            composition_id=ep.get("composition_id"),
            subtitle_preset=ep.get("subtitle_preset"),
            source_references=ep.get("source_references") or [],
            keywords=ep.get("keywords") or [],
            link_previous=True,
        )
        if approve:
            approve_item(staged, cid)
        created.append(rec)
        prev_cid = cid

    if batch_type == "multipart" and series_id:
        series_list = staged.setdefault("series", [])
        existing_s = next((s for s in series_list if s.get("series_id") == series_id), None)
        ep_ids = [r["content_id"] for r in created]
        if existing_s:
            for eid in ep_ids:
                if eid not in existing_s.setdefault("episode_ids", []):
                    existing_s["episode_ids"].append(eid)
            existing_s["total_parts"] = max(int(existing_s.get("total_parts", 0)), total)
        else:
            series_list.append(
                {
                    "series_id": series_id,
                    "title": series_title or split_series_title_and_subtitle(created[0]["title"])[0].title() or series_id,
                    "logline": series_logline,
                    "niche": niche,
                    "story_type": story_type,
                    "total_parts": total,
                    "episode_ids": ep_ids,
                    "batch_id": batch_id,
                    "created_at": utc_now_iso(),
                }
            )

    if session_id:
        sess = start_session(
            staged,
            session_id=session_id,
            niche=niche,
            requested_count=total,
            batch_type=batch_type,
            batch_id=batch_id,
            series_id=series_id,
        )
        if approve:
            sess["approved_ids"] = [r["content_id"] for r in created]

    errs = validate_registry_data(staged)
    if errs:
        raise RegistryError(f"Batch registration produced invalid registry: {errs[0]}")

    data.clear()
    data.update(staged)
    return {
        "batch_id": batch_id,
        "batch_type": batch_type,
        "series_id": series_id,
        "registered_count": len(created),
        "approved": approve,
        "episode_ids": [r["content_id"] for r in created],
    }


def get_series_continuity(data: dict[str, Any], series_id: str) -> dict[str, Any]:
    """Trace and validate continuity order & links for a multipart series."""
    parts = [it for it in data.get("items", []) if it.get("series_id") == series_id]
    parts_sorted = sorted(parts, key=lambda it: (it.get("part_number") or 999, it.get("content_id", "")))
    issues: list[str] = []
    declared_totals = {it.get("total_parts") for it in parts_sorted if it.get("total_parts") is not None}
    expected_total = max(declared_totals) if declared_totals else len(parts_sorted)
    if len(declared_totals) > 1:
        issues.append(f"inconsistent total_parts values: {sorted(declared_totals)}")

    present_nums = [it.get("part_number") for it in parts_sorted if it.get("part_number") is not None]
    missing_nums = [n for n in range(1, expected_total + 1) if n not in present_nums]
    if missing_nums:
        issues.append(f"missing part_number(s): {missing_nums}")

    for idx, it in enumerate(parts_sorted):
        expected_prev = parts_sorted[idx - 1]["content_id"] if idx > 0 else None
        expected_next = parts_sorted[idx + 1]["content_id"] if idx + 1 < len(parts_sorted) else None
        if it.get("previous_part_id") != expected_prev:
            issues.append(
                f"{it['content_id']}: previous_part_id={it.get('previous_part_id')!r}, expected {expected_prev!r}"
            )
        if it.get("next_part_id") != expected_next:
            issues.append(
                f"{it['content_id']}: next_part_id={it.get('next_part_id')!r}, expected {expected_next!r}"
            )

    return {
        "series_id": series_id,
        "found_parts": len(parts_sorted),
        "expected_total_parts": expected_total,
        "complete": len(parts_sorted) > 0 and len(missing_nums) == 0 and len(issues) == 0,
        "issues": issues,
        "chain": [
            {
                "part_number": it.get("part_number"),
                "total_parts": it.get("total_parts"),
                "episode_id": it.get("content_id"),
                "title": it.get("title"),
                "previous_part_id": it.get("previous_part_id"),
                "next_part_id": it.get("next_part_id"),
                "status": it.get("status"),
                "story_status": it.get("story_status"),
                "production_status": it.get("production_status"),
                "output_path": it.get("output_path"),
            }
            for it in parts_sorted
        ],
    }


def _find_item(data: dict[str, Any], content_id: str) -> dict[str, Any]:
    for it in data["items"]:
        if it["content_id"] == content_id:
            return it
    raise RegistryError(f"Unknown content_id: {content_id}")


def reject_item(data: dict[str, Any], content_id: str, reason: str | None = None) -> dict[str, Any]:
    item = _find_item(data, content_id)
    if "rejected" not in ALLOWED_TRANSITIONS.get(item["status"], set()):
        raise RegistryError(f"Cannot reject '{content_id}' from status '{item['status']}'")
    item["status"] = "rejected"
    item["story_status"] = "rejected"
    item["date_approved"] = None
    item["rejection_reason"] = reason
    return item


def approve_item(data: dict[str, Any], content_id: str) -> dict[str, Any]:
    item = _find_item(data, content_id)
    if "approved" not in ALLOWED_TRANSITIONS.get(item["status"], set()):
        raise RegistryError(f"Cannot approve '{content_id}' from status '{item['status']}'")
    item["status"] = "approved"
    item["story_status"] = "approved"
    item["date_approved"] = utc_now_iso()
    return item


def update_status(
    data: dict[str, Any],
    content_id: str,
    new_status: str | None = None,
    output_path: str | None = None,
    *,
    production_status: str | None = None,
    story_status: str | None = None,
    composition_id: str | None = None,
) -> dict[str, Any]:
    item = _find_item(data, content_id)
    if new_status is not None:
        if new_status not in ALLOWED_STATUSES:
            raise RegistryError(f"Invalid status: {new_status}")
        cur = item["status"]
        if new_status != cur and new_status not in ALLOWED_TRANSITIONS.get(cur, set()):
            raise RegistryError(f"Invalid status transition for '{content_id}': '{cur}' -> '{new_status}'")
        if new_status in {"scripted", "tts_complete", "preview", "rendered", "published"} and not item.get("date_approved"):
            raise RegistryError(
                f"Cannot enter production status '{new_status}' without prior approval (date_approved)"
            )
        if new_status == "approved" and not item.get("date_approved"):
            item["date_approved"] = utc_now_iso()
        item["status"] = new_status
    if story_status is not None:
        if story_status not in ALLOWED_STORY_STATUSES:
            raise RegistryError(f"Invalid story_status: {story_status}")
        item["story_status"] = story_status
    if production_status is not None:
        if production_status not in ALLOWED_PRODUCTION_STATUSES:
            raise RegistryError(f"Invalid production_status: {production_status}")
        if production_status not in {"PLANNED", "BLOCKED", "PENDING_QUOTA"} and not item.get("date_approved"):
            raise RegistryError(
                f"Cannot set production_status='{production_status}' for '{content_id}' before approval"
            )
        item["production_status"] = production_status
    if output_path is not None:
        item["output_path"] = output_path
    if composition_id is not None:
        item["composition_id"] = composition_id
    return item


def start_session(
    data: dict[str, Any],
    *,
    session_id: str,
    niche: str,
    requested_count: int,
    batch_type: str | None = None,
    batch_id: str | None = None,
    series_id: str | None = None,
) -> dict[str, Any]:
    if niche not in ALLOWED_NICHES:
        raise RegistryError(f"Invalid niche: {niche}")
    if not isinstance(requested_count, int) or isinstance(requested_count, bool) or not (1 <= requested_count <= 9):
        raise RegistryError(f"requested_count must be an integer between 1 and 9, got {requested_count!r}")
    if batch_type is not None and batch_type not in {"standalone", "multipart"}:
        raise RegistryError(f"Invalid batch_type: {batch_type!r}")
    session: dict[str, Any] = {
        "session_id": session_id,
        "date": dt.date.today().isoformat(),
        "niche": niche,
        "requested_count": requested_count,
        "batch_type": batch_type,
        "batch_id": batch_id,
        "series_id": series_id,
        "current_index": 1,
        "session_status": "in_progress",
        "approved_ids": [],
        "rejected_ids": [],
        "completed_ids": [],
        "pending_ids": [],
        "tts_requests_by_model": {},
        "cache_hits": 0,
        "notes": "",
    }
    data.setdefault("daily_sessions", []).append(session)
    return session


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Validate and manage production/content_registry.json")
    parser.add_argument("--registry", type=pathlib.Path, default=DEFAULT_REGISTRY)
    parser.add_argument("--schema", type=pathlib.Path, default=DEFAULT_SCHEMA)
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("validate", help="Validate registry against JSON Schema, uniqueness & continuity invariants")

    chk = sub.add_parser("check", help="Check candidate title/premise/conflict for duplication (multipart-aware)")
    chk.add_argument("--title", required=True)
    chk.add_argument("--premise", required=True)
    chk.add_argument("--series-id", default=None)
    chk.add_argument("--part-number", type=int, default=None)
    chk.add_argument("--conflict", default="")

    prop = sub.add_parser("propose", help="Propose a new standalone or multipart episode item")
    prop.add_argument("--content-id", required=True)
    prop.add_argument("--title", required=True)
    prop.add_argument("--premise", required=True)
    prop.add_argument("--niche", required=True)
    prop.add_argument("--hook", required=True)
    prop.add_argument("--story-type", required=True, choices=sorted(ALLOWED_STORY_TYPES))
    prop.add_argument("--conflict", default="")
    prop.add_argument("--twist", default="")
    prop.add_argument("--cliffhanger", default="")
    prop.add_argument("--target-duration", type=float, default=None)
    prop.add_argument("--series-id", default=None)
    prop.add_argument("--part-number", type=int, default=None)
    prop.add_argument("--total-parts", type=int, default=None)
    prop.add_argument("--previous-part-id", default=None)
    prop.add_argument("--batch-id", default=None)
    prop.add_argument("--composition-id", default=None)
    prop.add_argument("--subtitle-preset", default=None)
    prop.add_argument("--keywords", default="", help="Comma-separated keywords")

    app = sub.add_parser("approve", help="Approve a proposed episode item")
    app.add_argument("--content-id", required=True)

    rej = sub.add_parser("reject", help="Reject a proposed episode item (terminal, kept for dedup)")
    rej.add_argument("--content-id", required=True)
    rej.add_argument("--reason", default=None)

    rb = sub.add_parser("register-batch", help="Atomically register a standalone or multipart batch from JSON spec")
    rb.add_argument("--spec", type=pathlib.Path, required=True, help="Path to batch spec JSON file")
    rb.add_argument("--approve", action="store_true", help="Approve all items immediately upon registration")

    upd = sub.add_parser("update-status", help="Update item status / production_status / output_path")
    upd.add_argument("--content-id", required=True)
    upd.add_argument("--status", default=None)
    upd.add_argument("--production-status", default=None)
    upd.add_argument("--story-status", default=None)
    upd.add_argument("--output-path", default=None)
    upd.add_argument("--composition-id", default=None)

    sc = sub.add_parser("series-chain", help="Inspect continuity chain for a multipart series")
    sc.add_argument("--series-id", required=True)

    ss = sub.add_parser("start-session", help="Start a new daily production session record")
    ss.add_argument("--session-id", required=True)
    ss.add_argument("--niche", required=True)
    ss.add_argument("--count", type=int, required=True)
    ss.add_argument("--batch-type", choices=["standalone", "multipart"], default=None)
    ss.add_argument("--batch-id", default=None)
    ss.add_argument("--series-id", default=None)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        data = load_registry(args.registry)

        if args.cmd == "validate":
            errs = validate_registry_data(data, schema_path=args.schema)
            if errs:
                print("[FAIL] Registry validation errors:")
                for e in errs:
                    print("  -", e)
                return 1
            print(
                f"[OK] Valid registry: {args.registry} "
                f"(items={len(data.get('items', []))}, "
                f"series={len(data.get('series', []))}, "
                f"sessions={len(data.get('daily_sessions', []))})"
            )
            return 0

        if args.cmd == "check":
            res = check_candidate(
                data,
                args.title,
                args.premise,
                series_id=args.series_id,
                part_number=args.part_number,
                conflict_or_question=args.conflict,
            )
            print(json.dumps(res, indent=2, ensure_ascii=False))
            return 0 if res["allowed"] else 2

        if args.cmd == "propose":
            kws = [k.strip() for k in args.keywords.split(",") if k.strip()]
            rec = propose_item(
                data,
                content_id=args.content_id,
                title=args.title,
                premise=args.premise,
                niche=args.niche,
                hook=args.hook,
                story_type=args.story_type,
                conflict_or_question=args.conflict,
                twist_or_payoff=args.twist,
                cliffhanger_hook=args.cliffhanger,
                target_duration_s=args.target_duration,
                series_id=args.series_id,
                part_number=args.part_number,
                total_parts=args.total_parts,
                previous_part_id=args.previous_part_id,
                batch_id=args.batch_id,
                composition_id=args.composition_id,
                subtitle_preset=args.subtitle_preset,
                keywords=kws,
            )
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(rec, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "approve":
            rec = approve_item(data, args.content_id)
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(rec, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "reject":
            rec = reject_item(data, args.content_id, reason=args.reason)
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(rec, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "register-batch":
            spec = json.loads(args.spec.read_text(encoding="utf-8"))
            summary = register_batch(
                data,
                batch_id=spec["batch_id"],
                batch_type=spec["batch_type"],
                niche=spec["niche"],
                story_type=spec["story_type"],
                episodes=spec["episodes"],
                series_id=spec.get("series_id"),
                series_title=spec.get("series_title"),
                series_logline=spec.get("series_logline", ""),
                approve=bool(args.approve or spec.get("approve", False)),
                session_id=spec.get("session_id"),
            )
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(summary, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "update-status":
            rec = update_status(
                data,
                args.content_id,
                new_status=args.status,
                output_path=args.output_path,
                production_status=args.production_status,
                story_status=args.story_status,
                composition_id=args.composition_id,
            )
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(rec, indent=2, ensure_ascii=False))
            return 0

        if args.cmd == "series-chain":
            chain = get_series_continuity(data, args.series_id)
            print(json.dumps(chain, indent=2, ensure_ascii=False))
            return 0 if chain["found_parts"] > 0 else 1

        if args.cmd == "start-session":
            sess = start_session(
                data,
                session_id=args.session_id,
                niche=args.niche,
                requested_count=args.count,
                batch_type=args.batch_type,
                batch_id=args.batch_id,
                series_id=args.series_id,
            )
            save_registry_atomic(data, args.registry, args.schema)
            print(json.dumps(sess, indent=2, ensure_ascii=False))
            return 0
    except RegistryError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 2

    return 1


if __name__ == "__main__":
    sys.exit(main())
