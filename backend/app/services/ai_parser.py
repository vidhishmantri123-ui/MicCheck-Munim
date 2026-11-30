"""AI parse orchestration: weak-detection, provider selection, rate limit,
cache, and mapping AI JSON into the same ParseResponse shape as the rules parser.

The AI only runs when a key is configured, AI is enabled, and the rules result
is weak. Any failure silently falls back to the rules result.
"""
from __future__ import annotations

import time
from collections import OrderedDict, deque
from dataclasses import dataclass, field

from app.config import settings
from app.lexicon.honorifics import strip_honorifics
from app.lexicon.intents import ACTION_INTENTS
from app.lexicon.items import get_item_names, lookup_item
from app.schemas import ParseParams, ParseResponse
from app.services.ai.base import AIError, Provider
from app.services.ai.gemini import GeminiProvider
from app.services.ai.validate import validate_and_ground
from app.services.matching import match_items
from app.services.number_parser import parse_number_tokens
from app.services.parser import (
    CONJUNCTIONS,
    _build_confirm,
    _compute_missing,
    _dict_to_params,
)
from app.services.text_norm import normalize_text

_CACHE_TTL = 600.0  # 10 minutes
_CACHE_MAX = 128
_cache: "OrderedDict[str, tuple[float, 'AIOutcome']]" = OrderedDict()
_call_times: deque[float] = deque()


@dataclass
class AIOutcome:
    result: ParseResponse | None = None
    used: bool = False
    reason: str | None = None
    unclear: list[str] = field(default_factory=list)


def _provider() -> Provider | None:
    if settings.ai_provider == "gemini":
        return GeminiProvider(settings.gemini_api_key, settings.gemini_model)
    return None


def _rate_ok() -> bool:
    now = time.monotonic()
    while _call_times and now - _call_times[0] > 60.0:
        _call_times.popleft()
    if len(_call_times) >= settings.ai_max_calls_per_minute:
        return False
    _call_times.append(now)
    return True


def _cache_get(key: str) -> AIOutcome | None:
    hit = _cache.get(key)
    if hit and hit[0] > time.monotonic():
        _cache.move_to_end(key)
        return hit[1]
    _cache.pop(key, None)
    return None


def _cache_put(key: str, outcome: AIOutcome) -> None:
    _cache[key] = (time.monotonic() + _CACHE_TTL, outcome)
    _cache.move_to_end(key)
    while len(_cache) > _CACHE_MAX:
        _cache.popitem(last=False)


def _segments(text: str) -> list[str]:
    norm = normalize_text(text)
    tokens = norm.split()
    segs: list[list[str]] = [[]]
    for tok in tokens:
        if tok in CONJUNCTIONS:
            segs.append([])
        else:
            segs[-1].append(tok)
    return [" ".join(s) for s in segs if s]


def _is_weak(rules: ParseResponse, text: str) -> bool:
    if rules.intent == "unknown" or rules.confidence < 0.7 or rules.missing:
        return True
    # A new (unmatched) customer or item is a real weakness the AI can resolve.
    cust = rules.params.customer
    if rules.intent in ("udhaar", "repayment", "query_balance") and cust and cust.is_new:
        return True
    if rules.intent in ("stock_in", "stock_out") and rules.params.item and rules.params.item.is_new:
        return True
    if len(_segments(text)) > max(1, len(rules.actions)):
        return True
    # Leftover number or item word not referenced by any action evidence.
    norm = normalize_text(text)
    used = " ".join(
        [rules.normalized_text] + [a.normalized_text for a in rules.actions]
    )
    used_tokens = set(used.split())
    for tok in norm.split():
        if tok in used_tokens:
            continue
        if parse_number_tokens([tok]) is not None:
            return True
        if lookup_item(tok):
            return True
    return False


def _customer_dict(name: str) -> dict:
    clean, spoken = strip_honorifics(name)
    return {"id": None, "name": clean, "spoken_name": spoken, "is_new": True}


def _item_dict(name: str, db_items: list[dict]) -> dict:
    matched = match_items(name, db_items)
    if matched:
        return {
            "id": matched["id"],
            "name": matched["name"],
            "is_new": False,
            "names": get_item_names(matched["name"]),
        }
    return {"id": None, "name": name, "is_new": True, "names": get_item_names(name)}


def _action_to_response(
    action: dict, db_customers: list[dict], db_items: list[dict]
) -> ParseResponse:
    intent = action["intent"]
    d: dict = {}

    if intent in ("udhaar", "repayment", "query_balance"):
        if action.get("customer"):
            d["customer"] = _customer_dict(str(action["customer"]))
        if intent in ("udhaar", "repayment"):
            d["amount"] = action.get("amount")
        if intent == "udhaar" and action.get("items"):
            d["items"] = [
                {
                    "item": it["name"],
                    "name": it["name"],
                    "quantity": it.get("quantity"),
                    "unit": it.get("unit") or "unit",
                }
                for it in action["items"]
            ]
    elif intent == "expense":
        d["amount"] = action.get("amount")
        d["label"] = action.get("label")
    elif intent in ("stock_in", "stock_out"):
        items = action.get("items") or []
        if items:
            first = items[0]
            d["item"] = _item_dict(first["name"], db_items)
            d["quantity"] = first.get("quantity")
            d["unit"] = first.get("unit") or "unit"
        if intent == "stock_in":
            d["cost"] = action.get("total_cost")

    params: ParseParams = _dict_to_params(d)
    if "items" in d:
        params.items = d["items"]
    if "cost" in d:
        params.cost = d["cost"]

    missing = _compute_missing(intent, params)
    needs = intent in ACTION_INTENTS
    confirm = _build_confirm(intent, params) if needs and not missing else None

    return ParseResponse(
        intent=intent,
        confidence=1.0 if not missing else 0.6,
        normalized_text=normalize_text(action.get("evidence", "")),
        params=params,
        missing=missing,
        candidates=[],
        needs_confirmation=needs,
        confirm=confirm,
    )


def _score(res: ParseResponse) -> tuple[int, int]:
    """Higher is better: (recognized actions, -missing)."""
    recognized = sum(1 for a in res.actions if a.intent != "unknown")
    return (recognized, -len(res.missing))


def _recognized(res: ParseResponse) -> int:
    return sum(1 for a in res.actions if a.intent != "unknown")


def maybe_enhance(
    text: str,
    lang: str | None,
    rules: ParseResponse,
    db_customers: list[dict],
    db_items: list[dict],
    expect: str | None,
) -> AIOutcome:
    # Follow-up slot answers always use the rules parser only.
    if expect:
        return AIOutcome()
    if not settings.ai_enabled:
        return AIOutcome(reason="disabled")
    if not settings.ai_configured:
        return AIOutcome(reason="no_key")
    if not settings.ai_force and not _is_weak(rules, text):
        return AIOutcome(reason="confident_rules")

    key = normalize_text(text)
    cached = _cache_get(key)
    if cached is not None:
        return cached

    if not _rate_ok():
        return AIOutcome(reason="rate_limited")

    provider = _provider()
    if provider is None:
        return AIOutcome(reason="error")

    try:
        raw = provider.extract(text, lang)
    except AIError as exc:
        reason = str(exc) if str(exc) else "error"
        if reason.startswith("http_"):
            reason = "error"
        return AIOutcome(reason=reason)
    except Exception:
        return AIOutcome(reason="error")

    try:
        actions, unclear = validate_and_ground(raw, text, db_items)
    except AIError:
        return AIOutcome(reason="invalid")

    if not actions:
        return AIOutcome(reason="invalid", unclear=unclear)

    responses = [_action_to_response(a, db_customers, db_items) for a in actions]
    primary = responses[0].model_copy()
    primary.actions = responses
    primary.confidence = 0.9

    outcome: AIOutcome
    if _recognized(primary) > 0 and _score(primary) > _score(rules):
        outcome = AIOutcome(result=primary, used=True, reason=None, unclear=unclear)
    else:
        outcome = AIOutcome(reason="confident_rules", unclear=unclear)

    if settings.debug_log_ai:
        # Redacted metadata only; never the transcript or key.
        print(f"[ai] used={outcome.used} reason={outcome.reason} actions={len(actions)}")

    _cache_put(key, outcome)
    return outcome