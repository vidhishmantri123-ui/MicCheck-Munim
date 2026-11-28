"""
Phonetic matching helpers for Indic names.

Strategy:
  1. Rough phonetic key: collapse vowel variants, common consonant pairs,
     Devanagari script fold.
  2. rapidfuzz token_sort_ratio for fuzzy string similarity.
  3. Combined score used by matching.py.
"""
from __future__ import annotations

import re
import unicodedata

from rapidfuzz import fuzz

# Vowel normalisations in Latin transliteration
_VOWEL_RE = re.compile(r"aa|ee|oo|ii|uu")
_VOWEL_REPL = {"aa": "a", "ee": "i", "oo": "u", "ii": "i", "uu": "u"}

# Consonant clusters
_CONSONANT_RE = re.compile(r"ph|bh|gh|kh|dh|th|chh|sh|jh")
_CONSONANT_REPL = {"ph": "f", "bh": "b", "gh": "g", "kh": "k",
                   "dh": "d", "th": "t", "chh": "ch", "sh": "s", "jh": "j"}


def _fold_vowels(s: str) -> str:
    return _VOWEL_RE.sub(lambda m: _VOWEL_REPL[m.group()], s)


def _fold_consonants(s: str) -> str:
    return _CONSONANT_RE.sub(lambda m: _CONSONANT_REPL[m.group()], s)


def phonetic_key(name: str) -> str:
    """Generate a rough phonetic key for a name."""
    # Devanagari → remove diacritics (keeping consonant base chars only)
    s = unicodedata.normalize("NFD", name.lower())
    s = "".join(c for c in s if unicodedata.category(c) not in ("Mn",))
    # Latin fold
    s = _fold_vowels(s)
    s = _fold_consonants(s)
    # Remove non-alpha
    s = re.sub(r"[^a-z\u0900-\u097f]", "", s)
    # Deduplicate consecutive identical chars
    s = re.sub(r"(.)\1+", r"\1", s)
    return s


def fuzzy_score(a: str, b: str) -> float:
    """Return 0-100 fuzzy similarity between two strings."""
    return fuzz.token_sort_ratio(a.lower(), b.lower())


def combined_score(query: str, candidate: str) -> float:
    """
    Return a 0-100 score combining phonetic key match and fuzzy string ratio.
    """
    # Direct fuzzy score
    direct = fuzzy_score(query, candidate)
    # Phonetic key comparison
    pk_q = phonetic_key(query)
    pk_c = phonetic_key(candidate)
    phonetic = fuzzy_score(pk_q, pk_c)
    # Weighted average (direct slightly higher weight)
    return 0.6 * direct + 0.4 * phonetic
