"""Unit vocabulary – canonical units and conversion factors."""
from __future__ import annotations

# Maps unit aliases → canonical unit name
UNIT_ALIASES: dict[str, str] = {
    # weight
    "kg": "kg", "kilo": "kg", "kilogram": "kg", "kilos": "kg",
    "किलो": "kg", "किलोग्राम": "kg",
    "g": "g", "gm": "g", "gram": "g", "grams": "g",
    "ग्राम": "g", "ग्रा": "g",
    # volume
    "l": "l", "ltr": "l", "litre": "l", "liter": "l", "litres": "l",
    "लीटर": "l", "ली": "l",
    "ml": "ml", "milliliter": "ml", "millilitre": "ml",
    "मि.ली": "ml", "मिली": "ml",
    # count
    "pcs": "pcs", "piece": "pcs", "pieces": "pcs", "nos": "pcs",
    "packet": "pcs", "packets": "pcs", "pack": "pcs", "pkt": "pcs",
    "dozen": "dozen",
    "box": "box", "boxes": "box",
    "unit": "unit", "units": "unit",
    # generic
    "": "unit",
}

# Conversion factors to convert from unit_a → unit_b
# (a, b) : factor such that value_a * factor = value_b
CONVERSIONS: dict[tuple[str, str], float] = {
    ("g", "kg"): 0.001,
    ("kg", "g"): 1000.0,
    ("ml", "l"): 0.001,
    ("l", "ml"): 1000.0,
}


def canonical_unit(raw: str) -> str:
    return UNIT_ALIASES.get(raw.lower().strip(), raw.lower().strip() or "unit")


def convert(value: float, from_unit: str, to_unit: str) -> float | None:
    """Return converted value or None if conversion not supported."""
    if from_unit == to_unit:
        return value
    factor = CONVERSIONS.get((from_unit, to_unit))
    return value * factor if factor else None
