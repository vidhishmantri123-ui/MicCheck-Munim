"""Parse router – stateless; never writes to DB."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter

from app.db import db_session
from app.errors import AppError
from app.schemas import AiInfo, ParseRequest, ParseResponse
from app.services.ai_parser import maybe_enhance
from app.services.parser import parse

router = APIRouter(prefix="/api", tags=["parse"])


@router.post("/parse", response_model=ParseResponse)
def parse_endpoint(req: ParseRequest) -> ParseResponse:
    with db_session() as conn:
        customers = conn.execute("SELECT id, name, normalized_name FROM customers").fetchall()
        items = conn.execute("SELECT id, name, normalized_name FROM items").fetchall()
        price_by_item: dict[int, float] = {}
        for r in conn.execute(
            "SELECT item_id, cost_paise, delta FROM stock_movements "
            "WHERE cost_paise IS NOT NULL AND delta > 0 ORDER BY id DESC"
        ).fetchall():
            if r["item_id"] not in price_by_item:
                price_by_item[r["item_id"]] = (r["cost_paise"] / r["delta"]) / 100.0

    db_customers = [dict(r) for r in customers]
    db_items = [dict(r) for r in items]
    for it in db_items:
        it["price"] = price_by_item.get(it["id"])

    # Enrich candidates with balance for customer-ambiguous responses
    result = parse(
        text=req.text,
        db_customers=db_customers,
        db_items=db_items,
        expect=req.expect,
        context=req.context,
    )

    # Back-fill candidate balances from DB if we have them
    if result.candidates:
        with db_session() as conn:
            for cand in result.candidates:
                row = conn.execute(
                    """
                    SELECT
                        COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END), 0)
                    FROM transactions WHERE customer_id = ?
                    """,
                    (cand.id,),
                ).fetchone()
                from app.schemas import paise_to_rupees
                cand.balance = paise_to_rupees(max(0, row[0]))

    # Optional AI layer: only when weak + configured + enabled. Falls back to
    # the rules result on any failure. Follow-up (expect) stays rules-only.
    outcome = maybe_enhance(
        text=req.text,
        lang=req.lang,
        rules=result,
        db_customers=db_customers,
        db_items=db_items,
        expect=req.expect,
    )
    if outcome.used and outcome.result is not None:
        result = outcome.result
        result.source = "ai"
        result.unclear = outcome.unclear
        result.ai = AiInfo(used=True, reason=None)
        # Back-fill candidate balances for the AI result too.
        if result.candidates:
            with db_session() as conn:
                for cand in result.candidates:
                    row = conn.execute(
                        """
                        SELECT
                            COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END), 0)
                        FROM transactions WHERE customer_id = ?
                        """,
                        (cand.id,),
                    ).fetchone()
                    from app.schemas import paise_to_rupees
                    cand.balance = paise_to_rupees(max(0, row[0]))
    else:
        result.source = "rules"
        result.ai = AiInfo(used=False, reason=outcome.reason)
        result.unclear = outcome.unclear if outcome.used else []

    return result
