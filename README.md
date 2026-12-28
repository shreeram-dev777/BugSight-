# BugSight

**Live Demo:** [https://bugsight-ai.cloud.run/](https://bugsight-ai.cloud.run/)

**BugSight** is a proactive, dark-mode AI coding companion built with React, TypeScript, Tailwind CSS, Vite, and the official `@google/genai` SDK. It watches your shared IDE, terminal, or browser window at **1 FPS**, detects meaningful visual changes locally on canvas, and speaks concise, actionable bug alerts only when real errors appear.

---

## What BugSight Does

- **Proactive Screen Watching (`getDisplayMedia`)**: Share any browser tab, VS Code window, or desktop terminal. BugSight monitors at 1 FPS with a live preview thumbnail, **Change %** meter, and **4-second cooldown** indicator.
- **Quiet-by-Default Gemini Vision**: Uses `@google/genai` (`gemini-helium`) with strict JSON Schema output so BugSight stays silent during normal typing and only raises an alert on genuine code bugs, syntax errors, uncaught exceptions, or failing terminal output.
- **Rolling 3-Error Deduplication**: Passes the last 3 detected `error_id` slugs and titles back in prompt context and deduplicates client-side so unresolved errors do not trigger repeated alerts.
- **Voice Alerts + Mute Toggle**: Speaks the concise `voice_summary` (<20 words) via `window.speechSynthesis` when an alert is new, with an instant header Mute/Unmute toggle.
- **Human-in-the-Loop Action Cards**: Each card in **Bug Alerts** shows the error title, root cause, syntax-highlighted `fixed_code` and `terminal_command` blocks, **Approve & Copy Code** / **Approve & Copy Command** buttons with `"Copied!"` toast confirmation, **Approve & Apply Fix**, and **Dismiss**.
- **Built-In Live Demo Sandbox**: Collapsible in-browser JavaScript sandbox (`<iframe sandbox="allow-scripts">`) with 3 quick-load buggy presets (*Undefined Property Crash*, *Off-by-One Loop Bug*, *Async JSON Parse Error*), red runtime error output, and an automated **Verified Fixed!** re-run loop.
- **Mobile Fallback Mode**: Automatically activates when `navigator.mediaDevices.getDisplayMedia` is unavailable (or via the **Preview Mobile Mode** desktop toggle), providing **Upload / Snap Code Photo** and **Watch Built-In Sandbox**.
- **Split-Screen Ready**: Responsive two-column desktop workbench that prioritizes **Screen-Watching Engine** and **Bug Alerts** at the top in narrow half-screen windows alongside VS Code or a terminal.

---

## 1 FPS Smart Change Detection Architecture

```mermaid
flowchart LR
    A["Live Screen Stream<br/>(getDisplayMedia)"] -->|"1 FPS Timer"| B["Offscreen Canvas<br/>64×36 Downsample"]
    B --> C["RGB Pixel Diff %<br/>(Noise Floor: 12)"]
    C -->|"<= 4% or Cooldown < 4s"| D["Ignore & Stay Quiet"]
    C -->|"> 4% AND >= 4s Elapsed"| E["Compress Frame<br/>(~720p JPEG, q=0.82)"]
    E --> F["@google/genai SDK<br/>(gemini-helium + Strict JSON)"]
    F -->|"has_error: false"| D
    F -->|"has_error: true & new error_id"| G["Speak voice_summary<br/>+ Add Bug Alert Card<br/>+ Update 3-Error Dedup"]
```

1. **Downsampled Diffing**: Every 1,000 ms, the current video frame is drawn onto a `64×36` canvas (`2,304` pixels) and compared against the previous frame (`computePixelDiffPercent`). Subtle codec shimmer (`<= 12` mean RGB channel delta) is filtered out.
2. **Gated Analysis Triggers**: Only when visual change strictly exceeds **4%** and at least **4 seconds** have elapsed since the last analysis (`shouldTriggerAnalysis`) does BugSight compress the full frame proportionally to **~720p JPEG** (`<= 1280×720`) and invoke Gemini.
3. **Structured Output Schema**: Responses are constrained via `response_format` (`application/json`) to:
   - `status` (`"quiet" | "bug" | "suppressed"`), `has_error`, `error_id`, `error_title`, `voice_summary`, `root_cause`, `fixed_code`, `terminal_command`.
4. **Resilient Error Handling**: Missing or invalid API keys (`401`/`403`/`API_KEY_INVALID`) and rate limits (`429`/`RESOURCE_EXHAUSTED`) display recoverable UI banners (without starting a cooldown when no API key is configured, and with a consistent 4s cooldown on API requests) instead of crashing.

---

## Run Locally

### Prerequisites
- **Node.js 22+** (or **Bun**)
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Setup & Commands

```bash
git clone https://github.com/shreeram-dev777/BugSight-.git
cd BugSight-
npm install
```

Configure your Gemini API key using either option:
- **In the UI (recommended)**: Click **Settings** in the header and paste your key (saved locally in browser `localStorage`).
- **Via `.env`**: Copy `.env.example` to `.env` and set `VITE_GEMINI_API_KEY`:

```bash
cp .env.example .env
```

Start the development server, run tests, or build for production:

```bash
# Development server (http://localhost:5173)
npm run dev

# Unit & component test suite (Vitest)
npm test

# Production TypeScript check & Vite bundle
npm run build
```

---

## Deploy to Google Cloud Run

BugSight ships with a multi-stage [Dockerfile](Dockerfile) (`node:22-alpine` build stage → `nginx:1.27-alpine` static server listening on port `8080` with gzip, SPA fallback, and `/healthz`).

### 1. Deploy Directly from Source with `gcloud`

> **Security note**: For public Cloud Run deployments, leave `VITE_GEMINI_API_KEY` unset at build time so visitors supply their own API key in the **Settings** modal (`localStorage`) rather than baking a key into the public client bundle.

```bash
gcloud run deploy bugsight \
  --project="<YOUR_GCP_PROJECT_ID>" \
  --source . \
  --region="us-east1" \
  --port=8080 \
  --allow-unauthenticated \
  --quiet
```

### 2. Local Container Verification (Optional)

```bash
docker build -t bugsight:local .
docker run --rm -p 8080:8080 bugsight:local
# Open http://localhost:8080
```

---

## Documentation

- [Product Requirements Document (`docs/PRD.md`)](docs/PRD.md) — Product scope, features, workflows, and out-of-scope boundaries.
- [Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — End-to-end data flow diagram, tech stack, repository layout, and Cloud Run / CSP setup.
- [Rules & Guardrails (`docs/RULES.md`)](docs/RULES.md) — TypeScript strictness, 17 UI craft rules, BYOK & sandbox security constraints, and verification gates.
- [Design System (`docs/DESIGN.md`)](docs/DESIGN.md) — Color palette tokens, typography (`Inter` + `JetBrains Mono` with slashed zeros), focus/shadow specs, and responsive layout rules.
- [Tasks & Backlog (`docs/TASKS.md`)](docs/TASKS.md) — Completed delivery phases and future engineering backlog.
- [Project Memory (`docs/MEMORY.md`)](docs/MEMORY.md) — Current live status, key architectural/security decisions, resolved bugs, and session update instructions.

