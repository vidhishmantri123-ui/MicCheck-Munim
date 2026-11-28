"""Stopwords to skip during intent and entity detection."""
from __future__ import annotations

STOPWORDS: frozenset[str] = frozenset({
    # English
    "the", "a", "an", "is", "are", "was", "were", "be", "been",
    "have", "has", "had", "do", "does", "did",
    "will", "would", "can", "could", "should",
    "i", "me", "my", "we", "our", "you", "your",
    "he", "she", "it", "they", "them",
    "and", "or", "but", "if", "in", "on", "at", "to", "of",
    "for", "with", "about", "as", "by",
    "this", "that", "these", "those",
    "what", "how", "when", "where", "who",
    # Hindi/Hinglish
    "ka", "ki", "ke", "ko", "se", "mein", "par", "aur",
    "hai", "hain", "tha", "the", "thi", "ho", "hoga",
    "ne", "yeh", "woh", "kya", "kaise", "kitna",
    "mera", "meri", "apna", "apni",
    "aaj", "kal",
    # Marathi
    "che", "chi", "cha", "la", "na", "ani", "va",
    "ahe", "aahe", "hote", "hota",
})
