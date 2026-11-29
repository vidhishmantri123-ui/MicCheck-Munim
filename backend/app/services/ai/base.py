"""Provider interface for the AI text-to-data layer.

A provider takes one spoken sentence (plus a language hint) and returns a raw
JSON object (the extraction schema). It NEVER decides what gets saved; the
orchestrator validates and grounds the result before it is used.
"""
from __future__ import annotations

from typing import Protocol, runtime_checkable


@runtime_checkable
class Provider(Protocol):
    name: str

    def extract(self, text: str, lang: str | None) -> dict:
        """Return the raw extraction dict, or raise on failure.

        Implementations must raise a provider-specific exception (or a shared
        ``AIError``) on any failure so the orchestrator can fall back to rules.
        """
        ...


class AIError(Exception):
    """Raised by a provider on any failure (timeout, HTTP, malformed, ...)."""