"""
Integration-level parser tests using the full pipeline.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.services.parser import parse

SENTENCES_PATH = Path(__file__).parent / "sentences.json"


def load_cases():
    with open(SENTENCES_PATH, encoding="utf-8") as f:
        return json.load(f)


@pytest.mark.parametrize("case", load_cases())
def test_parser_intent(case: dict) -> None:
    result = parse(text=case["text"], db_customers=[], db_items=[])
    assert result.intent == case["expected_intent"], (
        f"Text: '{case['text']}'\n"
        f"  Expected intent: {case['expected_intent']}\n"
        f"  Got intent:      {result.intent}\n"
        f"  Normalized: {result.normalized_text}"
    )


@pytest.mark.parametrize("case", [c for c in load_cases() if "amount" in c.get("expected_params", {})])
def test_parser_amount(case: dict) -> None:
    result = parse(text=case["text"], db_customers=[], db_items=[])
    expected_amount = case["expected_params"]["amount"]
    got_amount = result.params.amount or result.params.quantity
    assert got_amount == expected_amount, (
        f"Text: '{case['text']}'\n"
        f"  Expected amount: {expected_amount}\n"
        f"  Got amount:      {got_amount}"
    )
