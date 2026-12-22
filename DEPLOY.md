# HireSense AI — Deployment Guide

## Architecture
- **Frontend & API (`/`):** Next.js App Router deployed on **Vercel**.
- **AI Voice Agent Worker (`/worker`):** Separate Node.js TypeScript service deployed on **Railway** or **Render**.
- **Database:** **Supabase Postgres** with Row Level Security (`supabase/migrations/0001_init.sql`).
- **Rate Limiting & Presence:** **Upstash Redis**.
- **Real-time Video & Egress Recording:** **LiveKit Cloud**.
- **Monitoring:** **Sentry** (optional via `SENTRY_DSN`).

## 1. Local Demo Mode (no API keys required)
```bash
cp .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000`. Use the seeded demo accounts on `/auth/login`:
- `admin@hiresense.ai` / `DemoPassword123!`
- `recruiter@hiresense.ai` / `DemoPassword123!`
- `viewer@hiresense.ai` / `DemoPassword123!`

Reset demo state anytime via **Reset Demo** on `/recruiter` or `POST /api/demo/seed`.

## 2. Supabase Postgres Setup
1. Create a Supabase project.
2. Run `supabase/migrations/0001_init.sql` in the SQL Editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

## 3. LiveKit Cloud Setup
1. Create a LiveKit Cloud project.
2. Configure `LIVEKIT_URL`, `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`.
3. (Optional) Configure private S3-compatible bucket vars (`LIVEKIT_EGRESS_S3_*`) for encrypted egress recordings.

## 4. Deploy AI Voice Agent Worker (Railway / Render)
- Root directory: `worker/`
- Uses `worker/Dockerfile`, `worker/railway.json`, or `worker/render.yaml`.
- Set `STT_PROVIDER`, `LLM_PROVIDER`, `TTS_PROVIDER` and corresponding API keys (`DEEPGRAM_API_KEY`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`).
- Verify `GET /health` returns `{ "status": "ok" }`.
- Copy the worker URL into Vercel's `VOICE_AGENT_WORKER_URL`.

## 5. Deploy Frontend + API (Vercel)
1. Import the repo into Vercel (root directory `.`).
2. Copy all env vars from `.env.example`, generating strong random secrets (`SESSION_SECRET`, `MAGIC_LINK_SECRET`, `CSRF_SECRET`, `SIGNED_URL_SECRET`, 64-hex `ENCRYPTION_MASTER_KEY`).
3. Set `HIRESENSE_DEMO_MODE="false"` for production.
4. Probe `GET /api/health` after deploy.

## 6. Verification Tests
```bash
npm run typecheck
npm test
npm run build
```
