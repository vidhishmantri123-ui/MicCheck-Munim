"""
Entity matching – customers and items with fuzzy + phonetic scoring.
"""
from __future__ import annotations

from typing import Any

from app.services.phonetic import combined_score

MATCH_THRESHOLD = 65.0   # minimum score to consider a match
AMBIGUOUS_DELTA = 10.0   # if top-2 scores within this range, it's ambiguous


def match_customers(
    query: str,
    customers: list[dict[str, Any]],
) -> tuple[dict | None, list[dict], bool]:
    """
    Match `query` against a list of customer dicts (must have 'name' and 'normalized_name').

    Returns:
        (best_match | None, candidates_above_threshold, is_ambiguous)
    """
    if not customers or not query.strip():
        return None, [], False

    scored = []
    for c in customers:
        score = combined_score(query, c["name"])
        if score >= MATCH_THRESHOLD:
            scored.append((score, c))

    scored.sort(key=lambda x: x[0], reverse=True)

    if not scored:
        return None, [], False

    if len(scored) == 1:
        return scored[0][1], [scored[0][1]], False

    top_score = scored[0][0]
    second_score = scored[1][0]
    ambiguous = (top_score - second_score) < AMBIGUOUS_DELTA

    candidates = [c for _, c in scored[:5]]
    return scored[0][1], candidates, ambiguous


def match_items(
    query: str,
    items: list[dict[str, Any]],
) -> dict | None:
    """
    Match `query` against item list. Returns best match above threshold or None.
    """
    if not items or not query.strip():
        return None

    scored = [(combined_score(query, it["name"]), it) for it in items]
    scored.sort(key=lambda x: x[0], reverse=True)

    if scored and scored[0][0] >= MATCH_THRESHOLD:
        return scored[0][1]
    return None
