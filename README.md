# Artist Academy

A mobile-friendly, bilingual (Hindi/English) art-learning web app.

## Features
- Upload and preview a reference image.
- Create step-by-step lessons for watercolor, pencil sketch, pen/line art, and colored pencil.
- Hindi and English interface and lesson content.
- Beginner, some-practice, and intermediate learning levels.
- AI image-guided lesson generation when an OpenAI API key is configured.
- Offline-friendly guided lesson fallback when no API key is configured.
- Artwork feedback form with useful practice suggestions.
- Read lessons aloud using the browser's built-in text-to-speech.
- Save completed lessons and notes in the browser.
- Print or save a lesson as PDF.
- PWA manifest and service worker.

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` and optionally add your own `OPENAI_API_KEY`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Deploy on Render
- Create a **Web Service** from this GitHub repository.
- Runtime: **Node**
- Build command: `npm install`
- Start command: `npm start`
- No publish directory is needed. This is a Node/Express web service.
- Optional: add `OPENAI_API_KEY` under Render → Environment. Never put the key in `public/index.html` or commit a real `.env` file.

## GitHub upload layout
Upload the contents of this folder, preserving this exact structure:

```
artist-academy-project/
  .env.example
  .gitignore
  package.json
  README.md
  server.js
  public/
    index.html
    icon.svg
    manifest.webmanifest
    sw.js
```

The `public` folder is included in this ZIP. Do not create another nested `artist-academy-project` folder inside the GitHub repository.
