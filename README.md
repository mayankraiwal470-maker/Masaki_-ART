# MUSAKI Artist Academy — v4

## Deploy on Render
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Publish directory: leave blank.

## Required Render Environment
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_ANON_KEY` — public anon/publishable key
- `OWNER_EMAIL` — exact email address of the Owner Supabase account
- `SUPABASE_SERVICE_ROLE_KEY` — server-only secret, required for persistent chats, user management and database analytics
- `OPENAI_API_KEY` — server-only key, required for AI chat, lessons and artwork feedback

## Supabase setup
1. Enable Email authentication. Enable Google provider only after setting up OAuth credentials in Supabase.
2. Add your deployed Render URL to Supabase Auth URL Configuration and Google redirect allow-list if using Google.
3. Run `supabase/schema.sql` in Supabase SQL Editor.
4. Set the environment variables in Render. Never put service-role or OpenAI keys in the HTML or GitHub.

## Included
- Email/password sign-in, account creation, email confirmation support, Google OAuth and password reset.
- Mobile-first Home, Lessons, Chat, Progress, Settings and Profile.
- Settings contains General Settings, Customize and Owner Settings. Owner Settings is displayed only after server verification.
- Customize supports themes, accent colors, built-in wallpapers and custom wallpaper upload. The device gallery is opened only after tapping Add / Change Wallpaper.
- Chat conversations sync to Supabase when the service-role key and SQL table are configured. Without those settings, chats remain local to the device.
- Owner panel provides user list, chat activity and database-backed analytics. Every owner API route verifies the signed-in user and OWNER_EMAIL on the server.
- AI lessons, feedback and chat require OPENAI_API_KEY.

## Local run
`npm install` then `npm start`; open `http://localhost:3000`.
