# Artist Academy

A bilingual (Hindi/English) art-learning web app with reference-image upload, guided lessons, practice tracking, browser text-to-speech, and optional AI-powered lesson/feedback endpoints.

## Project files

All files are kept directly in the project root. **There is no `public` folder.**

- `index.html` — app interface
- `manifest.webmanifest`, `icon.svg`, `sw.js` — install/PWA support
- `server.js` — Express server and API routes
- `package.json` — Node dependencies and start command
- `.env.example` — example environment variable name only

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Deploy on Render

Create a **Web Service** connected to this GitHub repository:

- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`

Do not set a Publish Directory. The app is served by `server.js`.

## Optional AI features

The app's image-analysis lesson and artwork-feedback endpoints need an `OPENAI_API_KEY` environment variable set in Render's Environment settings. Do not put the real key in `index.html`, GitHub, or any public file.

Without that key, the app still opens and provides its guided lesson/self-review fallback; AI image analysis and AI feedback will not be active.

## Uploading to GitHub from a phone

1. Extract the ZIP file.
2. Open the `artist-academy-project` folder.
3. Upload the files **inside that folder** to the top level of your GitHub repository.
4. Select all files, including `index.html`, `server.js`, `package.json`, `manifest.webmanifest`, `icon.svg`, `sw.js`, `README.md`, `.gitignore`, and `.env.example`.
5. There is no `public` folder to upload.
