# Munim: run your kirana store by voice

Voice-first kirana store manager for shopkeepers in India.

## Run it

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000) in Chrome.

## What works

- Voice-first entry (Web Speech API) with English / Hindi / Marathi, romanized or
  Devanagari; rules-based, keyless parsing with on-screen confirmation.
- Udhaar, repayment, stock-in (with cost), expenses, daily summary, and compound
  sentences committed as one batch.
- Offline PWA; speech-rate and language settings persist.

See [DEMO.md](DEMO.md) for the walkthrough and known limitations.

## Rules mode vs AI mode

Munim works fully **without any key** using the built-in rules parser (offline,
keyless). Optionally, an AI layer (Google Gemini by default) can read *messy*
voice notes that the rules parser finds weak (unknown intent, low confidence, or
missing details). The AI only **extracts** structured data; the user always
confirms before anything is saved, and any AI failure silently falls back to the
rules result.

To enable it, set these in the backend environment (or a local, git-ignored
`.env` — see `.env.example`):

```
GEMINI_API_KEY=your-key-from-aistudio.google.com/apikey
GEMINI_MODEL=the-current-fast-low-cost-model-id
AI_ENABLED=true
```

Settings shows **On** or **Key not set (basic mode)** from `/api/ai/status`.

**Privacy:** when AI is on, the spoken transcript text is sent to Google for
processing. No customer names, balances or history are sent. The key lives only
in the server environment and is never returned or logged.

See [docs/DEPENDENCIES.md](docs/DEPENDENCIES.md) and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for risks and the parse pipeline.

## Get a public (live) link

The quickest way to share a running demo from your own machine:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\live.ps1
```

This builds and starts the Docker stack, waits for it, then opens a public tunnel
(Cloudflare quick tunnel if `cloudflared` is installed, otherwise ngrok). It prints
an `https://…` link you can share; the link stays up while the script and Docker
are running. Install a tunnel tool first if prompted
(`winget install --id Cloudflare.cloudflared`).

For a 24/7 link instead, run the same `docker compose up --build` on any Docker
host with a public IP and expose port 3000.

Work in progress.
