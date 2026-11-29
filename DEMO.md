# Munim demo

Run `docker compose up --build`, open http://localhost:3000, then speak or type
the phrases below. Every write is confirmed on screen before it is saved, and the
whole flow works offline after the first load (PWA).

## End-to-end flow

| Step | Say / type | What happens |
| --- | --- | --- |
| 1 | `Sharma ji ko 500 rupaye udhaar` | Parsed as **udhaar**; confirmation card shows name + ₹500; confirm to save. |
| 2 | `Sharma ji ne 200 wapas kiye` | Parsed as **repayment**; balance updates on the customer card. |
| 3 | `10 kilo atta aaya` | Parsed as **stock_in**; asks for cost if missing, then adds stock. |
| 4 | `bijli ka bill 300 rupaye` | Parsed as **expense**; confirmation card shows label + ₹300. |
| 5 | `aaj ka hisaab` | Spoken + on-screen summary of today's udhaar, repayment, sales, expenses. |
| 6 | `Sharma ji ke 200 udhaar aur Patil ne 500 diye` | **Compound**: split into two actions, committed together in one batch. |
| 7 | `Sharma ji ka kitna banta hai` | Query answered from the ledger. |

All phrases work in English, Hindi, and Marathi (romanized or Devanagari).

### AI mode (needs a key)

These messy sentences are handled by the optional AI layer (set `GEMINI_API_KEY`
and `GEMINI_MODEL`; Settings shows **On**). Without a key they fall back to basic
mode:

| Say / type | Why AI helps |
| --- | --- |
| `Sharma ji ne kal jo maida liya tha uske 200 likh lo` | Indirect phrasing the rules parser finds weak. |
| `Patil bhai gave back five hundred and Sharma took 2 kg rice on credit` | Two customers + number words + goods on credit. |

## Demo phrase checks

`node scripts/demo-check.mjs` (frontend) replays the core phrases against a
running backend; see [docs/DEMO_RESULTS.md](docs/DEMO_RESULTS.md) for the latest
15/15 pass table.

## Known limitations

- **No Docker in the dev sandbox**: `docker compose up --build`, clean-clone, and
  upgrade checks were not executed here; the stack was verified by running the
  backend (uvicorn) and frontend (vite) directly.
- **No browser automation**: the Playwright overflow e2e (`frontend/e2e/overflow.mjs`)
  and screenshot/axe checks could not run; layout was verified by build + manual
  reasoning only.
- **Local Python is 3.14**, while pinned backend deps target Docker's 3.12; the
  pins are kept for reproducible containers and a 3.14-compatible venv is used for
  local test runs.
- **Speech synthesis** uses the browser's installed voices; the exact voice and
  availability vary by OS/browser. Latin-script fallback is used when no
  Devanagari voice is present.
- **Parser is rules-based and keyless**: it handles the seeded lexicon and common
  Hinglish phrasings, not arbitrary free-form speech; unknown items/names are
  flagged for confirmation rather than guessed.