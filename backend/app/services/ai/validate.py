"""Validation and grounding for AI extraction results.

Keeps the model honest: rejects whole results that break the schema, and drops
per-action fields that are not supported by the input text. Surviving actions
are returned in the AI schema shape; the orchestrator maps them through the
 SAME normalization/matching/confirmation path as the rules parser.
"""
from __future__ import annotations

import math
from typing import Any

from app.lexicon.intents import ALL_INTENTS
from app.services.ai.base import AIError
from app.services.matching import match_items
from app.services.number_parser import parse_number_tokens
from app.services.phonetic import phonetic_key
from app.services.text_norm import normalize_text, tokenize

MAX_ACTIONS = 8
MAX_AMOUNT = 10_000_000


def _all_numbers(tokens: list[str]) -> set[float]:
    """Every number value present in the token stream (digits, words, sequences)."""
    values: set[float] = set()
    n = len(tokens)
    for start in range(n):
        for end in range(start + 1, min(start + 8, n) + 1):
            val = parse_number_tokens(tokens[start:end])
            if val is not None and val > 0:
                values.add(float(val))
    return values


def _is_derivable(value: float, allowed: set[float]) -> bool:
    """A value is OK if it appears in the text, or is a product of two values
    that do (covers a per-unit price multiplied by a quantity)."""
    if value in allowed:
        return True
    for a in allowed:
        for b in allowed:
            if a != b and abs(a * b - value) < 1e-6:
                return True
    return False


def _name_in_input(name: str, input_norm: str) -> bool:
    norm = normalize_text(name)
    if norm and norm in input_norm:
        return True
    key = phonetic_key(name)
    if not key:
        return False
    return any(phonetic_key(tok) == key for tok in input_norm.split())


def _clean_item(
    item: dict, input_norm: str, db_items: list[dict]
) -> dict | None:
    name = (item.get("name") or "").strip()
    if not name:
        return None
    matched = match_items(name, db_items)
    if matched:
        name = matched["name"]
    elif normalize_text(name) not in input_norm:
        # Unknown item allowed only if its words appear in the input.
        return None
    quantity = item.get("quantity")
    unit = item.get("unit")
    if quantity is not None:
        try:
            quantity = float(quantity)
        except (TypeError, ValueError):
            quantity = None
        if quantity is not None and quantity <= 0:
            quantity = None
    return {"name": name, "quantity": quantity, "unit": unit}


def validate_and_ground(
    raw: Any, input_text: str, db_items: list[dict]
) -> tuple[list[dict], list[str]]:
    """Return (cleaned_actions, unclear). Raise AIError('invalid') if the whole
    result is unusable (bad schema, too many actions, ...)."""
    if not isinstance(raw, dict):
        raise AIError("invalid")
    actions = raw.get("actions")
    unclear_raw = raw.get("unclear", [])
    if not isinstance(actions, list) or not isinstance(unclear_raw, list):
        raise AIError("invalid")
    if len(actions) > MAX_ACTIONS:
        raise AIError("invalid")

    input_norm = normalize_text(input_text)
    allowed = _all_numbers(tokenize(input_norm))
    unclear = [str(u) for u in unclear_raw if str(u).strip()]

    cleaned: list[dict] = []
    for action in actions:
        if not isinstance(action, dict):
            continue
        intent = action.get("intent")
        if intent not in ALL_INTENTS:
            continue
        evidence = (action.get("evidence") or "").strip()
        if not evidence or normalize_text(evidence) not in input_norm:
            # Evidence must be grounded in the input; otherwise drop the action.
            if evidence:
                unclear.append(evidence)
            continue

        out: dict[str, Any] = {
            "intent": intent,
            "customer": action.get("customer"),
            "amount": action.get("amount"),
            "label": action.get("label"),
            "items": [],
            "total_cost": action.get("total_cost"),
            "evidence": evidence,
        }

        # Amount grounding
        amount = out["amount"]
        if amount is not None:
            try:
                amount = float(amount)
            except (TypeError, ValueError):
                amount = None
            if (
                amount is None
                or not math.isfinite(amount)
                or amount <= 0
                or amount > MAX_AMOUNT
                or not _is_derivable(amount, allowed)
            ):
                amount = None
            out["amount"] = amount

        # total_cost grounding
        cost = out["total_cost"]
        if cost is not None:
            try:
                cost = float(cost)
            except (TypeError, ValueError):
                cost = None
            if (
                cost is None
                or not math.isfinite(cost)
                or cost <= 0
                or cost > MAX_AMOUNT
                or not _is_derivable(cost, allowed)
            ):
                cost = None
            out["total_cost"] = cost

        # Customer grounding
        customer = out["customer"]
        if customer is not None and not _name_in_input(str(customer), input_norm):
            out["customer"] = None

        # Items
        raw_items = action.get("items") or []
        if isinstance(raw_items, list):
            for it in raw_items:
                if not isinstance(it, dict):
                    continue
                cleaned_item = _clean_item(it, input_norm, db_items)
                if cleaned_item is not None:
                    q = cleaned_item["quantity"]
                    if q is not None and not _is_derivable(q, allowed):
                        cleaned_item["quantity"] = None
                    out["items"].append(cleaned_item)

        cleaned.append(out)

    return cleaned, unclear