"""Pydantic schemas for all API requests and responses."""
from __future__ import annotations

from typing import Any, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


# ---------------------------------------------------------------------------
# Money helpers
# ---------------------------------------------------------------------------

def paise_to_rupees(paise: int) -> float | int:
    """Convert integer paise to rupees. Returns int when whole, else 2dp float."""
    rupees = paise / 100
    return int(rupees) if rupees == int(rupees) else round(rupees, 2)


def rupees_to_paise(rupees: float) -> int:
    """Convert rupees (possibly fractional) to integer paise."""
    return round(rupees * 100)


# ---------------------------------------------------------------------------
# Parse endpoint
# ---------------------------------------------------------------------------

class CustomerParam(BaseModel):
    id: Optional[int] = None
    name: str
    spoken_name: str
    is_new: bool = False


class ItemParam(BaseModel):
    id: Optional[int] = None
    name: str
    is_new: bool = False
    names: Optional[dict[str, str]] = None


class ParseParams(BaseModel):
    customer: Optional[CustomerParam] = None
    amount: Optional[float] = None          # rupees
    label: Optional[str] = None
    item: Optional[ItemParam] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    cost: Optional[float] = None            # total purchase cost (rupees)
    unit_cost: Optional[float] = None       # per-unit price (rupees)
    items: Optional[list[dict[str, Any]]] = None  # goods on credit


class ConfirmInfo(BaseModel):
    key: str
    params: dict[str, Any] = {}


class Candidate(BaseModel):
    id: int
    name: str
    balance: float                           # rupees


class ParseRequest(BaseModel):
    text: str = Field(..., max_length=300)
    lang: Optional[Literal["en", "hi", "mr"]] = None
    expect: Optional[Literal["amount", "customer", "item", "quantity"]] = None
    context: Optional[dict[str, Any]] = None


class AiInfo(BaseModel):
    used: bool = False
    reason: Optional[str] = None


class ParseResponse(BaseModel):
    intent: str
    confidence: float = Field(ge=0, le=1)
    normalized_text: str
    params: ParseParams
    missing: list[str] = []
    candidates: list[Candidate] = []
    needs_confirmation: bool
    confirm: Optional[ConfirmInfo] = None
    actions: list["ParseResponse"] = []
    source: str = "rules"
    ai: AiInfo = Field(default_factory=AiInfo)
    unclear: list[str] = []


# ---------------------------------------------------------------------------
# Commit endpoint
# ---------------------------------------------------------------------------

class CommitRequest(BaseModel):
    request_id: UUID
    intent: Optional[str] = None
    params: Optional[dict[str, Any]] = None
    actions: Optional[list[dict[str, Any]]] = None

    @field_validator("params")
    @classmethod
    def _check_params(cls, v: dict) -> dict:
        if v is None:
            return v
        # Amount validation
        if "amount" in v and v["amount"] is not None:
            amt = float(v["amount"])
            if amt <= 0 or amt > 10_000_000:
                raise ValueError("amount must be > 0 and <= 10,000,000")
        # Quantity validation
        if "quantity" in v and v["quantity"] is not None:
            if float(v["quantity"]) <= 0:
                raise ValueError("quantity must be > 0")
        return v


class ActivityItem(BaseModel):
    id: Optional[int] = None
    kind: str
    params: dict[str, Any] = {}
    amount: Optional[float] = None
    created_at: str


class AnswerInfo(BaseModel):
    key: str
    params: dict[str, Any] = {}


class CommitResponse(BaseModel):
    ok: bool
    intent: str
    duplicate: bool = False
    warning: Optional[str] = None
    result: dict[str, Any] = {}
    answer: AnswerInfo
    activity_item: Optional[ActivityItem] = None


# ---------------------------------------------------------------------------
# Query endpoint
# ---------------------------------------------------------------------------

class QueryRequest(BaseModel):
    intent: str
    params: Optional[dict[str, Any]] = {}


class QueryResponse(BaseModel):
    answer: AnswerInfo
    data: Optional[dict[str, Any]] = None


# ---------------------------------------------------------------------------
# Data / list endpoints
# ---------------------------------------------------------------------------

class CustomerRow(BaseModel):
    id: int
    name: str
    balance: float                           # rupees
    last_activity_at: Optional[str] = None


class CustomersResponse(BaseModel):
    customers: list[CustomerRow]
    total_outstanding: float
    counts: Optional[dict[str, int]] = None


class ItemRow(BaseModel):
    id: int
    name: str
    names: Optional[dict[str, str]] = None
    quantity: float
    unit: str
    low_threshold: float
    is_low: bool
    price: Optional[float] = None          # last known per-unit cost (rupees)


class StockResponse(BaseModel):
    items: list[ItemRow]


class SummaryResponse(BaseModel):
    date: str
    credit_given: float
    collected: float
    expenses: float
    net: float
    transactions_count: int
    total_outstanding: float


class ActivityItemRaw(BaseModel):
    id: int
    kind: str
    params: dict[str, Any] = {}
    amount: Optional[float] = None
    created_at: str


class ActivityResponse(BaseModel):
    items: list[ActivityItemRaw]


ParseResponse.model_rebuild()
