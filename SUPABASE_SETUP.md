# Supabase Authentication Setup — Seorina AI

This guide covers configuring Supabase Auth, Google OAuth, database migrations, and environment variables for **Seorina AI**.

## 1. Create a Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In **Project Settings → API**, copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **Publishable / anon public key** (`VITE_SUPABASE_ANON_KEY`)

> **Security Rule:** Never put your `service_role` or secret key in `.env` or frontend code. Only use the public `anon` key.

## 2. Configure Environment Variables
1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in your credentials in `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```
3. Restart `npm run dev` so Vite loads the new variables.

## 3. Run the Database Migrations (In Order)
Run all three SQL migration files **in exact numerical order**:

1. `supabase/migrations/001_create_profiles.sql` — `profiles` table, RLS, `updated_at` trigger, auto-create profile on signup.
2. `supabase/migrations/002_create_core_tables.sql` — `conversations`, `messages`, `memories`, `user_preferences`, `mood_history`, `diary_entries`, `call_history`, foreign keys, CHECK constraints, indexes, triggers, and strict RLS policies.
3. `supabase/migrations/003_security_audit_and_defaults.sql` — auto-seeds `user_preferences` on signup (and backfills existing users) + auto-bumps `conversations.updated_at` whenever a message is inserted.

### Option A: Supabase Dashboard (SQL Editor)
1. Open **SQL Editor → New Query** in your Supabase Dashboard.
2. Paste and click **Run** for `001_create_profiles.sql`.
3. Repeat for `002_create_core_tables.sql`.
4. Repeat for `003_security_audit_and_defaults.sql`.

### Option B: Supabase CLI
```powershell
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_ID
supabase db push
```

### Schema Overview
| Table | Primary Key | Foreign Keys | RLS Scope |
| :--- | :--- | :--- | :--- |
| `profiles` | `id` | `auth.users(id)` | `auth.uid() = id` |
| `conversations` | `id` | `auth.users(id)` | `auth.uid() = user_id` |
| `messages` | `id` | `conversations(id)`, `auth.users(id)` | `auth.uid() = user_id` + owns parent conversation |
| `memories` | `id` | `auth.users(id)` | `auth.uid() = user_id` |
| `user_preferences` | `user_id` | `auth.users(id)` | `auth.uid() = user_id` |
| `mood_history` | `id` | `auth.users(id)` | `auth.uid() = user_id` |
| `diary_entries` | `id` | `auth.users(id)` | `auth.uid() = user_id` |
| `call_history` | `id` | `auth.users(id)` | `auth.uid() = user_id` |

### Quick RLS Verification Query
Run in SQL Editor to confirm every table has RLS enabled:
```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'profiles', 'conversations', 'messages', 'memories',
    'user_preferences', 'mood_history', 'diary_entries', 'call_history'
  )
order by tablename;
```
Every row should return `rowsecurity = true`.

## 4. Configure Auth URLs
In **Authentication → URL Configuration**:
- **Site URL**: `http://localhost:5173` (update to your production domain when deployed)
- **Additional Redirect URLs**:
  - `http://localhost:5173/dashboard`
  - `http://localhost:5173/reset-password`

## 5. Enable Google OAuth (Optional but Recommended)
1. Go to **Google Cloud Console → APIs & Services → Credentials**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add the **Authorized redirect URI** shown in Supabase under **Authentication → Providers → Google**:
   `https://YOUR_PROJECT_ID.supabase.co/auth/v1/callback`
4. Copy the Google **Client ID** and **Client Secret** into **Supabase → Authentication → Providers → Google**, toggle it **On**, and save.

## 6. Testing Checklist
After adding your `.env` values and running the SQL migration:
1. **Protected Routes**: Visit `/dashboard`, `/chat`, or `/settings` while signed out → redirects cleanly to `/login`.
2. **Registration**: Create an account on `/signup` → check Supabase **Authentication → Users** and **Table Editor → profiles**.
3. **Email Login**: Log in on `/login` → navigates to `/dashboard` and persists across page refreshes.
4. **Google OAuth**: Click **Continue with Google** on `/login` or `/signup`.
5. **Forgot & Reset Password**: Request a reset link on `/forgot-password` → open the email link to `/reset-password` and set a new password.
6. **Profile Management**: Update `username` and `avatar_url` on `/settings` → verify the row updates in `public.profiles`.
7. **Logout**: Click the logout button in the sidebar → session clears and protected routes redirect back to `/login`.
