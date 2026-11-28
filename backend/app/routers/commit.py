"""Commit router – writes to DB, idempotent via request_id."""
from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.db import db_session, db_write
from app.errors import AppError, bad_request, not_found
from app.schemas import (
    ActivityItem,
    AnswerInfo,
    CommitRequest,
    CommitResponse,
    paise_to_rupees,
    rupees_to_paise,
)
from app.services.ledger import (
    add_expense,
    add_transaction,
    customer_balance_paise,
    get_or_create_customer,
)
from app.services.stock import add_stock, get_or_create_item, remove_stock

router = APIRouter(prefix="/api", tags=["commit"])


@router.post("/commit", response_model=CommitResponse)
def commit(req: CommitRequest) -> CommitResponse:
    req_id = str(req.request_id)

    # Check idempotency
    with db_session() as conn:
        cached = conn.execute(
            "SELECT response_json FROM idempotency WHERE request_id = ?", (req_id,)
        ).fetchone()

    if cached:
        stored = json.loads(cached[0])
        stored["duplicate"] = True
        return CommitResponse(**stored)

    intent = req.intent
    params = req.params
    warning: str | None = None

    with db_write() as conn:
        result: dict = {}
        answer = AnswerInfo(key="commit.unknown", params={})
        activity: ActivityItem | None = None

        # ----------------------------------------------------------------
        if intent == "udhaar":
            amount = params.get("amount")
            customer_data = params.get("customer", {})
            if not amount or amount <= 0:
                raise bad_request("invalid_amount", "Amount must be > 0")
            if not customer_data or not customer_data.get("name"):
                raise bad_request("missing_customer", "Customer is required")

            amount_paise = rupees_to_paise(float(amount))
            c = get_or_create_customer(conn, customer_data["name"], customer_data.get("is_new", False))
            tx = add_transaction(conn, c["id"], "credit", amount_paise, params.get("note", ""))
            balance_paise = customer_balance_paise(conn, c["id"])
            balance = paise_to_rupees(balance_paise)
            spoken = customer_data.get("spoken_name", c["name"])

            result = {"transaction_id": tx["id"], "customer_id": c["id"],
                      "balance": balance, "amount": paise_to_rupees(amount_paise)}
            answer = AnswerInfo(key="commit.udhaar.done",
                                params={"name": spoken, "amount": paise_to_rupees(amount_paise), "balance": balance})
            activity = ActivityItem(id=tx["id"], kind="udhaar",
                                    params={"customer": spoken, "customer_id": c["id"]},
                                    amount=paise_to_rupees(amount_paise),
                                    created_at=tx["created_at"])

        # ----------------------------------------------------------------
        elif intent == "repayment":
            amount = params.get("amount")
            customer_data = params.get("customer", {})
            if not amount or amount <= 0:
                raise bad_request("invalid_amount", "Amount must be > 0")
            if not customer_data or not customer_data.get("name"):
                raise bad_request("missing_customer", "Customer is required")

            amount_paise = rupees_to_paise(float(amount))
            c = get_or_create_customer(conn, customer_data["name"])
            tx = add_transaction(conn, c["id"], "repayment", amount_paise)
            balance_paise = customer_balance_paise(conn, c["id"])
            balance = paise_to_rupees(balance_paise)
            spoken = customer_data.get("spoken_name", c["name"])

            if balance_paise < 0:
                warning = "overpaid"

            result = {"transaction_id": tx["id"], "customer_id": c["id"],
                      "balance": balance, "amount": paise_to_rupees(amount_paise)}
            answer = AnswerInfo(key="commit.repayment.done",
                                params={"name": spoken, "amount": paise_to_rupees(amount_paise), "balance": balance})
            activity = ActivityItem(id=tx["id"], kind="repayment",
                                    params={"customer": spoken, "customer_id": c["id"]},
                                    amount=paise_to_rupees(amount_paise),
                                    created_at=tx["created_at"])

        # ----------------------------------------------------------------
        elif intent == "expense":
            amount = params.get("amount")
            label = params.get("label", "Expense")
            if not amount or amount <= 0:
                raise bad_request("invalid_amount", "Amount must be > 0")
            if not label:
                raise bad_request("missing_label", "Expense label is required")

            amount_paise = rupees_to_paise(float(amount))
            exp = add_expense(conn, label, amount_paise)
            result = {"expense_id": exp["id"], "label": label, "amount": paise_to_rupees(amount_paise)}
            answer = AnswerInfo(key="commit.expense.done",
                                params={"label": label, "amount": paise_to_rupees(amount_paise)})
            activity = ActivityItem(id=exp["id"], kind="expense",
                                    params={"label": label},
                                    amount=paise_to_rupees(amount_paise),
                                    created_at=exp["created_at"])

        # ----------------------------------------------------------------
        elif intent == "stock_in":
            item_data = params.get("item", {})
            qty = params.get("quantity")
            unit = params.get("unit", "unit")
            if not item_data or not item_data.get("name"):
                raise bad_request("missing_item", "Item is required")
            if not qty or float(qty) <= 0:
                raise bad_request("invalid_quantity", "Quantity must be > 0")

            item = get_or_create_item(conn, item_data["name"], unit)
            updated, warning = add_stock(conn, item["id"], float(qty), unit)
            result = {"item_id": item["id"], "item": item["name"],
                      "quantity": updated["quantity"], "unit": updated["unit"]}
            answer = AnswerInfo(key="commit.stock_in.done",
                                params={"item": item["name"], "quantity": float(qty),
                                        "unit": unit, "stock": updated["quantity"]})
            activity = ActivityItem(id=item["id"], kind="stock_in",
                                    params={"item": item["name"], "quantity": float(qty)},
                                    created_at=updated.get("created_at", ""))

        # ----------------------------------------------------------------
        elif intent == "stock_out":
            item_data = params.get("item", {})
            qty = params.get("quantity")
            unit = params.get("unit", "unit")
            if not item_data or not item_data.get("name"):
                raise bad_request("missing_item", "Item is required")
            if not qty or float(qty) <= 0:
                raise bad_request("invalid_quantity", "Quantity must be > 0")

            item = get_or_create_item(conn, item_data["name"], unit)
            updated, warning = remove_stock(conn, item["id"], float(qty), unit)
            result = {"item_id": item["id"], "item": item["name"],
                      "quantity": updated["quantity"], "unit": updated["unit"]}
            answer = AnswerInfo(key="commit.stock_out.done",
                                params={"item": item["name"], "quantity": float(qty),
                                        "unit": unit, "stock": updated["quantity"]})
            activity = ActivityItem(id=item["id"], kind="stock_out",
                                    params={"item": item["name"], "quantity": float(qty)},
                                    created_at=updated.get("created_at", ""))

        else:
            raise bad_request("unknown_intent", f"Unknown intent: {intent}")

        # Store idempotency record
        response = CommitResponse(
            ok=True,
            intent=intent,
            duplicate=False,
            warning=warning,
            result=result,
            answer=answer,
            activity_item=activity,
        )
        conn.execute(
            "INSERT OR IGNORE INTO idempotency(request_id, response_json, created_at) VALUES (?, ?, datetime('now'))",
            (req_id, response.model_dump_json()),
        )
        return response
