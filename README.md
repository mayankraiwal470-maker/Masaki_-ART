# MUSAKI Artist Academy — Updated Project

Mobile-first art-learning website with dark/purple styling, responsive bottom navigation, Supabase authentication, lessons, AI chat, progress, artwork feedback, customization and server-verified Owner tools.

## Included
- Email/password sign-in and account creation with Supabase Auth.
- Google sign-in button (enable Google provider and configure OAuth redirect URLs in Supabase first).
- Password reset email flow.
- Home, Lessons, Chat, Progress, Profile, Settings, Masagi Panel and Analytics screens.
- General Settings: language, notifications and account shortcut.
- Customize: dark/midnight/light themes, accent colors, built-in wallpapers and custom wallpaper upload. Phone photo picker is opened only by **Add / Change Wallpaper**.
- AI lesson generation, art chat and artwork feedback (requires `OPENAI_API_KEY`).
- Owner Settings / Masagi Panel are revealed only after server verification of `OWNER_EMAIL`; every `/api/owner/*` route independently enforces the Owner check.
- User management (first 100 Auth users) and owner chat activity transcript (last 100 messages; optional DB sync).
- PWA manifest, service worker and app icon.

## Render deployment
- Runtime: Node
- Build: `npm install`
- Start: `npm start`
- Publish Directory: leave empty

Set these Environment variables in Render. Never commit real keys:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `OWNER_EMAIL`
- `OPENAI_API_KEY` (AI features)
- `SUPABASE_SERVICE_ROLE_KEY` (user list and persistent Owner chat activity; keep secret)

## Supabase setup
1. Enable Email provider and choose whether email confirmation is required.
2. For Google sign-in, enable Google provider and set the authorized redirect URL to your deployed site URL (and localhost URL for development).
3. To enable saved chat transcripts and Owner chat activity, run `supabase/schema.sql` in the Supabase SQL Editor, then add `SUPABASE_SERVICE_ROLE_KEY` to Render Environment. This key must remain server-side.
4. Set `OWNER_EMAIL` to the exact email used by the Owner's Supabase account.

## Important notes
- Appearance, profile display name, lesson progress and the full chat list are currently stored in the user's browser on that device. AI chat transcripts are additionally saved server-side only when the service-role key and SQL table are configured.
- Owner chat activity shows the last 100 AI chat exchanges saved after the SQL setup; it does not backfill older local-only chats.
- Service metrics reset when the server restarts. They are operational counters, not a lifetime visitor count.
- User management lists up to the first 100 Supabase Auth users and does not expose destructive account actions.
- AI features are unavailable until an OpenAI API key is configured.
- Requires Node.js 18+.

## Run locally
```bash
npm install
npm start
```
Open `http://localhost:3000`.
