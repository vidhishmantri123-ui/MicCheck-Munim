# Dependencies & risks

Munim is deliberately small. Runtime deps are pinned in `backend/requirements.txt`
and `frontend/package.json`. This file records what each external dependency does
and its risks/mitigations.

## Backend (Python)

| Dependency | What it does | Risk | Mitigation |
| --- | --- | --- | --- |
| fastapi, uvicorn | HTTP API + server | Outage / version drift | Pinned versions; rules mode works with no network. |
| pydantic | Request/response validation | — | Pinned. |
| httpx | HTTP client (also used by the AI provider) | Network calls can hang/fail | Timeouts; AI failures fall back to rules. |
| rapidfuzz | Fuzzy/phonetic name & item matching | — | Local, offline. |
| tzdata | Timezone data | — | Pinned. |

## Frontend (TypeScript/React)

| Dependency | What it does | Risk | Mitigation |
| --- | --- | --- | --- |
| react, react-dom | UI | — | Pinned. |
| react-router-dom | Client routing | Deep-link 404 on static hosts | SPA rewrite (`vercel.json`, nginx). |
| vite, typescript | Build | — | Pinned; `tsc -b` gates the build. |
| tailwindcss | Styling | — | Pinned. |
| lucide-react | Icons | — | Pinned. |

## AI layer (optional)

| Dependency | What it does | Cost / rate risk | Availability risk | Privacy risk | Key exposure risk | Mitigations |
| --- | --- | --- | --- | --- | --- | --- |
| Google Gemini (generateContent REST via httpx, no SDK) | Extracts structured actions from a messy spoken sentence when the rules parser is weak | Per-call billing on the chosen model; free tier has rate limits | Google API outages / rate limits | The transcript text is sent to Google when enabled | Key lives only in the backend env; never returned or logged | Rules fallback on any failure; grounding + schema validation reject hallucinations; backend-only key; in-memory rate limit + 10-min cache; pluggable `AI_PROVIDER`; app fully works with no key (basic mode) |

### Gemini specifics
- Endpoint: `POST /v1beta/models/{GEMINI_MODEL}:generateContent` with `x-goog-api-key`.
- Structured output via `generationConfig.responseMimeType="application/json"` + `responseSchema`; `temperature=0`.
- Model id is configurable (`GEMINI_MODEL`) — not hard-coded as the only option.
- Docs: https://ai.google.dev/gemini-api/docs/text-generation , https://ai.google.dev/gemini-api/docs/structured-output