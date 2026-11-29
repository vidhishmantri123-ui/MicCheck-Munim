# Architecture

## High level

- **Frontend**: React + TypeScript + Vite + Tailwind SPA. Voice input (Web Speech
  API) → `POST /api/parse` → confirmation card → `POST /api/commit`.
- **Backend**: FastAPI + SQLite. Rules-based parser (keyless, offline) with an
  optional AI extraction layer.
- **Storage**: SQLite file (`DB_PATH`); Docker volume for persistence.

## Parse pipeline (with optional AI branch)

```
transcript text
   │
   ▼
normalize (NFC, digits, currency, lowercase)  ──►  rules parser
   │                                                  │
   │                                      ParseResponse (intent, params,
   │                                      missing, candidates, confirm)
   │                                                  │
   │                                  is the result weak?  (unknown intent,
   │                                  confidence < 0.7, missing slots,
   │                                  extra clauses, leftover number/item)
   │                                     │ no                │ yes
   │                                     ▼                   ▼
   │                              use rules result     AI configured & enabled?
   │                                                   │ no → rules
   │                                                   ▼ yes
   │                                        Gemini extract (JSON schema)
   │                                                   │
   │                                        validate + ground (evidence substring,
   │                                        numbers derivable, customer phonetic,
   │                                        item lexicon) — drop bad parts → unclear
   │                                                   │
   │                                        better (more recognized / fewer missing)?
   │                                                   │ yes → use AI (source:"ai")
   │                                                   ▼ no → rules (source:"rules")
   ▼
ParseResponse { source, ai{used,reason}, unclear, ... }  →  confirmation card  →  commit
```

- The AI **only extracts**; it never decides what is saved. The user always
  confirms. Any AI failure (no key, timeout, HTTP, rate limit, malformed/schema)
  silently falls back to the rules result.
- Follow-up slot answers (`expect`) always use the rules parser only.
- Privacy: only the transcript text + language hint are sent; no DB names,
  balances or history. Key stays in the backend environment.

## Key modules (backend)

- `services/parser.py` — rules parser (normalize → intent → entities → confirm).
- `services/ai_parser.py` — orchestration: weak-detection, provider selection,
  rate limit, LRU cache, AI→ParseResponse mapping.
- `services/ai/{base,prompt,gemini,validate}.py` — provider interface, prompt +
  schema, Gemini REST client, grounding/validation.
- `routers/parse.py` — runs rules then the optional AI branch.
- `routers/ai.py` — `GET /api/ai/status` (never exposes the key).