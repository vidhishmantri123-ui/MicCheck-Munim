"""Query router – read-only queries."""
from __future__ import annotations

from fastapi import APIRouter

from app.db import db_session
from app.errors import bad_request
from app.schemas import AnswerInfo, QueryRequest, QueryResponse, paise_to_rupees
from app.services.ledger import customer_balance_paise
from app.services.summary import outstanding_summary, today_summary

router = APIRouter(prefix="/api", tags=["query"])


@router.post("/query", response_model=QueryResponse)
def query(req: QueryRequest) -> QueryResponse:
    intent = req.intent
    params = req.params or {}

    with db_session() as conn:

        if intent == "query_balance":
            customer_data = params.get("customer") or {}
            name = customer_data.get("name", "") if isinstance(customer_data, dict) else str(customer_data)
            if not name:
                raise bad_request("missing_customer", "Customer name required")

            # Fuzzy find customer
            from app.services.matching import match_customers
            all_customers = [dict(r) for r in conn.execute("SELECT id, name FROM customers").fetchall()]
            best, _, _ = match_customers(name, all_customers)
            if not best:
                return QueryResponse(
                    answer=AnswerInfo(key="query.balance.unknown", params={"name": name}),
                    data={"name": name},
                )
            balance_paise = customer_balance_paise(conn, best["id"])
            balance = paise_to_rupees(balance_paise)
            return QueryResponse(
                answer=AnswerInfo(key="query.balance",
                                  params={"name": best["name"], "balance": balance}),
                data={"customer_id": best["id"], "name": best["name"], "balance": balance},
            )

        elif intent == "query_summary":
            summary = today_summary(conn)
            return QueryResponse(
                answer=AnswerInfo(key="query.summary", params=summary),
                data=summary,
            )

        elif intent == "query_stock":
            item_data = params.get("item")
            if item_data:
                item_name = item_data.get("name", "") if isinstance(item_data, dict) else str(item_data)
                from app.services.matching import match_items
                all_items = [dict(r) for r in conn.execute("SELECT id, name, quantity, unit, low_threshold FROM items").fetchall()]
                best = match_items(item_name, all_items)
                if not best:
                    return QueryResponse(
                        answer=AnswerInfo(key="query.stock.unknown", params={"item": item_name}),
                        data={"item": item_name},
                    )
                return QueryResponse(
                    answer=AnswerInfo(key="query.stock.item",
                                      params={"item": best["name"], "quantity": best["quantity"], "unit": best["unit"]}),
                    data=best,
                )
            else:
                # Return low-stock items
                rows = conn.execute(
                    "SELECT id, name, quantity, unit, low_threshold FROM items WHERE quantity <= low_threshold ORDER BY quantity"
                ).fetchall()
                low_items = [dict(r) for r in rows]
                return QueryResponse(
                    answer=AnswerInfo(key="query.stock.low", params={"count": len(low_items)}),
                    data={"low_items": low_items},
                )

        elif intent == "query_outstanding":
            data = outstanding_summary(conn)
            return QueryResponse(
                answer=AnswerInfo(key="query.outstanding",
                                  params={"total": data["total_outstanding"],
                                          "count": len(data["top_debtors"])}),
                data=data,
            )

        else:
            raise bad_request("unknown_intent", f"Unknown query intent: {intent}")
