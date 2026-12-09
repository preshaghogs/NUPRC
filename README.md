# NUPRC Minute

A self-contained, offline-first Progressive Web App for private meeting transcription and minutes. There is no application backend, account, API key, or audio upload. The UI, extraction rules, audio resampling, DOCX creation, and Whisper inference run in the browser on the user's device.

> **Online and offline:** Transcription runs on-device in both modes. On first use, **Transcribe queue** automatically downloads Whisper Tiny English (or use **Prepare speech model**) while online. Keep the app open until it says **Ready**; the browser then caches the model/runtime for later Airplane Mode sessions. No audio is uploaded. Model weights are not bundled into the repository, to avoid making each app update very large. The model is English-only; transcription quality depends on audio, accents, and device speed. Review all output.

## Run locally

A PWA/service worker needs a secure origin. `file://` does not support service workers; use `localhost` for local PWA/offline testing. This is only a static file server—there is no app server or backend.

1. Install Node.js 20+.
2. From this folder run `npm install --ignore-scripts` and then `npm run dev`.
3. Open the local URL Vite prints (normally `http://localhost:5173`). For a production build, run `npm run build`; the static site is written to `dist/`.
4. To serve the built files without Vite, run `python -m http.server 8000 --directory dist` (Windows: `py -m http.server 8000 --directory dist`) and open `http://localhost:8000`.
5. While online, either press **Prepare speech model** or start **Transcribe queue**. The first run downloads the local Whisper model and shows progress; after it reports **Ready**, transcription works on this device online and offline. Visit the app once so the service worker can cache the application bundle, then test by enabling Airplane Mode and reloading.

Microphone permission is available on HTTPS or `localhost`. The app accepts MP3, M4A, WAV, OGG, and AAC files supported by the browser's local audio decoder. Audio is decoded, mixed to mono, and resampled to 16 kHz in browser memory. Recordings are processed sequentially in chronological order (date in filename when available; otherwise file modified time). The app stores transcripts/minutes in IndexedDB and preferences/actions in localStorage; it does not keep the original audio. Deleting site data removes the local records and cached model.

## Publish free on GitHub Pages

This repository includes `.github/workflows/pages.yml`, which builds and deploys the static app to GitHub Pages when the deployment branch is pushed, and on manual workflow dispatch.

1. Push the branch to the GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions** (once per repository, if not already selected).
3. Open **Actions → Deploy NUPRC Minute to GitHub Pages**. Wait for the workflow to finish.
4. Visit the Pages URL shown by the workflow (typically `https://<owner>.github.io/<repository>/`).
5. While online, prepare the speech model and let the site cache. The app's microphone uses the secure HTTPS origin on Pages.

The workflow publishes only the built static files from `dist/`; model weights are downloaded and cached in each user's browser on first use. GitHub Pages is a static host, not a backend for this app.

## Install on Android

1. Open the HTTPS GitHub Pages URL in Chrome or Edge while online.
2. Wait for the app to load, tap **Prepare speech model** or start transcription, and wait until it reports **Ready**. Allow the page to finish its first offline-cache setup.
3. Open the browser menu (⋮) and choose **Install app** or **Add to Home screen**, then confirm.
4. Open **NUPRC Minute** from the home screen. It launches standalone and works in Airplane Mode after the model and app shell have been cached.

On Windows, use Chrome/Edge's **Install NUPRC Minute** button (or the install icon in the address bar). Allow storage space for the on-device model and recordings currently being processed.

## Included features

- Multi-file chronological queue and live microphone capture; local 16 kHz mono resampling; Whisper Tiny English runs in a dedicated browser worker in sequential 30-second windows with 5-second overlap, showing per-window progress and saving partial transcript output.
- Editable verbatim transcript, live word/character counts, plain-text export, and Word export.
- Deterministic rule-based extraction for discussions, decisions and action cues; editable minutes and an action tracker.
- Offline DOCX generator with a locally drawn 320×320 NUPRC-style emblem, A4 page dimensions, Times New Roman, fixed-width tables, attendance and four-column sign-off.
- IndexedDB history and localStorage action/draft persistence, static PWA shell and runtime model/WASM caching.

## Privacy and limitations

No application endpoint receives audio or meeting text. The model is fetched directly from its public model repository during initial setup and cached in browser storage; no API key is used. After cache warm-up, transcription can run without a network. Browser/device support for audio codecs and microphone recording can vary. The browser decodes each source file before creating the 16 kHz chunks, so exceptionally long or large source files can still require substantial memory; split those recordings into shorter files before importing. Whisper Tiny English does not reliably transcribe other languages. The minutes extractor is deterministic, intentionally conservative, and is not a substitute for human verification or approved records. Exported DOCX includes a generated NUPRC-inspired emblem and is a template—not an official Commission-issued form.
