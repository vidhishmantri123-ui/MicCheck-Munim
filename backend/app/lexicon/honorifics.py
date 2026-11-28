"""Honorific suffixes to strip from names."""
from __future__ import annotations

# These suffixes are removed to get a clean name, but preserved in spoken_name
HONORIFIC_SUFFIXES: list[str] = [
    # Hindi/Marathi
    "ji", "jee", "bhai", "ben", "behen", "dada", "didi",
    "sahab", "saheb", "saab", "sir", "madam",
    "kaka", "kaki", "mama", "mami", "tai", "kaku",
    # English
    "mr", "mrs", "ms", "dr",
]

# Prefixes
HONORIFIC_PREFIXES: list[str] = [
    "shri", "श्री", "smt", "श्रीमती",
    "mr", "mrs", "ms", "dr",
]


def strip_honorifics(name: str) -> tuple[str, str]:
    """
    Returns (clean_name, spoken_name).
    spoken_name keeps the honorifics as originally given.
    """
    spoken = name.strip()
    words = spoken.split()
    # Remove trailing honorifics
    while words and words[-1].lower().rstrip(".") in HONORIFIC_SUFFIXES:
        words.pop()
    # Remove leading honorifics
    while words and words[0].lower().rstrip(".") in HONORIFIC_PREFIXES:
        words.pop(0)
    clean = " ".join(words).strip() or spoken
    return clean, spoken
