"""Intent keywords and scoring weights."""
from __future__ import annotations

# Maps each intent to trigger keywords (Latin transliteration + Devanagari)
INTENT_KEYWORDS: dict[str, list[str]] = {
    "udhaar": [
        "udhaar", "udhar", "उधार",
        "credit", "diya", "dena", "denge", "de diya",
        "baaki", "baki", "उधार दिया",
        "karj", "कर्ज",
        # "Ramesh got 2 biscuits" / "Ramesh ne 2 biscuit gote" -> goods on credit
        "got", "get", "lo", "gote", "ghetla", "gheun", "घेतला", "घेतली",
        "ले गया", "ले liya",
        # "Ramesh bought 2 units of milk" -> goods on credit
        "bought", "buy", "purchased",
    ],
    "repayment": [
        "wapas", "vapas", "واپس", "वापस", "wapasi", "wapsi",
        "aaya", "aai", "aaye", "aagaya",
        "paid", "pay", "payment", "jama", "jamaa", "collect",
        "chukaya", "chukaye", "chuka diya",
        "mila", "milaya", "receive",
        "repay", "returned", "return",
        "diya", "diye", "di",  # context-dependent, low weight
    ],
    "expense": [
        "kharcha", "kharch", "खर्च",
        "spent", "spend", "expense", "kharach", "bill",
        "diya", "dena",  # context-dependent
        "payment", "pay kiya",
    ],
    "stock_in": [
        "aaya", "aai", "aayi", "aaye", "stock aaya", "maal aaya",
        "stock in", "stocked", "in", "added",
        "kilo aaya", "kilo mila",
        "received", "mila", "mil gaya",
        "bhar", "bhara", "replenish",
        "kharida", "kharidi", "kharidya", "purchase", "kharid", "liya", "lene",
        "आला", "आली", "आले", "मिळाला", "खरेदी", "आणला", "आणली", "आणले",
        # "3 units of maida are present", "I have milk of 3"
        "present", "currently", "in stock", "inventory", "add", "have", "has",
    ],
    "stock_out": [
        "becha", "bechi", "bece",
        "sold", "sell", "sale",
        "gaya", "gayi", "gaye",
        "stock out", "out", "nikla", "nikali",
        "diya",
        # "I took 2 milk packets", "took the milk for 300"
        "took", "take", "taken", "consume", "used",
    ],
    "query_balance": [
        "kitna", "kitne", "कितना", "कितने", "किती", "कितना आहे", "कितने आहे",
        "baaki", "baki", "balance", "bakiya", "बाकी", "बाकी आहे",
        "udhaar kitna", "total",
        "how much", "dues", "due", "owe", "owed", "देयक", "येते", "येणे",
    ],
    "query_summary": [
        "aaj", "today", "आज", "आजचा", "आजचे", "आजची",
        "summary", "total aaj", "aaj ka", "aajcha",
        "report", "din ka", "दिवस",
        "दाखवा", "दाखव", "दाखवणे", "हिशोब", "हिसोब", "show",
    ],
    "query_stock": [
        "stock", "kitna hai", "kitna bcha",
        "inventory", "how much", "maal",
        "kam hai", "khatam",
    ],
    "query_outstanding": [
        "outstanding", "total udhaar",
        "sabka", "sab", "all",
        "kitna udhaar hai",
        "total baaki",
    ],
}

# How much each signal contributes to the intent score
INTENT_WEIGHTS: dict[str, dict[str, float]] = {
    "udhaar":           {"keyword": 0.7, "amount": 0.2, "customer": 0.1},
    "repayment":        {"keyword": 0.6, "amount": 0.2, "customer": 0.2},
    "expense":          {"keyword": 0.7, "amount": 0.3},
    "stock_in":         {"keyword": 0.6, "item": 0.2, "quantity": 0.2},
    "stock_out":        {"keyword": 0.6, "item": 0.2, "quantity": 0.2},
    "query_balance":    {"keyword": 0.7, "customer": 0.3},
    "query_summary":    {"keyword": 1.0},
    "query_stock":      {"keyword": 0.8, "item": 0.2},
    "query_outstanding":{"keyword": 1.0},
}

ACTION_INTENTS = {"udhaar", "repayment", "expense", "stock_in", "stock_out"}
QUERY_INTENTS  = {"query_balance", "query_summary", "query_stock", "query_outstanding"}
ALL_INTENTS    = ACTION_INTENTS | QUERY_INTENTS | {"unknown"}

# Tie-break priority when two intents score equally (earlier wins).
INTENT_PRIORITY: list[str] = [
    "udhaar", "repayment", "expense", "stock_in", "stock_out",
    "query_outstanding", "query_summary", "query_balance", "query_stock",
]
