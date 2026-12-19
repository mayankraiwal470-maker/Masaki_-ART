# MUSAKI Artist Academy — Release 2.0

A responsive, mobile-first art learning web app based on the MUSAKI Artist Academy UI showcase supplied with the project.

## Included features

- Supabase email/password sign-in and account creation.
- Home dashboard, lessons, chat, progress, profile and settings navigation.
- AI art chat, personalized lesson generation and artwork feedback (requires `OPENAI_API_KEY`).
- General Settings: language preference, notification permission and account shortcut.
- Customize: dark/midnight/light themes, accent colors, built-in wallpapers and user wallpaper upload. The wallpaper gallery remains hidden until **Add / Change Wallpaper** is pressed.
- Owner Settings, Masagi Panel and Website Analytics are shown only after the server verifies the signed-in user's email against `OWNER_EMAIL`.
- Server-side owner analytics endpoint and optional Supabase Admin user-list endpoint.
- PWA manifest, service worker and installable icon.

## Deploy on Render

Create or update a Render **Web Service** for this repository:

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Do not set a Publish Directory.

Add these environment variables in Render (never commit real secrets):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `OWNER_EMAIL` — the exact email address of the Owner account
- `OPENAI_API_KEY` — enables AI chat, lesson generation and image feedback
- `SUPABASE_SERVICE_ROLE_KEY` — optional; enables the server-side Owner user-list endpoint. Keep this secret server-side only.

The Supabase anon key is public by design; the service-role key and OpenAI key must never be placed in browser code.

## Important behavior and limitations

- Owner authorization is enforced by the Express server on each `/api/owner/*` route; hiding Owner navigation is only a visual convenience.
- The browser stores chat history, profile display name, progress and appearance preferences in local storage on that device. They are not synced between devices.
- Analytics counters are in-memory process metrics and reset whenever the Render service restarts. They are not lifetime user/visitor counts.
- User administration endpoint lists the first 100 Supabase Auth users when the service-role key is configured. It does not expose destructive account actions.
- The UI showcase is included under `docs/design-reference.png` as a design reference, not as a live page.
- Third-party Supabase JS is loaded from jsDelivr; sign-in requires network access to that library and your Supabase project.

## Local run

Requires Node.js 18+.

```bash
npm install
npm start
```

Open `http://localhost:3000`.
