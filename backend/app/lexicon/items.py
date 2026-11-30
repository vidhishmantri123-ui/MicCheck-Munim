"""
Common kirana item names with multi-language variants.
Used for fuzzy matching / normalization.
"""
from __future__ import annotations

# List of items: (canonical_name, unit, [aliases_en], [aliases_hi], [aliases_mr])
ITEM_CATALOG: list[dict] = [
    {
        "name": "Atta", "unit": "kg",
        "en": ["atta", "wheat flour", "flour"],
        "hi": ["आटा", "गेहूं का आटा"],
        "mr": ["कणिक", "गव्हाचे पीठ"],
    },
    {
        "name": "Chawal", "unit": "kg",
        "en": ["rice", "chawal"],
        "hi": ["चावल"],
        "mr": ["तांदूळ"],
    },
    {
        "name": "Dal", "unit": "kg",
        "en": ["dal", "daal", "lentils", "pulses"],
        "hi": ["दाल"],
        "mr": ["डाळ"],
    },
    {
        "name": "Chini", "unit": "kg",
        "en": ["sugar", "chini"],
        "hi": ["चीनी", "शक्कर"],
        "mr": ["साखर"],
    },
    {
        "name": "Tel", "unit": "l",
        "en": ["oil", "tel", "cooking oil"],
        "hi": ["तेल", "खाना पकाने का तेल"],
        "mr": ["तेल"],
    },
    {
        "name": "Namak", "unit": "kg",
        "en": ["salt", "namak"],
        "hi": ["नमक"],
        "mr": ["मीठ"],
    },
    {
        "name": "Doodh", "unit": "l",
        "en": ["milk", "doodh"],
        "hi": ["दूध"],
        "mr": ["दूध"],
    },
    {
        "name": "Chai Patti", "unit": "g",
        "en": ["tea", "chai", "chai patti", "tea leaves"],
        "hi": ["चाय पत्ती", "चाय"],
        "mr": ["चहा", "चहाची पाने"],
    },
    {
        "name": "Biscuit", "unit": "pcs",
        "en": ["biscuit", "biscuits", "cookie"],
        "hi": ["बिस्कुट"],
        "mr": ["बिस्कीट"],
    },
    {
        "name": "Soap", "unit": "pcs",
        "en": ["soap", "sabun"],
        "hi": ["साबुन"],
        "mr": ["साबण"],
    },
    {
        "name": "Maida", "unit": "kg",
        "en": ["maida", "maida flour", "white flour"],
        "hi": ["मैदा"],
        "mr": ["मैदा"],
    },
    {
        "name": "Dhaniya", "unit": "g",
        "en": ["dhaniya", "coriander", "dhania"],
        "hi": ["धनिया"],
        "mr": ["धने", "कोथिंबीर"],
    },
]

# Flat lookup: all variants (normalized) → canonical name
_ITEM_LOOKUP: dict[str, str] = {}
for _item in ITEM_CATALOG:
    for _lang in ("en", "hi", "mr"):
        for _alias in _item.get(_lang, []):
            _ITEM_LOOKUP[_alias.lower()] = _item["name"]


def lookup_item(word: str) -> str | None:
    """Return canonical item name for a word, or None."""
    return _ITEM_LOOKUP.get(word.lower())


# Canonical name → {en, hi, mr} display names (first alias per language).
_ITEM_NAMES: dict[str, dict[str, str]] = {}
for _item in ITEM_CATALOG:
    _ITEM_NAMES[_item["name"]] = {
        "en": _item["name"],
        "hi": _item.get("hi", [_item["name"]])[0],
        "mr": _item.get("mr", [_item["name"]])[0],
    }


def get_item_names(name: str) -> dict[str, str] | None:
    """Return the {en, hi, mr} display-name map for a known item, else None."""
    return _ITEM_NAMES.get(name)


# Fallback per-unit price (rupees, per the item's canonical unit) used when the
# user does not state a price. Keeps the inventory price column populated.
_ITEM_PRICES: dict[str, float] = {
    "Atta": 30.0, "Chawal": 50.0, "Dal": 80.0, "Chini": 45.0, "Tel": 150.0,
    "Namak": 20.0, "Doodh": 25.0, "Chai Patti": 0.2, "Biscuit": 5.0,
    "Soap": 40.0, "Maida": 40.0, "Dhaniya": 0.2,
}


def get_default_price(name: str) -> float | None:
    """Return a fallback per-unit price in rupees for a known item, else None."""
    return _ITEM_PRICES.get(name)
