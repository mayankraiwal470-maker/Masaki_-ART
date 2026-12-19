# MUSAKI Artist Academy — starter project

This is a deployable Node/Express + Supabase starter matching the requested black-themed academy UI.
It is a **new starter**, not a patch to your existing Render repository. Your existing source code/framework was not provided, so merge it only after checking your current project.

## Included
- Black responsive web interface
- Email/password sign-up and sign-in, password reset
- Google OAuth sign-in (requires provider setup)
- Wallpaper picker: the phone/gallery file picker opens only after Add / Change Wallpaper is clicked
- Wallpaper preview by applying it, persistence on the same browser/device, and remove/default
- Signed-in chat backed by Supabase
- Owner analytics API protected on the server by exact `OWNER_EMAIL`
- Total users seen and active in the last 5 minutes

## Required setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. In Supabase Authentication settings, configure your site URL and redirect URLs (your Render URL and local URL).
4. In Authentication → Providers, enable Google and configure OAuth credentials in Supabase. Do not put Google client secrets in this project.
5. Copy the Supabase Project URL and **anon/public key** into `public/app.js` (`SUPABASE_URL` and `SUPABASE_ANON_KEY`).
6. Set environment variables in Render from `.env.example`:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `OWNER_EMAIL` (your exact verified owner email)
   - `PORT` is normally supplied by Render.
7. Deploy this project as a Node web service. Build command: `npm install`; start command: `npm start`.

## Owner panel
The backend endpoint `/api/owner/analytics` checks the authenticated Supabase user email against `OWNER_EMAIL` on every request. Do not remove `requireOwner` or expose a service-role key in browser code.
The Owner panel is not shown to regular users. To open it while signed in as the owner, open the browser console and run `openMasagiPanel()` for this starter build. A dedicated visible Owner-only settings button can be added after confirming the owner's email and desired UI placement.

## Important limitations / next integration
- This starter is not yet connected to your existing Render app or its current database.
- Chat is a shared academy message room, not private one-to-one messaging.
- Analytics counts accounts that have visited and recorded presence in this app, not every historical website visitor.
- Wallpaper is saved locally in the current browser/device; it does not sync across devices.
- Configure Supabase Google OAuth before expecting Google sign-in to work.
- Add rate limiting, moderation/reporting, email policies, backups, and production monitoring before public launch.
- Never share `.env`, OAuth secrets, Supabase service-role keys, passwords, or private tokens.

## Run locally
```bash
cp .env.example .env
npm install
npm start
```
Then open http://localhost:3000.
