"""Test that every number 1–100 parses correctly in EN, HI (Latin) and MR (Latin)."""
from __future__ import annotations

import pytest

from app.lexicon.numbers import (
    ENGLISH_ONES,
    HINDI_ONES,
    MARATHI_ONES,
    ALL_DEVANAGARI_WORDS,
)
from app.services.number_parser import parse_number_tokens


# ---------------------------------------------------------------------------
# English 1-100
# ---------------------------------------------------------------------------

ENGLISH_1_100 = {k: v for k, v in ENGLISH_ONES.items() if 1 <= v <= 100}


@pytest.mark.parametrize("word,expected", list(ENGLISH_1_100.items()))
def test_english_numbers(word: str, expected: int) -> None:
    # Multi-word ("twenty one") must be tokenised first
    tokens = word.split()
    result = parse_number_tokens(tokens)
    assert result == expected, f"'{word}' → {result}, expected {expected}"


# ---------------------------------------------------------------------------
# Hindi Latin 1-100
# ---------------------------------------------------------------------------

HINDI_1_100 = {k: v for k, v in HINDI_ONES.items() if 1 <= v <= 100}


@pytest.mark.parametrize("word,expected", list(HINDI_1_100.items()))
def test_hindi_numbers(word: str, expected: int) -> None:
    result = parse_number_tokens([word])
    assert result == expected, f"'{word}' → {result}, expected {expected}"


# ---------------------------------------------------------------------------
# Marathi Latin 1-100
# ---------------------------------------------------------------------------

MARATHI_1_100 = {k: v for k, v in MARATHI_ONES.items() if 1 <= v <= 100}


@pytest.mark.parametrize("word,expected", list(MARATHI_1_100.items()))
def test_marathi_numbers(word: str, expected: int) -> None:
    result = parse_number_tokens([word])
    assert result == expected, f"'{word}' → {result}, expected {expected}"


# ---------------------------------------------------------------------------
# Devanagari words 1-100
# ---------------------------------------------------------------------------

DEVA_1_100 = {k: v for k, v in ALL_DEVANAGARI_WORDS.items() if 1 <= v <= 100}


@pytest.mark.parametrize("word,expected", list(DEVA_1_100.items()))
def test_devanagari_numbers(word: str, expected: int) -> None:
    result = parse_number_tokens([word])
    assert result == expected, f"'{word}' (Devanagari) → {result}, expected {expected}"


# ---------------------------------------------------------------------------
# Composed numbers
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("tokens,expected", [
    (["do", "sau", "pachaas"], 250),
    (["paanch", "sau"], 500),
    (["ek", "hazaar", "paanch", "sau"], 1500),
    (["do", "hazaar"], 2000),
    (["ek", "lakh"], 100_000),
    (["ek", "lakh", "paanch", "hazaar"], 105_000),
    (["two", "hundred", "fifty"], 250),
    (["one", "thousand", "five", "hundred"], 1500),
])
def test_composed_numbers(tokens: list[str], expected: int) -> None:
    result = parse_number_tokens(tokens)
    assert result == expected, f"{tokens} → {result}, expected {expected}"
