"""Text normalization pipeline – step 1 of the parser."""
from __future__ import annotations

import re
import unicodedata

from app.lexicon.numbers import DEVANAGARI_DIGITS

# Currency patterns → single token "RUPEE"
_CURRENCY_PATTERNS = re.compile(
    r"₹|Rs\.?|rs\.?|रु\.?|रुपये?|रुपया|rupaye?|rupees?|rupiya",
    re.IGNORECASE,
)

# Commas inside numbers ("1,200" → "1200")
_COMMA_NUMBER = re.compile(r"(\d),(\d)")

# Collapse whitespace
_WS = re.compile(r"\s+")

# Strip punctuation except "?" and "."  (keep "." for decimal numbers handled later)
_PUNCT = re.compile(r"[!,;:'\"\(\)\[\]{}<>|@#%^&*+=~`\\/_-]")


def _devanagari_digits_to_ascii(text: str) -> str:
    for dev, asc in DEVANAGARI_DIGITS.items():
        text = text.replace(dev, asc)
    return text


def normalize_text(text: str) -> str:
    """
    Full normalization:
      1. Unicode NFC
      2. Devanagari digit → ASCII digit
      3. Currency tokens → RUPEE
      4. Comma-inside-numbers removed
      5. Lowercase Latin characters
      6. Strip non-essential punctuation (keep ?)
      7. Collapse whitespace
    """
    # 1. NFC
    text = unicodedata.normalize("NFC", text)
    # 2. Devanagari digits
    text = _devanagari_digits_to_ascii(text)
    # 3. Currency
    text = _CURRENCY_PATTERNS.sub(" RUPEE ", text)
    # 4. Comma inside numbers
    text = _COMMA_NUMBER.sub(r"\1\2", text)
    # 5. Lowercase Latin
    text = text.lower()
    # 6. Punctuation (preserve ? and .)
    text = _PUNCT.sub(" ", text)
    # 7. Collapse whitespace
    text = _WS.sub(" ", text).strip()
    return text


def tokenize(text: str) -> list[str]:
    """Split normalized text into tokens (trailing '?' is not part of a word)."""
    return [t for t in (tok.strip("?") for tok in text.split()) if t]
