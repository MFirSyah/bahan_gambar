"""Deterministic Indonesian number-word <-> digit expansion for ASR alignment.

Converts numeric ASR tokens such as `"2"`, `"13,"`, `"04"`, `"1984"`, `"02:13"`,
`"24.5"` into canonical Indonesian spoken word sequences (e.g. `["tiga", "belas"]`,
`["seribu", "sembilan", "ratus", "delapan", "puluh", "empat"]`) so `tts/aligner.py`
can reconcile faster-whisper digit output against spelled-out Indonesian reference
transcripts without hardcoded per-episode lookup tables.
"""

from __future__ import annotations

import re

_UNITS: tuple[str, ...] = (
    "nol",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
)

_ORDINAL_WORDS: dict[int, list[str]] = {
    1: ["pertama"],
    2: ["kedua"],
    3: ["ketiga"],
    4: ["keempat"],
    5: ["kelima"],
    6: ["keenam"],
    7: ["ketujuh"],
    8: ["kedelapan"],
    9: ["kesembilan"],
    10: ["kesepuluh"],
}

_TIME_RE = re.compile(r"^(\d{1,2})[:.](\d{2})$")
_DEC_RE = re.compile(r"^(\d+)[,.](\d+)$")
_INT_RE = re.compile(r"^\d{1,6}$")
_STRIP_PUNCT_RE = re.compile(r"^[^\w]+|[^\w]+$", re.UNICODE)


def int_to_indonesian_words(n: int) -> list[str]:
    """Convert non-negative integer `0 <= n <= 999999` to Indonesian spoken word list."""
    if n < 0 or n > 999_999:
        return []
    if n < 10:
        return [_UNITS[n]]
    if n == 10:
        return ["sepuluh"]
    if n == 11:
        return ["sebelas"]
    if n < 20:
        return [_UNITS[n - 10], "belas"]
    if n < 100:
        tens, rem = divmod(n, 10)
        out = [_UNITS[tens], "puluh"]
        if rem:
            out.extend(int_to_indonesian_words(rem))
        return out
    if n < 200:
        rem = n - 100
        return ["seratus"] + (int_to_indonesian_words(rem) if rem else [])
    if n < 1000:
        hundreds, rem = divmod(n, 100)
        out = [_UNITS[hundreds], "ratus"]
        if rem:
            out.extend(int_to_indonesian_words(rem))
        return out
    if n < 2000:
        rem = n - 1000
        return ["seribu"] + (int_to_indonesian_words(rem) if rem else [])
    thousands, rem = divmod(n, 1000)
    out = int_to_indonesian_words(thousands) + ["ribu"]
    if rem:
        out.extend(int_to_indonesian_words(rem))
    return out


def expand_asr_numeric_candidates(asr_token: str) -> list[list[str]]:
    """Return candidate normalized Indonesian spoken word lists for a numeric ASR token.

    Returns an empty list if *asr_token* does not represent a numeric/clock token.
    Multiple candidates handle natural Indonesian alternatives (e.g. `0` -> `nol`/`kosong`,
    `04` -> `empat` or `nol empat` or `kosong empat`, `02:13` -> `dua lewat tiga belas`
    or `dua tiga belas`, `1984` -> full year or paired `sembilan belas delapan puluh empat`).
    """
    cleaned = _STRIP_PUNCT_RE.sub("", asr_token.strip())
    if not cleaned:
        return []

    candidates: list[list[str]] = []

    def _add(seq: list[str]) -> None:
        if seq and seq not in candidates:
            candidates.append(seq)

    # 1. Clock time e.g. 02:13 or 14.30
    mt = _TIME_RE.match(cleaned)
    if mt:
        hh_s, mm_s = mt.group(1), mt.group(2)
        hh, mm = int(hh_s), int(mm_s)
        if 0 <= hh <= 24 and 0 <= mm <= 59:
            hw = int_to_indonesian_words(hh)
            if mm == 0:
                _add(hw)
                _add(hw + ["tepat"])
                _add(hw + ["nol", "nol"])
            else:
                mw = int_to_indonesian_words(mm)
                _add(hw + ["lewat"] + mw)
                _add(hw + ["lebih"] + mw)
                _add(hw + mw)
                if mm == 30 and hh < 24:
                    _add(["setengah"] + int_to_indonesian_words(hh + 1))

    # 2. Decimal e.g. 0,00 or 14.20 (skip thousand-separator like 1.000)
    md = _DEC_RE.match(cleaned)
    if md:
        left, right = md.group(1), md.group(2)
        if "." in cleaned and len(right) == 3 and left != "0":
            val = int(left + right)
            _add(int_to_indonesian_words(val))
        else:
            lw = int_to_indonesian_words(int(left))
            rw_digits = [_UNITS[int(d)] for d in right if d.isdigit()]
            rw_val = int_to_indonesian_words(int(right))
            _add(lw + ["koma"] + rw_digits)
            _add(lw + ["koma"] + rw_val)
            if int(left) == 0 and int(right) == 0:
                _add(["nol"])
                _add(["kosong"])

    # 3. Pure integer e.g. 2, 04, 13, 1984
    if _INT_RE.match(cleaned):
        val = int(cleaned)
        if val == 0:
            _add(["nol"])
            _add(["kosong"])
        else:
            _add(int_to_indonesian_words(val))
        if val in _ORDINAL_WORDS:
            _add(_ORDINAL_WORDS[val])
        # Leading zero forms (e.g. "04" -> "nol empat", "kosong empat")
        if cleaned.startswith("0") and len(cleaned) >= 2:
            _add(["nol" if ch == "0" else _UNITS[int(ch)] for ch in cleaned])
            _add(["kosong" if ch == "0" else _UNITS[int(ch)] for ch in cleaned])
        # Digit-by-digit reading for short codes (2..4 digits)
        if 2 <= len(cleaned) <= 4:
            _add([_UNITS[int(ch)] for ch in cleaned])
            if "0" in cleaned:
                _add(["kosong" if ch == "0" else _UNITS[int(ch)] for ch in cleaned])
        # Spoken Indonesian year pairing (e.g. 1984 -> sembilan belas delapan puluh empat)
        if len(cleaned) == 4 and 1100 <= val <= 2099:
            hi, lo = divmod(val, 100)
            if lo > 0:
                _add(int_to_indonesian_words(hi) + int_to_indonesian_words(lo))

    return candidates
