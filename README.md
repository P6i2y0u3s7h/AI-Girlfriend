# Seorina AI — *Your AI Companion, Your Little World.*

A premium, dark-glass AI companion web application built with **React + Vite + TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **Supabase** (Auth, Postgres with RLS, Edge Functions), and the **free-tier Groq API** (`openai/gpt-oss-120b`).

---

## Tech Stack
- **Frontend**: React 19, Vite 6, TypeScript (strict mode), Tailwind CSS v4, Framer Motion, Lucide React, React Router DOM
- **Backend / Auth / DB**: Supabase Auth (Email/Password + Google OAuth + Password Reset), PostgreSQL with Row Level Security (RLS), Supabase Edge Functions (Deno)
- **AI Intelligence**: **Groq API** — default model `openai/gpt-oss-120b` (configurable via `GROQ_MODEL`, strictly proxied through Supabase Edge Functions)
- **Voice Pipeline**: Browser Web Audio API (real-time waveform) + Web Speech API (STT/TTS) + Groq API

---

## 1. Local Installation

```powershell
npm install
npm run dev
```

Build & type-check:
```powershell
npx tsc --noEmit
npm run build
```

---

## 2. Environment Variables

Copy `.env.example` to `.env` and fill in your **public** Supabase keys:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

> **Security Rule:** Never expose `GROQ_API_KEY`, `service_role`, or any secret key in `.env` or frontend code.

---

## 3. Supabase Setup

Run all **8 SQL migrations** in order inside **Supabase Dashboard → SQL Editor** (or via `supabase db push`):
1. `001_create_profiles.sql` — `profiles` table, RLS, signup trigger
2. `002_create_core_tables.sql` — `conversations`, `messages`, `memories`, `user_preferences`, `mood_history`, `diary_entries`, `call_history`, indexes, FKs & RLS
3. `003_security_audit_and_defaults.sql` — auto-seeds `user_preferences` & conversation timestamp trigger
4. `004_update_memories_system.sql` — 8 memory categories + `memory_enabled`
5. `005_emotional_intelligence.sql` — 9 emotional mood categories + `mood_tracking_enabled`
6. `006_activity_history.sql` — `activity_history` table + RLS
7. `007_greeting_preferences.sql` — opt-in greeting/notification settings + `birthday_date`
8. `008_avatar_storage.sql` — `avatars` Storage bucket + per-user folder RLS policies

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for Google OAuth setup and RLS verification.

---

## 4. Groq API Setup (Free Tier)

```powershell
supabase login
supabase link --project-ref YOUR_PROJECT_ID

supabase secrets set GROQ_API_KEY="your-groq-api-key"
supabase secrets set GROQ_MODEL="openai/gpt-oss-120b"

supabase functions deploy chat
supabase functions deploy detect-mood
supabase functions deploy delete-account
supabase functions deploy transcribe
```

See [GROQ_SETUP.md](./GROQ_SETUP.md) for rate limits and quota-break behavior (`"Seorina is taking a little break. Please try again later. ❤️"`).

---

## 5. Deployment
1. Connect repository to **Vercel** or **Netlify**.
2. Build command: `npm run build` | Output directory: `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Add your production URL to **Supabase → Authentication → URL Configuration**.
