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


# --- Devanagari → Latin transliteration (for cross-script name matching) ------
_DEVANAGARI: dict[str, str] = {
    # independent vowels
    "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
    "ऋ": "ri", "ॠ": "rri", "ऌ": "li", "ए": "e", "ऐ": "ai", "ओ": "o",
    "औ": "au", "ऍ": "e", "ऑ": "o", "ऎ": "e", "ऒ": "o",
    # consonants (inherent 'a')
    "क": "ka", "ख": "kha", "ग": "ga", "घ": "gha", "ङ": "nga",
    "च": "cha", "छ": "chha", "ज": "ja", "झ": "jha", "ञ": "nya",
    "ट": "ta", "ठ": "tha", "ड": "da", "ढ": "dha", "ण": "na",
    "त": "ta", "थ": "tha", "द": "da", "ध": "dha", "न": "na",
    "प": "pa", "फ": "pha", "ब": "ba", "भ": "bha", "म": "ma",
    "य": "ya", "र": "ra", "ल": "la", "व": "va", "श": "sha",
    "ष": "sha", "स": "sa", "ह": "ha", "ळ": "la",
    "क़": "qa", "ख़": "kha", "ग़": "ga", "ज़": "za", "ड़": "ra",
    "ढ़": "rha", "फ़": "fa", "य़": "ya",
    # matras / signs
    "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
    "े": "e", "ै": "ai", "ॉ": "o", "ो": "o", "ौ": "au", "ॅ": "e",
    "ॉ": "o", "ं": "n", "ँ": "n", "ः": "h", "्": "", "ऽ": "",
    "ॐ": "om",
    # Devanagari digits
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
}


def to_latin(text: str) -> str:
    """Transliterate Devanagari characters to a rough Latin form."""
    out: list[str] = []
    for ch in text:
        if ch in _DEVANAGARI:
            out.append(_DEVANAGARI[ch])
        elif "\u0900" <= ch <= "\u097f":
            # Unknown Devanagari mark – drop it.
            continue
        else:
            out.append(ch)
    return "".join(out)
