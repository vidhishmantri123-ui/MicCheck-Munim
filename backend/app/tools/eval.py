"""
Eval script: runs the sentences.json test cases through the parser
and prints a per-sentence pass/fail table with overall accuracy.

Usage (from repo root or backend/):
    python -m app.tools.eval
    # or
    python backend/app/tools/eval.py
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

# Allow running from repo root
sys.path.insert(0, str(Path(__file__).parents[3] / "backend"))

from app.services.parser import parse
from app.services.text_norm import normalize_text


SENTENCES_PATH = Path(__file__).parents[3] / "backend" / "tests" / "sentences.json"


def run_eval() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
    except Exception:
        pass
    with open(SENTENCES_PATH, encoding="utf-8") as f:
        cases = json.load(f)

    total = len(cases)
    passed = 0

    # Column widths
    W_TEXT = 38
    W_EXP = 16
    W_GOT = 16
    W_OK = 6

    header = (
        f"{'Text':<{W_TEXT}} {'Expected':<{W_EXP}} {'Got':<{W_GOT}} {'Pass':<{W_OK}}"
    )
    print(header)
    print("-" * len(header))

    for case in cases:
        text = case["text"]
        expected_intent = case["expected_intent"]
        expected_params = case.get("expected_params", {})

        result = parse(text=text, db_customers=[], db_items=[])
        got_intent = result.intent

        intent_ok = got_intent == expected_intent
        params_ok = True
        for key, exp_val in expected_params.items():
            if key == "amount":
                got_val = result.params.amount
                params_ok = params_ok and (got_val == exp_val)
            elif key == "has_customer":
                params_ok = params_ok and (result.params.customer is not None)
            elif key == "has_item":
                params_ok = params_ok and (result.params.item is not None)

        ok = intent_ok and params_ok
        if ok:
            passed += 1

        status = "PASS" if ok else "FAIL"
        text_display = text[:W_TEXT - 1] if len(text) > W_TEXT - 1 else text
        print(
            f"{text_display:<{W_TEXT}} {expected_intent:<{W_EXP}} {got_intent:<{W_GOT}} {status}"
        )

    print("-" * len(header))
    accuracy = passed / total * 100 if total else 0
    print(f"\nResult: {passed}/{total} passed  ({accuracy:.1f}% accuracy)\n")
    if accuracy < 70:
        sys.exit(1)


if __name__ == "__main__":
    run_eval()
