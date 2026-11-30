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
    "aaj", "kal", "hi", "ही", "to", "toh",
    # Query filler that must never leak into a customer name
    # ("How much money is he yet to be paid?" -> no bogus name).
    "much", "money", "yet", "owe", "owed", "due", "dues", "balance",
    "please", "kindly", "about", "which", "worth", "each", "per", "total",
    "want", "wanna", "need", "like", "would", "some", "back",
    "cost", "costs", "each", "per", "worth", "which",
    # Marathi
    "che", "chi", "cha", "la", "na", "ani", "va",
    "ahe", "aahe", "hote", "hota",
    # Devanagari honorifics / fillers
    "जी", "श्री", "साहेब", "काका", "काकू", "भाई", "बाई", "दядा", "ताई",
    # Devanagari connectives / verbs that must not join a name
    "का", "की", "के", "को", "ने", "में", "से", "पर", "और", "या",
    "है", "हैं", "था", "थे", "थी", "हो", "होता", "होती",
    "गया", "गई", "गए", "दिया", "दिए", "लिया", "लिए", "किया", "कीए",
    "वापस", "बाकी", "बाकiyo", "रुपये", "रुपए", "पैसे", "कितना", "कितने",
    # Marathi Devanagari connectives
    "चे", "च्या", "चा", "ची", "आहे", "आहेत", "ला", "किती", "बाकी", "पये",
    "उधार", "दे", "घे", "होता", "होती", "म्हणा", "म्हण",
    # Action verbs / connectives that should never be part of a name or label
    # (Hinglish). Keeps "Ramesh ne 500 rupaye diye" -> customer "ramesh".
    "diye", "diya", "diiye", "wapas", "wapsi", "kiye", "kiya", "kiye",
    "chukaye", "chukaya", "bheja", "bheji", "bhejo", "mila", "milay",
    "aaya", "aaye", "gaya", "gaye", "becha", "bechi", "nikla", "nikli",
    "liya", "liye", "dena", "lena",
})
