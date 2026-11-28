# Munim: project rules (read at the start of every phase)

## What we're building
"Munim" is a voice-first kirana (small grocery store) manager for India, for a hackathon prototype. Users are shopkeepers in Mumbai/Pune who speak Hindi, Marathi, English or a mix (Hinglish). Core loop: speak -> transcribe -> extract -> spoken confirmation ("Sharma ji ke 200 rupaye udhaar, sahi hai?") -> save -> query by voice.

## Hard rules
- `docker compose up --build` must start everything and show the main screen with NO .env file and NO API keys.
- Keep .env.example in the repo listing every environment variable with placeholder values. Never commit .env, secrets, node_modules or database files.
- No paid, keyed or AI/LLM services. Speech-to-text uses the browser Web Speech API; spoken replies use speechSynthesis. The parser is rules-based.
- Stack: React + TypeScript + Vite + Tailwind CSS (frontend); FastAPI + SQLite (backend); Docker Compose with two services. Pin dependency versions.
- Out of scope: login, multi-user, delivery orders, UPI detection, WhatsApp links, AI/LLM APIs, a per-customer history screen.

## Design system
- Clean modern fintech. White background (#FFFFFF), soft gray surfaces (#F8FAFC), rounded-2xl cards, subtle shadows, slate text (#0F172A, #475569).
- Primary green #16A34A (hover #15803D, tint #DCFCE7). Red #DC2626 = money owed. Amber #D97706 = warnings/low stock.
- Fonts: Inter (Latin) and Noto Sans Devanagari (Hindi/Marathi), bundled via npm @fontsource packages. No external font or CDN requests.
- Money is formatted as ₹ with Indian digit grouping (₹1,25,000) via one shared formatter.
- Touch targets at least 44px, visible focus rings, ARIA labels on icon-only buttons, good color contrast.

## Responsive layout
- Phone (under 768px): single column, bottom tab bar (Home, Ledger, Today, Stock) with a floating center mic button.
- 768px and up: left sidebar navigation; the Home screen has two panes (voice console left, recent activity right).

## Languages
English, Hindi, Marathi via en.json, hi.json, mr.json. A toggle (EN / हिं / मरा) controls UI text, speech recognition language (en-IN, hi-IN, mr-IN) and voice replies. Never hard-code user-facing strings; every string goes through the translation function.

## Working style
- Show a short plan first. Work in small steps. Run and verify things yourself (build, run, test, look at the app in the browser) before saying a phase is done.
- After each phase passes its acceptance checks: git commit with message "Phase N: <summary>" and git push to origin main.
- If you must choose between options, pick the simplest one that satisfies the rules, and note it in your status update. Ask me only if something is destructive or needs a secret.
