# HireSense AI (PrepSpeak Repository)

Real-time, fair, privacy-first AI-assisted interview platform built with **Next.js App Router**, **LiveKit WebRTC**, a **Node.js streaming voice-agent worker**, **on-device MediaPipe proctoring (Web Worker)**, **Supabase Postgres + RLS**, and **Upstash Redis**.

## Quick Start (Seeded Demo Mode)
```bash
cp .env.example .env.local
npm install
npm run dev
```

Visit `http://localhost:3000`:
- **Landing page:** GSAP scroll storytelling, trust badges, live AI orb preview.
- **Candidate Live Room:** `/interview/[token]` (signed single-use magic link → plain-language consent → device & liveness check → fullscreen live room with EN/HI live captions & MediaPipe Web Worker).
- **Recruiter Live Command Center:** `/auth/login` → `/recruiter` (SSE live updates, Invite Candidate modal generating signed single-use links, `Ctrl+K` command palette, risk meters, evidence snapshots, skill radar, blind JSON/CSV & printable scorecard export, fairness masked-vs-unmasked delta, EN/HI & accommodation bias drift calibration, stability check, human Shortlist/Reject, compare 2–3, ROI calculator, Ask Your Data, immutable audit log).
- **Candidate Live Room Extras:** Real-time Web Speech API voice dictation (`EN`/`HI`), optional spoken AI questions (browser TTS), and a built-in System Design / coding scratchpad tab.
- **Privacy & Deletion Portal:** `/privacy`

## Tests & Build
```bash
npm run typecheck
npm test
npm run build
```

See [DEPLOY.md](./DEPLOY.md) for Vercel + Railway/Render + Supabase + LiveKit Cloud deployment instructions.

## Core Safeguards
- AI never makes final hiring decisions.
- Evaluator never receives candidate identity information.
- Proctoring flags require human review; no facial emotion analysis; no AI-text-detector evidence; no continuous face-embedding database.
- Low-bandwidth audio-only fallback is flagged for transparency and never penalized.
