"""Parse router – stateless; never writes to DB."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter

from app.db import db_session
from app.errors import AppError
from app.schemas import ParseRequest, ParseResponse
from app.services.parser import parse

router = APIRouter(prefix="/api", tags=["parse"])


@router.post("/parse", response_model=ParseResponse)
def parse_endpoint(req: ParseRequest) -> ParseResponse:
    with db_session() as conn:
        customers = conn.execute("SELECT id, name, normalized_name FROM customers").fetchall()
        items = conn.execute("SELECT id, name, normalized_name FROM items").fetchall()

    db_customers = [dict(r) for r in customers]
    db_items = [dict(r) for r in items]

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

    return result
