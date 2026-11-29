# Deploy Munim to Vercel

The frontend is a Vite + React (TypeScript) SPA in `frontend/`. It builds with
`tsc -b && vite build` and outputs `dist/`.

## 1. Import the repo

- Push the repo to GitHub/GitLab/Bitbucket (make sure `frontend/src/data/DataProvider.tsx`
  is committed — it is now tracked; it was previously excluded by an over-broad
  `.gitignore` rule).
- In Vercel: **Add New → Project → Import** the repo.

## 2. Project settings

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` (from `frontend/vercel.json`) |
| Output Directory | `dist` |
| Install Command | `npm install` |

`frontend/vercel.json` already sets the build command, output directory, and an
SPA rewrite so client-side routes (`/ledger`, `/stock`, `/today`) work on refresh.

## 3. Backend / API connectivity

The frontend calls the API at the same-origin path `/api` by default. On Vercel
there is no backend, so choose one:

- **Point at a separately hosted backend** (recommended): set an environment
  variable in Vercel (Settings → Environment Variables):
  ```
  VITE_API_BASE = https://<your-backend-host>
  ```
  Rebuild/redeploy. The app will call `https://<your-backend-host>/parse`, etc.
  The backend must allow this origin via its `CORS_ORIGINS` env var.

- **Same-origin proxy**: add a `rewrites` entry in `frontend/vercel.json` that
  proxies `/api/(.*)` to your backend host, then leave `VITE_API_BASE` unset.

Without a reachable backend the UI still builds and loads; data actions will show
the existing offline/error states.

## 4. Environment variables summary

| Var | Used by | Purpose |
| --- | --- | --- |
| `VITE_API_BASE` | frontend (build time) | Backend base URL; defaults to `/api`. |
| `CORS_ORIGINS` | backend | Allowed frontend origin(s). |
| `DB_PATH` | backend | SQLite file path (needs a persistent disk). |

No secrets or API keys are required by the frontend.

## 5. Verify

- Build locally: `cd frontend; npm run build` → succeeds, `dist/` produced.
- After deploy, open the Vercel URL and hard-refresh a deep link (e.g. `/stock`)
  to confirm the SPA rewrite works.