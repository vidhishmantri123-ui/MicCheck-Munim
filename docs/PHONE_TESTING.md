# Testing Munim on a phone

Munim is voice-first, so the real test is on a phone. The browser microphone
only works in a **secure context**: `https://` or `http://localhost`. Opening
`http://<laptop-ip>:3000` (plain HTTP over the LAN) will **not** allow the mic —
the browser silently blocks it. Use one of the options below.

## Option A — HTTPS tunnel with Cloudflare (recommended, free)

Works with Docker Desktop on Windows/macOS. From the repo root, with the
frontend already running on port 3000:

```bash
docker run --rm cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://host.docker.internal:3000
```

- On **Windows/macOS (Docker Desktop)** `host.docker.internal` resolves to your
  host machine automatically.
- On **Linux** add `--add-host=host.docker.internal:host-gateway`:

  ```bash
  docker run --rm --add-host=host.docker.internal:host-gateway \
    cloudflare/cloudflared:latest tunnel --no-autoupdate \
    --url http://host.docker.internal:3000
  ```

The command prints a `https://<random>.trycloudflare.com` URL. Open that URL on
the phone (same Wi-Fi or mobile data — it tunnels through Cloudflare). The mic
will work because it is HTTPS.

> The tunnel URL is temporary and changes each run. Do not share it publicly.

## Option B — real HTTPS on your LAN

If you prefer not to use a tunnel, serve the built `frontend/dist` behind a
reverse proxy with a self-signed (or real) certificate and open that `https://`
URL on the phone. A self-signed cert requires accepting the warning on the
phone first.

## What to test

1. Start the backend + frontend (`docker compose up --build`, or `npm run dev`
   in `frontend/` with the backend on :8000).
2. Seed the demo shop once: `curl -X POST http://localhost:8000/api/seed?replace=true`.
3. Open the HTTPS URL, pick a language (EN / हिं / मरा), tap the mic, and speak:
   - "Sharma ji ke 200 rupaye udhaar" → confirm card → "haan" → saved.
   - "Sharma ji ke udhaar" → asks "How much?" → "do sau" → confirm → yes.
   - "aaj ka hisaab" → answered aloud, no confirmation.
4. Without `?fakeVoice=1` you are using the real `SpeechRecognition`.

## Marathi voice on Android

Marathi speech output needs a Marathi text-to-speech voice installed:

- **Check:** Settings → System → Languages & input → Text-to-speech →
  Preferred engine → **Install voice data** (or the engine's own settings).
  Look for a Marathi (मराठी / mr-IN) voice. Google Text-to-speech ships
  Hindi and Marathi; Samsung/OnePlus may differ.
- **If there is no Marathi voice:** Munim falls back to a Hindi voice for
  Marathi replies and shows a small note: "Marathi voice not available on this
  device, using Hindi." Everything else (UI, recognition language mr-IN) is
  unchanged. Recognition language depends on the browser/Google service, not on
  the installed TTS voice.

## Speech recognition support

- **Chrome / Edge (Android & desktop):** supported (`webkitSpeechRecognition`).
- **Firefox:** not supported — Munim shows a dismissible banner and the text
  input keeps working.
- iOS Safari has partial support; Chrome on iOS is the safer bet.