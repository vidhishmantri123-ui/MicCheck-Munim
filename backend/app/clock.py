"""
Clock helpers – centralised so tests can monkeypatch.

    from unittest.mock import patch
    with patch('app.clock.now_utc', return_value=datetime(...)):
        ...
"""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def now_utc() -> datetime:
    """Return current time as a timezone-aware UTC datetime."""
    return datetime.now(tz=timezone.utc)


def today_ist() -> datetime:
    """Return the current date at midnight IST (timezone-aware)."""
    now = now_utc().astimezone(IST)
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


def now_utc_str() -> str:
    """Return current UTC time as an ISO string (for DB storage)."""
    return now_utc().isoformat()
