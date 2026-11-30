"""Commit router – writes to DB, idempotent via request_id.

Supports the legacy single-action body and a batch body
{request_id, actions: [{intent, params}, ...]} that runs in ONE transaction.
"""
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
from app.lexicon.items import get_default_price

router = APIRouter(prefix="/api", tags=["commit"])

MAX_BATCH = 8


def _commit_one(conn, intent: str, params: dict) -> dict:
    """Execute one action inside an existing transaction. Returns a dict with
    result, answer, activity, warning."""
    result: dict = {}
    answer = AnswerInfo(key="commit.unknown", params={})
    activity: ActivityItem | None = None
    warning: str | None = None

    if intent == "udhaar":
        amount = params.get("amount")
        items = params.get("items") or []
        customer_data = params.get("customer", {})
        if (not amount or amount <= 0) and not items:
            raise bad_request("invalid_amount", "Amount must be > 0")
        if not customer_data or not customer_data.get("name"):
            raise bad_request("missing_customer", "Customer is required")

        amount_paise = rupees_to_paise(float(amount)) if amount else 0
        c = get_or_create_customer(conn, customer_data["name"], customer_data.get("is_new", False))
        tx = add_transaction(conn, c["id"], "credit", amount_paise, params.get("note", ""))
        balance_paise = customer_balance_paise(conn, c["id"])
        balance = paise_to_rupees(balance_paise)
        spoken = customer_data.get("spoken_name", c["name"])

        # Goods taken on credit: reduce stock for each item (clamped at zero).
        items = params.get("items") or []
        for line in items:
            item_name = line.get("item") or line.get("name")
            qty = line.get("quantity")
            unit = line.get("unit", "unit")
            if not item_name or not qty:
                continue
            item = get_or_create_item(conn, item_name, unit)
            _, w = remove_stock(conn, item["id"], float(qty), unit)
            if w:
                warning = w

        result = {"transaction_id": tx["id"], "customer_id": c["id"],
                  "balance": balance, "amount": paise_to_rupees(amount_paise)}
        answer = AnswerInfo(key="commit.udhaar.done",
                            params={"name": spoken, "amount": paise_to_rupees(amount_paise), "balance": balance})
        activity = ActivityItem(id=tx["id"], kind="udhaar",
                                params={"customer": spoken, "customer_id": c["id"]},
                                amount=paise_to_rupees(amount_paise),
                                created_at=tx["created_at"])

    elif intent == "repayment":
        amount = params.get("amount")
        customer_data = params.get("customer", {})
        if not amount or amount <= 0:
            raise bad_request("invalid_amount", "Amount must be > 0")
        if not customer_data or not customer_data.get("name"):
            raise bad_request("missing_customer", "Customer is required")

        amount_paise = rupees_to_paise(float(amount))
        c = get_or_create_customer(conn, customer_data["name"])
        spoken = customer_data.get("spoken_name", c["name"])
        outstanding_paise = customer_balance_paise(conn, c["id"])
        # A repayment only reduces what is actually owed. Any excess is NOT
        # stored as an advance: the balance stays put and the payment is just
        # noted in recent activity.
        applied_paise = min(amount_paise, outstanding_paise) if outstanding_paise > 0 else 0
        if applied_paise > 0:
            tx = add_transaction(conn, c["id"], "repayment", applied_paise)
            tx_id = tx["id"]
            created_at = tx["created_at"]
        else:
            tx_id = 0
            created_at = ""
        balance_paise = customer_balance_paise(conn, c["id"])
        balance = paise_to_rupees(balance_paise)
        result = {"transaction_id": tx_id, "customer_id": c["id"],
                  "balance": balance, "amount": paise_to_rupees(amount_paise)}
        answer = AnswerInfo(key="commit.repayment.done",
                            params={"name": spoken, "amount": paise_to_rupees(amount_paise), "balance": balance})
        activity = ActivityItem(id=tx_id, kind="repayment",
                                params={"customer": spoken, "customer_id": c["id"]},
                                amount=paise_to_rupees(amount_paise),
                                created_at=created_at)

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

    elif intent == "stock_in":
        item_data = params.get("item", {})
        qty = params.get("quantity")
        unit = params.get("unit", "unit")
        if not item_data or not item_data.get("name"):
            raise bad_request("missing_item", "Item is required")
        if not qty or float(qty) <= 0:
            raise bad_request("invalid_quantity", "Quantity must be > 0")

        items = params.get("items") or []
        if len(items) >= 2 or (items and params.get("cost") is not None):
            # Multi-item purchase: "bought products worth 300, includes 2 milk
            # packets and one oil". Add every line, record one total expense.
            total_paise = (
                rupees_to_paise(float(params["cost"]))
                if params.get("cost") is not None and float(params["cost"]) > 0
                else None
            )
            last = None
            for line in items:
                name = line.get("item") or line.get("name")
                lqty = line.get("quantity")
                lunit = line.get("unit", "unit")
                if not name or not lqty:
                    continue
                it = get_or_create_item(conn, name, lunit)
                dp = get_default_price(name)
                cp = rupees_to_paise(dp * float(lqty)) if (dp and total_paise is None) else None
                upd, w = add_stock(conn, it["id"], float(lqty), lunit, cost_paise=cp)
                if w:
                    warning = w
                last = (it, upd, line)
            if last is None:
                raise bad_request("missing_item", "Item is required")
            result = {"items": items}
            if total_paise is not None:
                exp = add_expense(conn, "Stock purchase", total_paise, kind="stock")
                result["expense_id"] = exp["id"]
                result["cost"] = paise_to_rupees(total_paise)
            answer = AnswerInfo(key="commit.stock_in.done",
                                params={"item": last[0]["name"],
                                        "quantity": float(last[2]["quantity"]),
                                        "unit": last[2].get("unit", "unit"),
                                        "stock": last[1]["quantity"]})
            activity = ActivityItem(id=last[0]["id"], kind="stock_in",
                                    params={"item": last[0]["name"],
                                            "quantity": float(last[2]["quantity"])},
                                    created_at=last[1].get("created_at", ""))
            return {"result": result, "answer": answer, "activity": activity, "warning": warning}

        cost_rupees = params.get("cost")
        if cost_rupees is None and params.get("unit_cost") is not None:
            cost_rupees = float(params["unit_cost"]) * float(qty)
        if cost_rupees is None:
            # No price given -> look up a per-unit default so the inventory
            # price column stays populated.
            default_price = get_default_price(item_data["name"])
            if default_price is not None:
                cost_rupees = default_price * float(qty)
        cost_paise = (
            rupees_to_paise(float(cost_rupees))
            if cost_rupees is not None and float(cost_rupees) > 0
            else None
        )

        item = get_or_create_item(conn, item_data["name"], unit)
        updated, warning = add_stock(conn, item["id"], float(qty), unit, cost_paise=cost_paise)
        movement_id = updated.get("_movement_id")
        result = {"item_id": item["id"], "item": item["name"],
                  "quantity": updated["quantity"], "unit": updated["unit"]}
        if cost_paise is not None:
            label = f"Stock: {item['name']} {float(qty):g} {unit}"
            exp = add_expense(conn, label, cost_paise, kind="stock",
                              stock_movement_id=movement_id)
            result["expense_id"] = exp["id"]
            result["cost"] = paise_to_rupees(cost_paise)
        answer = AnswerInfo(key="commit.stock_in.done",
                            params={"item": item["name"], "quantity": float(qty),
                                    "unit": unit, "stock": updated["quantity"]})
        activity = ActivityItem(id=item["id"], kind="stock_in",
                                params={"item": item["name"], "quantity": float(qty)},
                                created_at=updated.get("created_at", ""))

    elif intent == "stock_out":
        item_data = params.get("item", {})
        qty = params.get("quantity")
        unit = params.get("unit", "unit")
        if not item_data or not item_data.get("name"):
            raise bad_request("missing_item", "Item is required")
        if not qty or float(qty) <= 0:
            raise bad_request("invalid_quantity", "Quantity must be > 0")

        items = params.get("items") or []
        if len(items) >= 2:
            # Multi-item removal: "Kiran bought 2 milk and 1 maida".
            last = None
            for line in items:
                name = line.get("item") or line.get("name")
                lqty = line.get("quantity")
                lunit = line.get("unit", "unit")
                if not name or not lqty:
                    continue
                it = get_or_create_item(conn, name, lunit)
                upd, w = remove_stock(conn, it["id"], float(lqty), lunit)
                if w:
                    warning = w
                last = (it, upd, line)
            if last is None:
                raise bad_request("missing_item", "Item is required")
            result = {"items": items}
            answer = AnswerInfo(key="commit.stock_out.done",
                                params={"item": last[0]["name"],
                                        "quantity": float(last[2]["quantity"]),
                                        "unit": last[2].get("unit", "unit"),
                                        "stock": last[1]["quantity"]})
            activity = ActivityItem(id=last[0]["id"], kind="stock_out",
                                    params={"item": last[0]["name"],
                                            "quantity": float(last[2]["quantity"])},
                                    created_at=last[1].get("created_at", ""))
            return {"result": result, "answer": answer, "activity": activity, "warning": warning}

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

    return {"result": result, "answer": answer, "activity": activity, "warning": warning}


@router.post("/commit", response_model=CommitResponse)
def commit(req: CommitRequest) -> CommitResponse:
    req_id = str(req.request_id)

    with db_session() as conn:
        cached = conn.execute(
            "SELECT response_json FROM idempotency WHERE request_id = ?", (req_id,)
        ).fetchone()
    if cached:
        stored = json.loads(cached[0])
        stored["duplicate"] = True
        return CommitResponse(**stored)

    # Normalise into a list of actions.
    if req.actions:
        actions = [(a.get("intent", ""), a.get("params", {})) for a in req.actions]
        if len(actions) > MAX_BATCH:
            raise bad_request("too_many_actions", f"Max {MAX_BATCH} actions per batch")
    else:
        if not req.intent:
            raise bad_request("missing_intent", "intent or actions is required")
        actions = [(req.intent, req.params or {})]

    with db_write() as conn:
        results = []
        answers = []
        activities = []
        warning = None
        for intent, params in actions:
            one = _commit_one(conn, intent, params)
            results.append({"intent": intent, **one["result"]})
            answers.append(one["answer"])
            if one["activity"]:
                activities.append(one["activity"])
            if one["warning"] and warning is None:
                warning = one["warning"]

        if len(actions) == 1:
            answer = answers[0]
            activity = activities[0] if activities else None
            intent_out = actions[0][0]
            result_out = results[0]
        else:
            answer = AnswerInfo(key="commit.batch.done", params={"n": len(actions)})
            activity = None
            intent_out = "batch"
            result_out = {"results": results}

        response = CommitResponse(
            ok=True,
            intent=intent_out,
            duplicate=False,
            warning=warning,
            result=result_out,
            answer=answer,
            activity_item=activity,
        )
        conn.execute(
            "INSERT OR IGNORE INTO idempotency(request_id, response_json, created_at) VALUES (?, ?, datetime('now'))",
            (req_id, response.model_dump_json()),
        )
        return response