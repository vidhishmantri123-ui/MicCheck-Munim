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


def test_got_items_is_stock_out_with_quantity():
    # No money mentioned -> not credit; just reduce stock.
    r = parse(text="Ramesh got 2 biscuits", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "stock_out"
    assert r.params.quantity == 2
    assert r.params.items and r.params.items[0]["item"] == "Biscuit"
    assert r.params.amount is None


def test_got_items_hinglish():
    r = parse(text="Ramesh ne 2 biscuit gote", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "stock_out"
    assert r.params.quantity == 2


def test_person_item_qty_fallback():
    r = parse(text="Ramesh ko 2 biscuit", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "stock_out"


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


def test_bought_with_total_qty_and_unit_cost():
    r = parse(
        text="Ramesh bought 50 worth of 2 units of milk, which is 20 each",
        db_customers=CUSTOMERS,
        db_items=ITEMS,
    )
    assert r.intent == "udhaar"
    assert r.params.customer.name == "Ramesh"
    assert r.params.amount == 50
    assert r.params.quantity == 2
    assert r.params.unit_cost == 20
    assert r.params.items and r.params.items[0]["quantity"] == 2


def test_bought_no_customer_is_stock_out():
    r = parse(text="2 units of maida were bought", db_customers=CUSTOMERS, db_items=ITEMS)
    assert r.intent == "stock_out"
    assert r.params.quantity == 2
    assert r.params.item.name == "Maida"


ITEMS2 = [
    {"id": 1, "name": "Doodh", "normalized_name": "doodh", "unit": "l", "price": 25.0},
    {"id": 2, "name": "Maida", "normalized_name": "maida", "unit": "kg", "price": 40.0},
]


def test_present_is_stock_in():
    r = parse(text="3 units of maida are present currently in the stock",
              db_customers=CUSTOMERS, db_items=ITEMS2)
    assert r.intent == "stock_in"
    assert r.params.quantity == 3
    assert r.params.item.name == "Maida"


def test_have_milk_is_stock_in():
    r = parse(text="I have milk of 3", db_customers=CUSTOMERS, db_items=ITEMS2)
    assert r.intent == "stock_in"
    assert r.params.quantity == 3


def test_took_money_converts_to_quantity():
    r = parse(text="I took the milk for 300", db_customers=CUSTOMERS, db_items=ITEMS2)
    assert r.intent == "stock_out"
    assert r.params.quantity == 12  # 300 / 25 per litre


def test_add_inventory_asks_for_item():
    r = parse(text="I want to add inventory", db_customers=CUSTOMERS, db_items=ITEMS2)
    assert r.intent == "stock_in"
    assert r.params.item is None
    assert "item" in r.missing


def test_first_person_multi_item_purchase():
    r = parse(
        text="I bought products worth 300, which includes two milk packets and one oil",
        db_customers=CUSTOMERS,
        db_items=ITEMS2,
    )
    assert r.intent == "stock_in"
    assert r.params.cost == 300
    assert r.params.items is not None and len(r.params.items) == 2
    names = {line["item"] for line in r.params.items}
    assert names == {"Doodh", "Tel"}


def test_person_bought_no_money_is_stock_out():
    r = parse(text="Kiran bought 2 milk and 1 maida",
              db_customers=CUSTOMERS, db_items=ITEMS2)
    assert r.intent == "stock_out"
    assert r.params.items is not None and len(r.params.items) == 2
    names = {line["item"] for line in r.params.items}
    assert names == {"Doodh", "Maida"}


def test_devanagari_name_matches_latin_customer():
    from app.services.matching import match_customers
    db = [{"id": 1, "name": "Sharma", "normalized_name": "sharma"}]
    best, _, _ = match_customers("शर्मा", db)
    assert best is not None and best["name"] == "Sharma"


def test_devanagari_query_hits_existing_customer():
    db = [{"id": 1, "name": "Sharma", "normalized_name": "sharma"}]
    r = parse(text="शर्मा का कितना बाकी है?", db_customers=db, db_items=[])
    assert r.intent == "query_balance"
    assert r.params.customer.id == 1


def test_cross_script_matching_is_generic():
    from app.services.matching import match_customers
    db = [{"id": 1, "name": "Sunil", "normalized_name": "sunil"},
          {"id": 2, "name": "Priya", "normalized_name": "priya"}]
    best, _, _ = match_customers("सुनील", db)
    assert best and best["name"] == "Sunil"
    best2, _, _ = match_customers("प्रिया", db)
    assert best2 and best2["name"] == "Priya"


def test_new_customer_is_weak_for_ai():
    from app.services.ai_parser import _is_weak
    r = parse(text="Kiran ka kitna baki hai", db_customers=[], db_items=ITEMS)
    assert r.intent == "query_balance"
    assert _is_weak(r, "Kiran ka kitna baki hai") is True


def test_each_cost_is_unit_price():
    r = parse(text="I bought 5 bottles which each cost 10",
              db_customers=[], db_items=[])
    assert r.intent == "stock_in"
    assert r.params.quantity == 5
    assert r.params.unit_cost == 10
    assert r.params.cost == 50