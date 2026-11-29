"""
Number parser – converts sequences of number words/digits into integers.

Handles:
  - Pure digits: "200", "1500"
  - Word sequences: "do sau pachaas" → 250
  - Mixed: "2 sau" → 200, "ek hazaar paanch sau" → 1500
  - Multipliers: sau, hazaar, lakh, crore
  - Devanagari words (already converted by text_norm if digits, but word tokens remain)
"""
from __future__ import annotations

import re

from app.lexicon.numbers import (
    ALL_DEVANAGARI_WORDS,
    ALL_NUMBER_WORDS,
    MULTIPLIERS,
)

_DIGIT_RE = re.compile(r"^\d+(\.\d+)?$")


def _word_to_base(token: str) -> int | None:
    """Return 0–999 value of a single word token, or None."""
    # Check Devanagari first (they overlap Latin for some words)
    if token in ALL_DEVANAGARI_WORDS:
        return ALL_DEVANAGARI_WORDS[token]
    return ALL_NUMBER_WORDS.get(token.lower())


def parse_number_tokens(tokens: list[str]) -> int | None:
    """
    Try to parse a list of tokens as a single number.
    Returns the integer value or None if not a number sequence.
    """
    if not tokens:
        return None

    # Single pure digit token
    if len(tokens) == 1 and _DIGIT_RE.match(tokens[0]):
        return int(float(tokens[0]))

    # Walk tokens left-to-right, accumulating with multipliers
    result = 0
    current = 0  # accumulator before next multiplier

    for tok in tokens:
        # Pure digit
        if _DIGIT_RE.match(tok):
            current += int(float(tok))
            continue

        # Multiplier?
        mult = MULTIPLIERS.get(tok.lower()) or MULTIPLIERS.get(tok)
        if mult:
            if current == 0:
                current = 1  # "sau" alone means 100
            if mult >= 100_000:
                # lakh/crore: apply to entire result+current so far
                result = (result + current) * mult
                current = 0
            elif mult == 1000:
                result += current * mult
                current = 0
            else:  # 100 (sau)
                current *= mult
            continue

        # Base word?
        base = _word_to_base(tok)
        if base is not None:
            current += base
            continue

        # Unrecognized → abort
        return None

    return result + current


def extract_amount(tokens: list[str]) -> tuple[int | None, list[str]]:
    """
    Scan `tokens` for the longest number sequence (possibly preceded by RUPEE).
    Returns (amount_in_rupees_int_or_none, remaining_tokens).
    """
    # Look for RUPEE marker
    rupee_idx: int | None = None
    if "rupee" in tokens:
        rupee_idx = tokens.index("rupee")

    best_value: int | None = None
    best_start = -1
    best_end = -1
    best_span = -1

    n = len(tokens)
    for start in range(n):
        if tokens[start] == "rupee":
            continue
        for end in range(start + 1, min(start + 8, n) + 1):
            raw = tokens[start:end]
            chunk = [t for t in raw if t != "rupee"]
            val = parse_number_tokens(chunk)
            if val is not None and val > 0:
                # Span counts only real (non-rupee) tokens so a trailing
                # "rupee" does not make a price outrank the quantity.
                span = (end - start) - (1 if "rupee" in raw else 0)
                if span > best_span:
                    best_value = val
                    best_start = start
                    best_end = end
                    best_span = span

    if best_value is None:
        return None, tokens

    # Include a RUPEE token that immediately precedes the number
    actual_start = best_start
    if rupee_idx is not None and rupee_idx == best_start - 1:
        actual_start = rupee_idx

    remaining = tokens[:actual_start] + tokens[best_end:]
    return best_value, remaining
