"""
Regression tests for the reported real-world failures:
  - goods taken on credit ("Ramesh got 2 biscuits") must lower stock intent
  - repayment must not create an advance / bogus customer
  - Marathi/Hindi summary phrasings
  - query phrasings must not leak filler into the customer name
"""
from __future__ import annotations

from app.services.parser import parse

CUSTOMERS = [
    {"id": 1, "name": "Ramesh", "normalized_name": "ramesh"},
    {"id": 2, "name": "Anil Kaka", "normalized_name": "anil kaka"},
]
ITEMS = [
    {"id": 1, "name": "Biscuit", "normalized_name": "biscuit", "unit": "pcs"},
    {"id": 2, "name": "Maida", "normalized_name": "maida", "unit": "kg"},
    {"id": 3, "name": "Dhaniya", "normalized_name": "dhaniya", "unit": "g"},
]


def test_got_items_is_udhaar_with_quantity():
    r = parse(text="Ramesh got 2 biscuits", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "udhaar"
    assert r.params.customer.name == "Ramesh"
    assert r.params.quantity == 2
    assert r.params.items and r.params.items[0]["item"] == "Biscuit"
    # No rupee amount: the number was a quantity, not money.
    assert r.params.amount is None


def test_got_items_hinglish():
    r = parse(text="Ramesh ne 2 biscuit gote", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "udhaar"
    assert r.params.quantity == 2


def test_person_item_qty_fallback():
    r = parse(text="Ramesh ko 2 biscuit", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "udhaar"


def test_repayment_no_bogus_customer():
    r = parse(text="Ramesh paid maida", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "repayment"
    assert r.params.customer.name == "Ramesh"
    assert r.params.amount is None
    assert "amount" in r.missing


def test_repayment_with_items_no_fake_customer():
    r = parse(text="paid 200 maida and dhaniya", db_customers=CUSTOMERS, db_items=ITEMS)
    # No person named -> must ask, never invent "maida" as a customer.
    assert r.intent == "repayment"
    assert r.params.customer is None
    assert "customer" in r.missing


def test_query_balance_strips_filler():
    r = parse(text="How much does Anil Kaka owe me?", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "query_balance"
    assert r.params.customer.name == "Anil Kaka"


def test_marathi_summary():
    for text in ("आजचा ही show", "आजचा हिशोब दाखवा"):
        r = parse(text=text, db_customers=CUSTOMERS, db_items=ITEMS)
        assert r.intent == "query_summary", text