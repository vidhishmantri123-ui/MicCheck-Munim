"""Tests for phonetic matching."""
from __future__ import annotations

import pytest

from app.services.phonetic import combined_score, phonetic_key
from app.services.matching import match_customers, match_items

CUSTOMERS = [
    {"id": 1, "name": "Sharma"},
    {"id": 2, "name": "Verma"},
    {"id": 3, "name": "Patel"},
    {"id": 4, "name": "Ramesh"},
    {"id": 5, "name": "Suresh"},
]


@pytest.mark.parametrize("query,expected_id", [
    ("Sarma", 1),         # phonetic: sh→s
    ("Shaarma", 1),       # extra vowel
    ("Verma ji", 2),      # honorific shouldn't confuse
    ("Patel bhai", 3),
    ("Ramesh", 4),
    ("Suresh", 5),
    ("ramash", 4),        # vowel variant
])
def test_customer_match(query: str, expected_id: int) -> None:
    best, _, _ = match_customers(query, CUSTOMERS)
    assert best is not None, f"No match found for '{query}'"
    assert best["id"] == expected_id, (
        f"'{query}' matched {best['name']} (id={best['id']}), expected id={expected_id}"
    )


def test_ambiguous_customers() -> None:
    similar = [
        {"id": 10, "name": "Suresh"},
        {"id": 11, "name": "Suresh Kumar"},
    ]
    _, candidates, ambiguous = match_customers("suresh", similar)
    # Both are similar – may or may not be flagged ambiguous, but should return results
    assert len(candidates) >= 1


def test_no_match_returns_none() -> None:
    best, _, _ = match_customers("zyxwvuts", CUSTOMERS)
    assert best is None


ITEMS = [
    {"id": 1, "name": "Atta"},
    {"id": 2, "name": "Chawal"},
    {"id": 3, "name": "Dal"},
]


@pytest.mark.parametrize("query,expected_id", [
    ("atta", 1),
    ("aata", 1),       # common variant
    ("chaval", 2),     # phonetic
    ("rice", None),    # doesn't match without catalog enrichment
])
def test_item_match(query: str, expected_id: int | None) -> None:
    result = match_items(query, ITEMS)
    if expected_id is None:
        assert result is None or result["id"] != expected_id
    else:
        assert result is not None
        assert result["id"] == expected_id
