# Consistency Tracker

Habit tracker + RPG-style progression (XP, levels, ranks, streaks, achievements, leaderboard).
Next.js 15 · TypeScript · Tailwind · Supabase (Postgres + Auth) · Recharts · Lucide.

## 1. Requirements
Node.js 18.18+ and a free Supabase account.
(Windows PowerShell blocks `npm`? Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use `npm.cmd`, or use cmd.)

## 2. Database
Supabase → SQL Editor → run these files **in order**, each once:
1. `supabase/migrations/0001_init.sql`        schema, RLS, XP/streak/leaderboard functions, signup trigger
2. `0002_reference_habits.sql`                default habits like the reference image
3. `0003_activity_stats.sql`                  daily activity for charts/heatmap/reports
4. `0004_rename_gym.sql`                      "Gym" → "Work out"
5. `0005_grants_and_hardening.sql`            table grants, internal functions locked down
6. `0006_achievements.sql`                    achievements

(Already created an account before running the SQL? See "Backfill" below.)

## 3. Environment
```
cp .env.example .env.local
```
Fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase → Project Settings → API; use the anon/publishable key).
**Never** put the `service_role`/secret key in this project.

## 4. Auth configuration (Supabase → Authentication)
- URL Configuration: Site URL `http://localhost:3000`; Redirect URLs `http://localhost:3000/auth/callback`.
- Providers → Email: for local testing you may disable "Confirm email".
- Google (optional): Providers → Google → add Client ID/Secret from Google Cloud Console (OAuth client type "Web";
  authorized redirect URI = the callback URL Supabase shows you). The button works only after this.

## 5. Run locally
```
npm install
npm run dev      # http://localhost:3000
npm run build    # production build check
```

## 6. Deploy to Vercel
1. Push the project to GitHub (`.env.local` is git-ignored).
2. Vercel → Add New Project → import the repo (framework: Next.js, defaults are fine).
3. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app`.
4. Deploy.
5. Supabase → Authentication → URL Configuration: set Site URL to your Vercel URL and add
   `https://your-app.vercel.app/auth/callback` to Redirect URLs (keep the localhost ones for development).
6. If you use Google login, nothing else changes: its redirect URI is the Supabase one.

## How XP stays honest
- Clients can only READ completions, XP and stats (RLS). All writes go through `toggle_habit_completion()`, which runs on the server.
- Every XP award has a unique key per user, so repeated check/uncheck can't farm XP; unchecking removes that XP and any bonus it caused.
- Achievements are unlocked by `sync_achievements()` from server-side stats.
- Leaderboard exposes only name, avatar, XP, level and rank.

## Backfill (account created before the SQL ran)
Run the "insert into profiles / user_statistics / habits … where not exists" snippet from the chat, or delete the user in
Authentication → Users and sign up again.

## Structure
```
src/app/(auth)/*        login, register, forgot/reset password
src/app/(app)/*         dashboard, habits, statistics, leaderboard, profile
src/app/auth/callback   OAuth + email-link exchange
src/components/*        tracker, stats, profile, nav, dialogs
src/lib/*               supabase clients, calendar, gamification, quotes, achievements
src/middleware.ts       route protection
supabase/migrations/*   SQL
```
