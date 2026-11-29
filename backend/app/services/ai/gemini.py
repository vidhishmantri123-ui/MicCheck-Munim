"""Gemini provider (classic generateContent REST, no SDK).

Uses the current generateContent contract:
  POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
  header: x-goog-api-key
  body: systemInstruction, contents, generationConfig{temperature, responseMimeType,
        responseSchema}
Docs: https://ai.google.dev/gemini-api/docs/text-generation and
      https://ai.google.dev/gemini-api/docs/structured-output
"""
from __future__ import annotations

import json

import httpx

from app.config import settings
from app.services.ai.base import AIError, Provider
from app.services.ai.prompt import RESPONSE_SCHEMA, SYSTEM_PROMPT, build_user_content

_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
# Fallback only; GEMINI_MODEL overrides this. Kept configurable on purpose.
DEFAULT_GEMINI_MODEL = "gemini-2.0-flash"


class GeminiProvider(Provider):
    name = "gemini"

    def __init__(self, api_key: str, model: str | None = None) -> None:
        self._api_key = api_key
        self._model = (model or settings.gemini_model or DEFAULT_GEMINI_MODEL).strip()

    def extract(self, text: str, lang: str | None) -> dict:
        if not self._api_key:
            raise AIError("no_key")
        url = _ENDPOINT.format(model=self._model)
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [
                {"role": "user", "parts": [{"text": build_user_content(text, lang)}]}
            ],
            "generationConfig": {
                "temperature": 0,
                "responseMimeType": "application/json",
                "responseSchema": RESPONSE_SCHEMA,
            },
        }
        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }
        try:
            resp = httpx.post(
                url,
                json=payload,
                headers=headers,
                timeout=settings.ai_timeout_seconds,
            )
        except httpx.TimeoutException as exc:
            raise AIError("timeout") from exc
        except httpx.HTTPError as exc:
            raise AIError("error") from exc

        if resp.status_code == 429:
            raise AIError("rate_limited")
        if resp.status_code != 200:
            # Never include the key or raw body in the error.
            raise AIError(f"http_{resp.status_code}")

        try:
            data = resp.json()
            parts = data["candidates"][0]["content"]["parts"]
            raw = "".join(p.get("text", "") for p in parts)
            parsed = json.loads(raw)
        except (KeyError, IndexError, ValueError, TypeError) as exc:
            raise AIError("invalid") from exc

        if not isinstance(parsed, dict):
            raise AIError("invalid")
        return parsed