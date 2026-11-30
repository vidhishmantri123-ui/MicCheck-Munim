"""Data / list endpoints: customers, stock, summary, activity."""
from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import db_session
from app.schemas import (
    ActivityResponse,
    CustomerRow,
    CustomersResponse,
    ItemRow,
    StockResponse,
    SummaryResponse,
    paise_to_rupees,
)
from app.services.ledger import customer_balance_paise, customer_last_activity
from app.lexicon.items import get_item_names
from app.services.matching import match_customers, match_items
from app.services.summary import activity_feed, today_summary

router = APIRouter(prefix="/api", tags=["data"])


@router.get("/customers", response_model=CustomersResponse)
def list_customers(q: str = Query(default="", alias="q")) -> CustomersResponse:
    with db_session() as conn:
        all_customers = [
            dict(r) for r in conn.execute("SELECT id, name, normalized_name FROM customers").fetchall()
        ]
        total_outstanding_row = conn.execute(
            """
            SELECT COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END), 0)
            FROM transactions
            """
        ).fetchone()

        if q:
            matched = [c for _, c in
                       sorted([(s, c) for c in all_customers
                               for s in [match_customers(q, [c])[0]]
                               if s is not None], key=lambda x: 0, reverse=True)]
            # simpler: filter by fuzzy
            from app.services.phonetic import combined_score
            filtered = [(combined_score(q, c["name"]), c) for c in all_customers]
            filtered = [(s, c) for s, c in filtered if s >= 50]
            filtered.sort(key=lambda x: x[0], reverse=True)
            all_customers = [c for _, c in filtered]

        rows = []
        for c in all_customers:
            bal_paise = customer_balance_paise(conn, c["id"])
            last_act = customer_last_activity(conn, c["id"])
            rows.append(CustomerRow(
                id=c["id"],
                name=c["name"],
                balance=paise_to_rupees(max(0, bal_paise)),
                last_activity_at=last_act,
            ))

        rows.sort(key=lambda r: r.balance, reverse=True)
        total_outstanding = paise_to_rupees(max(0, total_outstanding_row[0]))

        # Counts are over ALL customers, independent of the search filter.
        total_customers = conn.execute(
            "SELECT COUNT(*) FROM customers"
        ).fetchone()[0]
        owing = conn.execute(
            "SELECT COUNT(*) FROM customers c WHERE ("
            "SELECT COALESCE(SUM(CASE WHEN type='credit' THEN amount_paise ELSE -amount_paise END),0)"
            " FROM transactions WHERE customer_id=c.id) > 0"
        ).fetchone()[0]

    return CustomersResponse(
        customers=rows,
        total_outstanding=total_outstanding,
        counts={"customers": total_customers, "owing": owing},
    )


@router.get("/stock", response_model=StockResponse)
def list_stock(q: str = Query(default="", alias="q")) -> StockResponse:
    with db_session() as conn:
        all_items = [
            dict(r) for r in conn.execute(
                "SELECT id, name, normalized_name, quantity, unit, low_threshold FROM items"
            ).fetchall()
        ]
        # Latest known per-unit cost per item (rupees) from stock-in movements.
        price_by_item: dict[int, float] = {}
        for r in conn.execute(
            "SELECT item_id, cost_paise, delta FROM stock_movements "
            "WHERE cost_paise IS NOT NULL AND delta > 0 ORDER BY id DESC"
        ).fetchall():
            if r["item_id"] not in price_by_item:
                price_by_item[r["item_id"]] = (r["cost_paise"] / r["delta"]) / 100.0

    if q:
        from app.services.phonetic import combined_score
        filtered = [(combined_score(q, it["name"]), it) for it in all_items]
        filtered = [(s, it) for s, it in filtered if s >= 50]
        filtered.sort(key=lambda x: x[0], reverse=True)
        all_items = [it for _, it in filtered]

    items = []
    for it in all_items:
        is_low = it["quantity"] <= it["low_threshold"]
        items.append(ItemRow(
            id=it["id"],
            name=it["name"],
            names=get_item_names(it["name"]),
            quantity=it["quantity"],
            unit=it["unit"],
            low_threshold=it["low_threshold"],
            is_low=is_low,
            price=price_by_item.get(it["id"]),
        ))

    # Sort: low items first, then alphabetical
    items.sort(key=lambda i: (not i.is_low, i.name))
    return StockResponse(items=items)


@router.get("/summary/today", response_model=SummaryResponse)
def summary_today(date: str | None = Query(default=None)) -> SummaryResponse:
    with db_session() as conn:
        data = today_summary(conn, date)
    return SummaryResponse(**data)


@router.get("/activity", response_model=ActivityResponse)
def activity(limit: int = Query(default=20, le=100)) -> ActivityResponse:
    with db_session() as conn:
        feed = activity_feed(conn, limit)
    from app.schemas import ActivityItemRaw
    return ActivityResponse(items=[ActivityItemRaw(**item) for item in feed])
