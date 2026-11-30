"""
5-stage parser pipeline.

Stage 1: normalize + tokenize  (text_norm.py)
Stage 2: extract amount        (number_parser.py)
Stage 3: detect intent         (intents.py keyword scoring)
Stage 4: extract entities      (customer / item from remaining tokens)
Stage 5: build ParseResponse   (missing slots, confidence, confirm key)
"""
from __future__ import annotations

import re
import unicodedata
from typing import Any

from app.lexicon.honorifics import strip_honorifics
from app.lexicon.intents import (
    ACTION_INTENTS,
    INTENT_KEYWORDS,
    INTENT_PRIORITY,
)
from app.lexicon.items import get_default_price, get_item_names, lookup_item
from app.lexicon.numbers import ALL_NUMBER_WORDS
from app.lexicon.stopwords import STOPWORDS
from app.lexicon.units import UNIT_ALIASES, canonical_unit
from app.schemas import (
    Candidate,
    ConfirmInfo,
    CustomerParam,
    ItemParam,
    ParseParams,
    ParseResponse,
)
from app.services.matching import match_customers, match_items
from app.services.number_parser import extract_amount, parse_number_tokens
from app.services.text_norm import normalize_text, tokenize

# Precompute the set of every intent keyword (used to exclude keywords from
# customer-name detection).
_ALL_KEYWORDS: frozenset[str] = frozenset(
    kw for kws in INTENT_KEYWORDS.values() for kw in kws if " " not in kw
)


# ---------------------------------------------------------------------------
# Stage 3 helpers – intent scoring
# ---------------------------------------------------------------------------

def _score_intent(
    tokens: list[str],
    normalized: str,
    has_item: bool,
    has_customer: bool,
    has_quantity: bool,
) -> dict[str, float]:
    """
    Weighted keyword scoring.

    Each matched keyword contributes 1.0, multi-word phrases contribute 2.0
    (more specific). Light entity-aware boosts are then applied to intents that
    already matched a keyword, so a present item/quantity/customer tips the
    balance between otherwise similar intents.
    """
    text_joined = " ".join(tokens)
    token_set = set(tokens)
    scores: dict[str, float] = {}
    for intent, keywords in INTENT_KEYWORDS.items():
        score = 0.0
        for kw in keywords:
            if " " in kw:
                if kw in text_joined:
                    score += 2.0
            elif kw in token_set:
                score += 1.0
        if score > 0:
            scores[intent] = score

    if scores:
        if has_quantity:
            for i in ("stock_in", "stock_out"):
                if i in scores:
                    scores[i] += 0.5
        if has_item:
            for i in ("stock_in", "stock_out", "query_stock"):
                if i in scores:
                    scores[i] += 0.5
        if has_customer and not has_item:
            for i, w in (("udhaar", 0.3), ("repayment", 0.3), ("query_balance", 0.4)):
                if i in scores:
                    scores[i] += w
    return scores


def _pick_intent(scores: dict[str, float]) -> tuple[str, float]:
    if not scores:
        return "unknown", 0.0
    best_score = max(scores.values())
    top = [k for k, v in scores.items() if v == best_score]
    if len(top) == 1:
        return top[0], best_score
    for intent in INTENT_PRIORITY:
        if intent in top:
            return intent, best_score
    return top[0], best_score


# ---------------------------------------------------------------------------
# Stage 4 helpers – entity extraction
# ---------------------------------------------------------------------------

def _unit_from_tokens(tokens: list[str]) -> tuple[str, list[str]]:
    """Find the first unit token; return (unit, remaining_tokens)."""
    for i, tok in enumerate(tokens):
        canon = UNIT_ALIASES.get(tok.lower())
        if canon is not None:
            return tok.lower(), tokens[:i] + tokens[i+1:]
    return "unit", tokens


def _extract_name_tokens(tokens: list[str]) -> list[str]:
    """Filter out stopwords and known non-name tokens."""
    return [t for t in tokens if t not in STOPWORDS and len(t) > 1 and t != "rupee"]


def _extract_customer_tokens(tokens: list[str], db_items: list[dict] | None = None) -> list[str]:
    db_item_names = set()
    for it in db_items or []:
        if it.get("normalized_name"):
            db_item_names.add(it["normalized_name"])
        if it.get("name"):
            db_item_names.add(it["name"].lower())
    out: list[str] = []
    for t in tokens:
        if t in STOPWORDS or t in _ALL_KEYWORDS or len(t) <= 1 or t == "rupee":
            continue
        if _is_number_token(t):
            continue
        if lookup_item(t) is not None or t in db_item_names:
            continue
        out.append(t)
    return out


def _extract_item_tokens(tokens: list[str]) -> list[str]:
    """Tokens that can form an item name: drop stopwords, keywords, numbers."""
    return [
        t for t in tokens
        if t not in STOPWORDS and t not in _ALL_KEYWORDS
        and len(t) > 1 and t != "rupee" and not _is_number_token(t)
    ]


_FIRST_PERSON_BUY = ("i bought", "i buy", "i purchased", "i have bought",
                     "i've bought", "i had bought")


def _is_first_person_buy(text_joined: str) -> bool:
    return any(p in text_joined for p in _FIRST_PERSON_BUY)


def _extract_item_lines(tokens: list[str]) -> list[dict]:
    """
    Find every "<number> [unit] <item>" pair, e.g.
    "2 milk packets and one oil" -> [{milk,2}, {oil,1}].
    """
    lines: list[dict] = []
    i, n = 0, len(tokens)
    while i < n:
        tok = tokens[i]
        qty: float | None = None
        if _is_number_token(tok):
            qty = float(tok)
        elif tok in ALL_NUMBER_WORDS:
            qty = float(ALL_NUMBER_WORDS[tok])
        if qty is None:
            i += 1
            continue
        j = i + 1
        unit = "unit"
        if j < n and tokens[j] in UNIT_ALIASES:
            unit = canonical_unit(tokens[j])
            j += 1
        item_name = None
        while j < n:
            nm = lookup_item(tokens[j])
            if nm:
                item_name = nm
                break
            j += 1
        if item_name:
            lines.append({"item": item_name, "quantity": qty, "unit": unit})
            i = j + 1
            continue
        i += 1
    return lines


def _apply_credit_fallback(r: ParseResponse) -> ParseResponse:
    """
    A credit with no money mentioned is not udhaar ("Kiran bought 2 milk and
    1 maida") -> just move the stock. Applied after segments are merged so
    multi-item credit lines stay attached.
    """
    if (
        r.intent == "udhaar"
        and r.params.amount is None
        and (r.params.item is not None or r.params.items)
    ):
        r.intent = "stock_out"
        r.missing = [m for m in r.missing if m != "customer"]
        r.needs_confirmation = True
        r.confirm = _build_confirm("stock_out", r.params) if not r.missing else None
    return r


def _entity_signals(
    remaining: list[str], unit: str, amount: int | None
) -> tuple[bool, bool, bool]:
    """
    Inspect leftover tokens to detect coarse entity presence.

    Returns (has_item, has_customer, has_quantity).
    """
    name_tokens = _extract_name_tokens(remaining)
    has_item = unit != "unit" or any(
        lookup_item(t) is not None for t in remaining
    )
    customer_tokens = [
        t for t in name_tokens
        if lookup_item(t) is None and t not in _ALL_KEYWORDS
    ]
    has_customer = bool(customer_tokens)
    has_quantity = amount is not None
    return has_item, has_customer, has_quantity


# Tokens that mark a number as money (total cost) when adjacent.
_TOTAL_MONEY_CUES = {"rupee", "ka", "में", "chi", "for", "worth", "total",
                     "kharida", "kharidi", "kharidya", "pan"}
# Tokens that mark the amount as money (not a quantity) in a credit sentence.
_MONEY_CUES = {"rupee", "rupees", "₹", "ka", "ke", "for", "worth", "total",
               "में", "chi", "diye", "diya", "wapas", "vapas", "paid", "pay",
               "jama", "collect", "mila"}


def _find_item_in_tokens(tokens: list[str]) -> str | None:
    for t in tokens:
        name = lookup_item(t)
        if name:
            return name
    return None


def _has_money_cue(tokens: list[str]) -> bool:
    return any(t in _MONEY_CUES for t in tokens)


def _unit_price(item_name: str, db_items: list[dict]) -> float | None:
    """Best-known per-unit price (rupees) for an item: DB price, else default."""
    target = item_name.strip().lower()
    for it in db_items:
        if it.get("name", "").lower() == target or it.get("normalized_name") == target:
            p = it.get("price")
            if p:
                return float(p)
    return get_default_price(item_name)
# Tokens that mark a per-unit price when adjacent to the number.
_UNIT_PRICE_CUES = {"per", "प्रति", "each", "cost", "costs", "की", "का"}


def _is_number_token(tok: str) -> bool:
    return bool(re.match(r"^\d+(\.\d+)?$", tok))


def _extract_cost(
    remaining: list[str], quantity: float | None
) -> tuple[float | None, float | None, list[str]]:
    """
    Pull an optional purchase cost out of the leftover tokens for a stock_in.
    Returns (total_cost_rupees, unit_cost_rupees, remaining_without_cost).
    A number next to a money cue is the total; a number before a unit word is a
    per-unit price (total = unit_price * quantity).
    """
    cost: float | None = None
    unit_cost: float | None = None
    out: list[str] = []
    i = 0
    n = len(remaining)
    has_per = "per" in remaining or "प्रति" in remaining
    while i < n:
        tok = remaining[i]
        if _is_number_token(tok):
            prev = remaining[i - 1] if i > 0 else ""
            nxt = remaining[i + 1] if i + 1 < n else ""
            value = float(tok)
            is_unit = has_per or nxt in UNIT_ALIASES or prev in _UNIT_PRICE_CUES
            is_total = prev in _TOTAL_MONEY_CUES or nxt in _TOTAL_MONEY_CUES
            if is_unit and unit_cost is None:
                unit_cost = value
                i += 1
                continue
            if is_total and cost is None:
                cost = value
                if nxt == "rupee":
                    i += 1
                i += 1
                continue
        out.append(tok)
        i += 1
    if unit_cost is not None and quantity is not None and cost is None:
        cost = unit_cost * quantity
    return cost, unit_cost, out


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

CONJUNCTIONS = frozenset({
    "aur", "और", "ani", "आणि", "तसेच", "and", "also", "plus", "सोबत", "saath",
})


def _split_segments(tokens: list[str]) -> list[list[str]]:
    """Split a token stream at conjunctions into independent segments."""
    segments: list[list[str]] = []
    current: list[str] = []
    for tok in tokens:
        if tok in CONJUNCTIONS:
            if current:
                segments.append(current)
                current = []
        else:
            current.append(tok)
    if current:
        segments.append(current)
    return segments


def parse(
    text: str,
    db_customers: list[dict],
    db_items: list[dict],
    expect: str | None = None,
    context: dict | None = None,
) -> ParseResponse:
    """
    Full parse pipeline. Splits compound sentences into multiple actions; the
    top-level fields mirror the first action for backward compatibility.
    """
    normalized = normalize_text(text)
    tokens = tokenize(normalized)

    # First-person purchases ("I bought ... worth 300, includes ...") are a
    # single stock-in action even though they contain "and".
    if _is_first_person_buy(" ".join(tokens)):
        return _parse_single(text, db_customers, db_items)

    if expect and context:
        return _parse_followup(text, normalized, tokens, expect, context, db_customers, db_items)

    segments = _split_segments(tokens)
    if len(segments) <= 1:
        return _apply_credit_fallback(_parse_single(text, db_customers, db_items))

    actions = [
        _parse_single(" ".join(seg), db_customers, db_items)
        for seg in segments
        if seg
    ]
    if not actions:
        return _apply_credit_fallback(_parse_single(text, db_customers, db_items))
    actions = _attach_credit_items(actions, segments, db_items)
    actions = [_apply_credit_fallback(a) for a in actions]
    # Top-level mirrors the first action but must not contain itself.
    primary = actions[0].model_copy()
    primary.actions = actions
    return primary


def _attach_credit_items(actions, segments, db_items):
    """
    A later segment with item+quantity but no person/intent attaches to the
    preceding udhaar as goods taken on credit. Item-less unknown segments are
    dropped (counted as "not understood").
    """
    merged = []
    for idx, action in enumerate(actions):
        if (
            idx > 0
            and action.intent == "unknown"
            and merged
            and merged[-1].intent == "udhaar"
        ):
            seg_tokens = segments[idx] if idx < len(segments) else []
            name_tokens = _extract_name_tokens(seg_tokens)
            item_name = next((lookup_item(t) for t in name_tokens if lookup_item(t)), None)
            qty = None
            unit = "unit"
            for t in seg_tokens:
                if _is_number_token(t):
                    qty = float(t)
                canon = UNIT_ALIASES.get(t)
                if canon:
                    unit = canon
            if item_name and qty is not None:
                prev = merged[-1]
                items = list(prev.params.items or [])
                items.append({"item": item_name, "quantity": qty, "unit": unit})
                prev.params.items = items
                # Keep udhaar confirmed only if it already has an amount.
                continue
            # Unknown, no item → drop silently (not understood).
            continue
        merged.append(action)
    return merged or actions


def _parse_single(
    text: str,
    db_customers: list[dict],
    db_items: list[dict],
    expect: str | None = None,
    context: dict | None = None,
) -> ParseResponse:
    """
    Full parse pipeline.

    Args:
        text: raw user speech transcript
        db_customers: list of customer dicts from DB (id, name, normalized_name)
        db_items: list of item dicts from DB (id, name, normalized_name)
        expect: slot hint from follow-up question
        context: existing parse context to merge into
    """
    # --- Stage 1: normalize ---
    normalized = normalize_text(text)
    tokens = tokenize(normalized)

    # --- If this is a follow-up extraction, only extract the requested slot ---
    if expect and context:
        return _parse_followup(text, normalized, tokens, expect, context, db_customers, db_items)

    # --- Stage 2: extract amount ---
    amount_rupees, tokens_after_amount = extract_amount(tokens)

    # Unit + remaining tokens (entity extraction inputs)
    unit_raw, remaining = _unit_from_tokens(tokens_after_amount)
    unit = canonical_unit(unit_raw)
    has_item, has_customer, has_quantity = _entity_signals(
        remaining, unit, amount_rupees
    )

    # --- Stage 3: detect intent (entity-aware) ---
    intent_scores = _score_intent(
        tokens, normalized, has_item, has_customer, has_quantity
    )
    intent, raw_confidence = _pick_intent(intent_scores)

    # Fallback: "<person> <item> <qty>" with no money cue = goods on credit
    # ("Ramesh ko 2 biscuit"). Only when nothing else matched.
    if (
        intent == "unknown"
        and has_item
        and has_customer
        and has_quantity
        and not _has_money_cue(tokens)
    ):
        intent = "udhaar"
        raw_confidence = 0.6

    # First-person purchase is always a stock-in (adds to inventory).
    if _is_first_person_buy(" ".join(tokens)):
        intent = "stock_in"
        raw_confidence = 0.9

    # --- Stage 4: extract entities ---
    params = ParseParams()
    missing: list[str] = []
    candidates: list[Candidate] = []

    if intent in ("udhaar", "repayment", "query_balance"):
        # Need a customer
        name_tokens = _extract_customer_tokens(remaining, db_items)
        if name_tokens:
            query_name = " ".join(name_tokens)
            best, cands, ambiguous = match_customers(query_name, db_customers)
            if ambiguous:
                missing.append("customer")
                candidates = [
                    Candidate(
                        id=c["id"], name=c["name"],
                        balance=_customer_balance_placeholder(c)
                    )
                    for c in cands
                ]
            elif best:
                clean, spoken = strip_honorifics(query_name)
                params.customer = CustomerParam(
                    id=best["id"], name=best["name"], spoken_name=spoken, is_new=False
                )
            else:
                # New customer
                clean, spoken = strip_honorifics(query_name)
                params.customer = CustomerParam(
                    id=None, name=clean, spoken_name=spoken, is_new=True
                )
        else:
            missing.append("customer")

        if intent in ("udhaar", "repayment"):
            # "Ramesh got 2 biscuits" / "Ramesh bought 2 units of milk" -> the
            # number(s) describe goods taken on credit, not (only) a rupee amount.
            credit_item = _find_item_in_tokens(remaining) if intent == "udhaar" else None
            qty: float | None = None
            unit_cost: float | None = None
            if credit_item:
                # Unit cost: a number followed by "each" / "per" ("₹20 each").
                for i, t in enumerate(remaining):
                    if (
                        _is_number_token(t)
                        and i + 1 < len(remaining)
                        and remaining[i + 1] in ("each", "per", "प्रति")
                    ):
                        unit_cost = float(t)
                        break
                # Quantity: the first number that is not the unit cost.
                for t in remaining:
                    if _is_number_token(t) and (unit_cost is None or float(t) != unit_cost):
                        qty = float(t)
                        break
                # No explicit number left -> the extracted amount is the quantity
                # when it is not money ("got 2 biscuits").
                if qty is None and amount_rupees is not None and not _has_money_cue(remaining):
                    qty = float(amount_rupees)

            if credit_item and qty is not None:
                best_item = match_items(credit_item, db_items)
                if best_item:
                    params.item = ItemParam(id=best_item["id"], name=best_item["name"],
                                            is_new=False, names=get_item_names(best_item["name"]))
                else:
                    params.item = ItemParam(id=None, name=credit_item.title(), is_new=True,
                                            names=get_item_names(credit_item.title()))
                params.quantity = qty
                params.unit = unit
                params.items = [{"item": params.item.name, "quantity": qty, "unit": unit}]
                if unit_cost is not None:
                    params.unit_cost = unit_cost
                # A total like "₹50 worth" is kept as the rupee amount.
                if amount_rupees is not None and _has_money_cue(remaining):
                    params.amount = float(amount_rupees)
            elif amount_rupees is not None:
                params.amount = float(amount_rupees)
            else:
                missing.append("amount")

    elif intent in ("stock_in", "stock_out"):
        # Extract an optional purchase cost for stock_in before name extraction.
        cost: float | None = None
        unit_cost: float | None = None
        if intent == "stock_in":
            cost, unit_cost, remaining = _extract_cost(remaining, amount_rupees)

        lines = _extract_item_lines(remaining)
        multi = intent == "stock_in" and (
            len(lines) >= 2 or (lines and "includes" in remaining)
        )
        if multi:
            # "I bought products worth 300, includes 2 milk packets and one oil"
            params.items = lines
            first = lines[0]
            best_item = match_items(first["item"], db_items)
            if best_item:
                params.item = ItemParam(id=best_item["id"], name=best_item["name"],
                                        is_new=False, names=get_item_names(best_item["name"]))
            else:
                params.item = ItemParam(id=None, name=first["item"].title(), is_new=True,
                                        names=get_item_names(first["item"].title()))
            params.quantity = first["quantity"]
            params.unit = first["unit"]
            if amount_rupees is not None and _has_money_cue(remaining):
                params.cost = float(amount_rupees)
        else:
            # Need an item + quantity + unit
            name_tokens = _extract_item_tokens(remaining)
            item_name_str = " ".join(name_tokens) if name_tokens else ""

            # Try catalog lookup first (whole string, then per-token)
            catalog_name = lookup_item(item_name_str) if item_name_str else None
            if not catalog_name:
                for tok in name_tokens:
                    catalog_name = lookup_item(tok)
                    if catalog_name:
                        break

            if catalog_name:
                best_item = match_items(catalog_name, db_items)
            else:
                best_item = match_items(item_name_str, db_items) if item_name_str else None

            if best_item:
                params.item = ItemParam(id=best_item["id"], name=best_item["name"], is_new=False,
                                        names=get_item_names(best_item["name"]))
            elif item_name_str:
                resolved = catalog_name or item_name_str.title()
                params.item = ItemParam(id=None, name=resolved, is_new=True,
                                        names=get_item_names(resolved))
            else:
                missing.append("item")

            if amount_rupees is not None:
                # "took the milk for 300" -> the money is a total; convert to a
                # quantity using the item's per-unit price when known.
                price = _unit_price(params.item.name, db_items) if params.item else None
                if intent == "stock_out" and _has_money_cue(remaining) and price and price > 0:
                    params.quantity = amount_rupees / price
                else:
                    params.quantity = float(amount_rupees)
            else:
                missing.append("quantity")

            params.unit = unit
            if intent == "stock_in":
                if cost is not None:
                    params.cost = cost
                if unit_cost is not None:
                    params.unit_cost = unit_cost

    elif intent == "expense":
        if amount_rupees is not None:
            params.amount = float(amount_rupees)
        else:
            missing.append("amount")

        # Label is everything that's not a number/rupee token
        label_tokens = _extract_name_tokens(remaining)
        params.label = " ".join(label_tokens).strip() or None
        if not params.label:
            missing.append("label") if "label" not in missing else None

    elif intent == "query_stock":
        name_tokens = _extract_name_tokens(remaining)
        if name_tokens:
            item_name_str = " ".join(name_tokens)
            best_item = match_items(item_name_str, db_items)
            if best_item:
                params.item = ItemParam(id=best_item["id"], name=best_item["name"], is_new=False,
                                        names=get_item_names(best_item["name"]))
            # If no match, query_stock without item = "what's low?"

    # --- Stage 5: build response ---
    needs_confirmation = intent in ACTION_INTENTS
    confirm = _build_confirm(intent, params) if needs_confirmation and not missing else None

    # Adjust confidence
    confidence = _compute_confidence(intent, raw_confidence, missing, bool(candidates))

    return ParseResponse(
        intent=intent,
        confidence=confidence,
        normalized_text=normalized,
        params=params,
        missing=missing,
        candidates=candidates,
        needs_confirmation=needs_confirmation,
        confirm=confirm,
    )


# ---------------------------------------------------------------------------
# Follow-up slot extraction
# ---------------------------------------------------------------------------

def _parse_followup(
    text: str,
    normalized: str,
    tokens: list[str],
    expect: str,
    context: dict,
    db_customers: list[dict],
    db_items: list[dict],
) -> ParseResponse:
    ctx_params = dict(context.get("params", {}))

    if expect == "amount":
        amount, _ = extract_amount(tokens)
        if amount is not None:
            ctx_params["amount"] = float(amount)

    elif expect == "quantity":
        amount, remaining = extract_amount(tokens)
        if amount is not None:
            ctx_params["quantity"] = float(amount)
            unit_raw, _ = _unit_from_tokens(remaining)
            ctx_params["unit"] = canonical_unit(unit_raw)

    elif expect == "customer":
        name_tokens = _extract_customer_tokens(tokens, db_items)
        if name_tokens:
            query_name = " ".join(name_tokens)
            best, cands, ambiguous = match_customers(query_name, db_customers)
            if best and not ambiguous:
                clean, spoken = strip_honorifics(query_name)
                ctx_params["customer"] = {
                    "id": best["id"], "name": best["name"],
                    "spoken_name": spoken, "is_new": False,
                }
            elif not ambiguous:
                clean, spoken = strip_honorifics(query_name)
                ctx_params["customer"] = {
                    "id": None, "name": clean, "spoken_name": spoken, "is_new": True,
                }

    elif expect == "item":
        name_tokens = _extract_name_tokens(tokens)
        if name_tokens:
            item_name_str = " ".join(name_tokens)
            best_item = match_items(item_name_str, db_items)
            if best_item:
                ctx_params["item"] = {"id": best_item["id"], "name": best_item["name"], "is_new": False,
                                      "names": get_item_names(best_item["name"])}
            else:
                ctx_params["item"] = {"id": None, "name": item_name_str.title(), "is_new": True,
                                      "names": get_item_names(item_name_str.title())}

    # Reconstruct ParseParams from merged ctx_params
    merged_intent = context.get("intent", "unknown")
    params = _dict_to_params(ctx_params)
    missing = _compute_missing(merged_intent, params)
    needs_confirmation = merged_intent in ACTION_INTENTS
    confirm = _build_confirm(merged_intent, params) if needs_confirmation and not missing else None

    return ParseResponse(
        intent=merged_intent,
        confidence=1.0 if not missing else 0.6,
        normalized_text=normalized,
        params=params,
        missing=missing,
        candidates=[],
        needs_confirmation=needs_confirmation,
        confirm=confirm,
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _dict_to_params(d: dict) -> ParseParams:
    p = ParseParams()
    if "amount" in d:
        p.amount = d["amount"]
    if "label" in d:
        p.label = d["label"]
    if "quantity" in d:
        p.quantity = d["quantity"]
    if "unit" in d:
        p.unit = d["unit"]
    if "customer" in d and d["customer"]:
        c = d["customer"]
        p.customer = CustomerParam(**c) if isinstance(c, dict) else c
    if "item" in d and d["item"]:
        it = d["item"]
        p.item = ItemParam(**it) if isinstance(it, dict) else it
    return p


def _compute_missing(intent: str, params: ParseParams) -> list[str]:
    missing = []
    if intent in ("udhaar", "repayment"):
        if not params.customer:
            missing.append("customer")
        # A credit of goods ("got 2 biscuits") needs no rupee amount.
        if params.amount is None and not params.items:
            missing.append("amount")
    elif intent == "query_balance":
        if not params.customer:
            missing.append("customer")
    elif intent in ("stock_in", "stock_out"):
        if not params.item:
            missing.append("item")
        if params.quantity is None:
            missing.append("quantity")
    elif intent == "expense":
        if params.amount is None:
            missing.append("amount")
    return missing


def _build_confirm(intent: str, params: ParseParams) -> ConfirmInfo | None:
    key_map = {
        "udhaar": "confirm.udhaar",
        "repayment": "confirm.repayment",
        "expense": "confirm.expense",
        "stock_in": "confirm.stock_in",
        "stock_out": "confirm.stock_out",
    }
    key = key_map.get(intent)
    if not key:
        return None
    cp: dict = {}
    if params.customer:
        cp["name"] = params.customer.spoken_name
    if params.amount is not None:
        cp["amount"] = params.amount
    if params.label:
        cp["label"] = params.label
    if params.item:
        cp["item"] = params.item.name
    if params.quantity is not None:
        cp["quantity"] = params.quantity
        cp["unit"] = params.unit or "unit"
    if intent == "stock_in" and params.cost is not None:
        cp["cost"] = params.cost
        key = "confirm.stock_in.cost"
    return ConfirmInfo(key=key, params=cp)


def _compute_confidence(
    intent: str,
    raw: float,
    missing: list[str],
    ambiguous: bool,
) -> float:
    if intent == "unknown":
        return 0.0
    if missing or ambiguous:
        return 0.6
    return min(1.0, 0.7 + raw * 0.3)


def _customer_balance_placeholder(c: dict) -> float:
    """Return 0.0 – real balance loaded at the router level if needed."""
    return 0.0
