# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Developers actively writing and debugging code in VS Code, JetBrains IDEs, web IDEs, or desktop terminals (`PowerShell`, `Bash`, `zsh`) who want hands-free, proactive bug detection without context-switching.
- **Secondary flows:** Developers and evaluators testing JavaScript error diagnosis and auto-verification directly in the built-in browser sandbox (`src/data/sandboxPresets.ts`), plus mobile users capturing or uploading photos of an external IDE or terminal screen.

## Product Purpose

BugSight acts as a proactive AI pair programmer that watches shared code editors or terminals at 1 FPS, stays silent during normal editing, immediately identifies genuine bugs, exceptions, or failing terminal output, speaks a concise fix summary aloud, and provides 1-click Copy or verified in-browser sandbox fix application.

## Positioning

A zero-install, zero-backend Bring-Your-Own-Key (BYOK) web pair programmer powered by client-side `1 FPS` pixel-diff gating, `getDisplayMedia`, Web Speech synthesis, and Gemini multimodal analysis (`@google/genai`) — delivering real-time error alerts across any editor or terminal without IDE extensions, user accounts, or server telemetry.

## Operating Context

- **Desktop environments:** Chrome or Edge on Windows, macOS, Linux, or ChromeOS alongside VS Code, JetBrains IDEs, desktop terminals, or browser IDEs, including narrow half-screen / split-screen layouts.
- **Mobile environments:** Android and iOS browsers lacking `navigator.mediaDevices.getDisplayMedia` automatically enter Mobile Fallback Mode (`Upload / Snap Code Photo` and `Watch Built-In Sandbox`).
- **Hosting & entrypoints:** Static production bundle served via Node (`server.js` / `npm start`) on Google Cloud Run at https://bugsight-ai.cloud.run/, plus local Vite dev server (`npm run dev` on `http://localhost:5173`).

## Capabilities and Constraints

- **1 FPS smart change detection:** Samples shared streams every 1,000 ms onto a `64×36` offscreen canvas, filters codec noise, and invokes Gemini only when pixel diff exceeds `4%` and a `4s` cooldown has elapsed, compressing frames to ~720p JPEG.
- **Strict client-side BYOK privacy:** The user's free Gemini API key is stored only in browser `localStorage` (with local `.env` `VITE_GEMINI_API_KEY` fallback for development). No backend database or proxy stores API keys, captured screen frames, or user code.
- **Quiet-by-default & rolling deduplication:** Structured JSON schema responses (`status`: `"quiet" | "bug" | "suppressed"`) and a rolling 3-error history suppress repeat notifications for unresolved bugs while logging explicit deduplication entries.
- **Human-in-the-loop fix approval & verification:** Fixes only copy to the clipboard or execute in the isolated `<iframe sandbox="allow-scripts">` when explicitly triggered by the user. Single-line `//`-commented or non-executable sandbox fixes are rejected rather than falsely marked `"Verified Fixed!"`.
- **Resilient error handling & stateless hosting:** Missing/invalid API keys and rate limits render recoverable banners without crashing; deployed as a stateless Cloud Run service (`--max=1` Starter Tier).

## Brand Commitments

- **Product identity:** `BugSight` — `"Proactive AI Coding Companion & Real-Time Bug Debugger"`.
- **Voice & UX copy:** Concise, calm, developer-direct tone; spoken alerts stay under 20 words in a single clear sentence; system banners and activity logs state exact causes and next actions.
- **Canonical assets:** Dark-background + emerald eye-scanner logo mark (`src/components/Header.tsx`, `public/favicon.svg`, `public/favicon-48x48.png`, `public/favicon-96x96.png`, `public/favicon-192x192.png`, `public/apple-touch-icon.png`, `public/favicon.ico`) and SEO/Open Graph/SoftwareApplication metadata in `index.html`.

## Evidence on Hand

- **Live production app:** https://bugsight-ai.cloud.run/ (including `public/robots.txt` and `public/sitemap.xml`).
- **Source repository:** https://github.com/shreeram-dev777/BugSight- (`README.md`, `index.html`, `src/`, `server.js`, `Dockerfile`, `nginx.conf`).
- **Reproducible demo scenarios:** Built-in sandbox presets in `src/data/sandboxPresets.ts` (*Undefined Property Crash*, *Off-by-One Loop Bug*, *Async JSON Parse Error*).
- **Absent evidence (do not invent):** No user testimonials, adoption metrics, benchmarks, or paid/team subscription tiers exist.

## Product Principles

- **Quiet Until Real Bugs Appear:** Stay silent while code is being typed cleanly or output is healthy; interrupt only for genuine diagnostics.
- **Privacy by Architecture:** Keep API keys, screen-diff processing, and sandbox code execution strictly on the client with conservative change-gated triggers (`>4%` diff, `4s` cooldown).
- **Verify Before Trusting:** Require explicit human approval to copy or apply fixes, and validate executability in an isolated sandbox before marking a fix `"Verified Fixed!"`.
- **Zero-Install Accessibility Across Editors:** Work across any desktop IDE or terminal via screen capture without extensions, with seamless photo and sandbox fallbacks on mobile.
