# BugSight — Architecture

**Production URL:** [https://bugsight-ai.cloud.run/](https://bugsight-ai.cloud.run/)

BugSight is a client-heavy static SPA served behind strict HTTP security headers. All screen capture, canvas pixel diffing, image compression, API key storage, voice synthesis, and JavaScript sandbox execution run locally inside the user's browser; Gemini calls go directly from the client browser to Google's Generative Language API using the user's BYOK key.

---

## 1. High-Level Data Flow

```mermaid
flowchart LR
    subgraph ClientCapture["1. Browser Capture / Input"]
        S["Screen Capture<br/>(getDisplayMedia @ 1 FPS)"]
        P["Photo Upload / Camera<br/>(compressImageFileTo720pJpeg)"]
        SB["Live Demo Sandbox<br/>(/sandbox.html iframe)"]
    end

    subgraph Gate["2. Local Smart Change Gate"]
        D["Offscreen Canvas<br/>64×36 RGB Diff (noise floor 12)"]
        C{"diff > 4%<br/>AND cooldown >= 4s<br/>AND key present?"}
        J["Compress to ~720p JPEG<br/>(<= 1280×720, q=0.82)"]
    end

    subgraph Vision["3. Gemini Multimodal Analysis"]
        G["@google/genai Interactions API<br/>(gemini-helium + BUGSIGHT_RESPONSE_SCHEMA)"]
        PARSE["Parse + Sanitize Display Text<br/>(strip bidi/zero-width Unicode + validate code)"]
    end

    subgraph Output["4. Deduplicated Alerts & Actions"]
        DEDUP{"New error_id?<br/>(rolling 3-error window)"}
        QUIET["Log quiet / suppressed status<br/>+ Start 4s cooldown"]
        VOICE["Web Speech API<br/>(window.speechSynthesis unless muted)"]
        CARDS["Bug Alerts Card + Activity Log<br/>(max 5 retained preview thumbnails)"]
    end

    subgraph HITL["5. Human-in-the-Loop Actions"]
        COPY["Approve & Copy Code /<br/>Command (2-click guard if risky)"]
        APPLY["Approve & Apply Fix<br/>(validate runnable JS -> re-run /sandbox.html -> Verified Fixed!)"]
    end

    S --> D --> C
    C -->|"No"| QUIET
    C -->|"Yes"| J --> G
    P --> G
    SB -->|"runtime-error (auto-analyze)"| G
    G --> PARSE --> DEDUP
    DEDUP -->|"quiet or suppressed"| QUIET
    DEDUP -->|"bug (new error_id)"| VOICE
    DEDUP -->|"bug (new error_id)"| CARDS
    CARDS --> COPY
    CARDS --> APPLY --> SB
```

### Key Runtime Pipelines
1. **Screen Watch Pipeline (`useScreenWatcher` -> `useAnalysisPipeline`):**
   - `1000 ms` interval samples the live `HTMLVideoElement` onto a `64×36` canvas (`willReadFrequently: true`).
   - `computePixelDiffPercent` computes mean per-channel delta across `2,304` pixels; pixels with delta `> 12` count as changed.
   - If `changePercent > 4`, `!isAnalyzing`, and `now - lastAnalysisAt >= 4000`, `captureCompressedJpegFromSource` encodes a JPEG data URL (`<= 1280×720`, `JPEG_QUALITY = 0.82`) and invokes `analyzeCapturedFrame`.
   - Missing Gemini key shows the `Gemini API Key Required` banner immediately **without** triggering cooldown. Valid API dispatches (success or API error) trigger a consistent `4,000 ms` cooldown (`startCooldownCountdown`).
2. **Isolated Sandbox Handshake (`useDemoSandbox` <-> `public/sandbox-runner.js`):**
   - `App.tsx` mounts a single root `<iframe key={sandbox.activeRunKey} sandbox="allow-scripts" src="/sandbox.html" />` (without `allow-same-origin`, giving opaque `'null'` origin isolation).
   - `sandbox-runner.js` checks `if (window.self === window.top) return;`, then posts `{ source: 'bugsight-sandbox', kind: 'ready' }` to `window.parent`.
   - `useDemoSandbox` verifies `event.origin === 'null'` and `event.source === iframeRef.current?.contentWindow`, then dispatches `{ source: 'bugsight-host', runId, code }` once per run.
   - A `5,000 ms` watchdog timer aborts runaway loops; console entries are capped at `100` items and `2,000` sanitized characters each.

---

## 2. Tech Stack

| Layer | Technology / Version | Purpose |
| --- | --- | --- |
| **UI Framework** | React `19.3.1`, React DOM `19.3.1` | Declarative component UI & state hooks |
| **Language** | TypeScript `7.1.2` (`strict: true`, `ES2022`) | End-to-end static type safety (`src/` + `server.d.ts`) |
| **Build Tool** | Vite `8.4.5`, `@vitejs/plugin-react` `6.4.0` | Fast HMR dev server (`5173`) & production bundling + static `DEV` env folding |
| **Styling** | Tailwind CSS `4.3.5`, `@tailwindcss/vite` `4.3.5` | Utility-first design system with dark slate/emerald/amber/red tokens |
| **Icons & Fonts** | `lucide-react` `1.96.0`, Inter + JetBrains Mono | Consistent stroke icons and `slashed-zero` / `tabular-nums` typography |
| **AI SDK** | `@google/genai` `3.12.0` | Browser-to-Gemini Interactions API (`ai.interactions.create`, `gemini-helium`) |
| **Testing** | Vitest `5.1.2`, `jsdom` `31.3.0` | Unit, hook, security-header, and SEO regression test suite (`16` files / `71` tests) |
| **Design QA** | Impeccable CLI (`4.13.20` installed locally) | Static/rendered anti-pattern detector & mathematical alignment checks |
| **App Servers** | Node `server.js` (HTTP) / Nginx `1.27` unprivileged | Static `dist/` delivery on port `8080`, `/healthz`, SPA fallback, per-route CSP headers |

---

## 3. Repository Structure

```text
BugSight-/
├── public/
│   ├── apple-touch-icon.png         # 180×180 iOS touch icon
│   ├── favicon-48x48.png            # 48×48 PNG favicon
│   ├── favicon-96x96.png            # 96×96 PNG favicon
│   ├── favicon-192x192.png          # 192×192 PNG favicon
│   ├── favicon.ico                  # Multi-resolution (48×48, 32×32) ICO
│   ├── favicon.svg                  # Vector dark-slate + emerald eye logo
│   ├── gtm-init.js                  # CSP-safe window.dataLayer / gtag('js') initializer for GTM-NP5GQ946
│   ├── og-image.png                 # 1200×630 Open Graph / Twitter share card
│   ├── robots.txt                   # Allows all crawlers + points to sitemap.xml
│   ├── sitemap.xml                  # Canonical URL sitemap
│   ├── sandbox.html                 # Zero-inline-script HTML host for JS sandbox
│   └── sandbox-runner.js            # Isolated iframe runtime (top-window guard + console/error capture)
├── src/
│   ├── components/
│   │   ├── ActivityLogPanel.tsx     # 6-tab event stream + frame preview inspection
│   │   ├── BugAlertsFeed.tsx        # HITL alert cards, risky-command confirmation, wrap/scroll toggle
│   │   ├── CodeBlock.tsx            # Lexical token highlighter (no dangerouslySetInnerHTML)
│   │   ├── Header.tsx               # Sticky bar, status pill, Mobile Preview, Voice & Settings controls
│   │   ├── HowItWorksStrip.tsx      # Collapsible 3-step guide, languages, environments, privacy details
│   │   ├── LiveDemoSandbox.tsx      # JS editor with line gutter, 3 buggy presets, and console output
│   │   ├── MobileFallbackPanel.tsx  # Photo upload/camera capture + shared sandbox mode
│   │   ├── ScreenWatcherPanel.tsx   # getDisplayMedia stream preview, scaleX diff/cooldown telemetry
│   │   ├── SettingsModal.tsx        # BYOK key form, validation, sessionStorage/localStorage toggle
│   │   └── ToastContainer.tsx       # Semantic notification toasts
│   ├── data/
│   │   └── sandboxPresets.ts        # Undefined Property, Off-by-One, Async JSON Parse presets
│   ├── engine/
│   │   ├── frameDiff.ts             # 64×36 RGB diff %, 720p scaling, 4% + 4s trigger gating
│   │   └── imageCapture.ts          # Video/File -> ~720p JPEG data URL encoder
│   ├── hooks/
│   │   ├── useAnalysisPipeline.ts   # Orchestrates status, cooldown, Gemini calls, alerts, logs, clipboard
│   │   ├── useDemoSandbox.ts        # Manages single iframe runId handshake, watchdog, output caps
│   │   └── useScreenWatcher.ts      # Manages getDisplayMedia lifecycle, 1 FPS loop, canvas release
│   ├── services/
│   │   ├── geminiVision.ts          # @google/genai client, prompt, JSON schema, sanitization, error map
│   │   ├── settings.ts              # sessionStorage/localStorage/DEV-env resolution + masking
│   │   └── voiceAlert.ts            # Web Speech synthesis wrapper
│   ├── types/
│   │   └── bugsight.ts              # Core TypeScript domain types
│   ├── utils/
│   │   ├── clipboard.ts             # Navigator Clipboard API + textarea execCommand fallback
│   │   ├── commandSafety.ts         # Deterministic high-risk shell pattern detector (16 rules)
│   │   ├── fixValidation.ts         # Strips fences & rejects single-line // or all-comment fixes
│   │   └── syntaxHighlight.ts       # JS/Bash tokenizer
│   ├── App.tsx                      # Root responsive 2-column workbench + root sandbox iframe mount
│   ├── index.css                    # Tailwind v4 theme, focus rings, slashed-zero, hanging-punctuation
│   └── main.tsx                     # React root mount
├── docs/                            # Project documentation (PRD, ARCHITECTURE, RULES, DESIGN, TASKS, MEMORY)
├── server.js & server.d.ts          # Production Node static HTTP server with strict headers & route isolation
├── nginx.conf                       # Non-root Nginx configuration template (port 8080, strict location CSP)
├── Dockerfile                       # Multi-stage build: node:22-alpine -> nginxinc/nginx-unprivileged:1.27-alpine
├── index.html                       # Root document with GTM-NP5GQ946, SEO, OG/Twitter tags, favicons, verification
├── package.json                     # Build (`tsc -b && vite build`), dev, start (`node server.js`), test (`vitest run`)
└── .gcloudignore / .gitignore       # Upload & secret exclusions
```

---

## 4. Cloud Run Deployment Architecture

- **Service Name:** `bugsight` (`asia-south1`, GCP project `certain-resource-8v85f`, Starter Tier constraints `--max=1`, `--no-cpu-boost`)
- **Primary URL:** [https://bugsight-ai.cloud.run/](https://bugsight-ai.cloud.run/) (mapped custom domain over `https://bugsight-e2nynhzofq-el.a.run.app`)
- **Active Serving Model:** Deployed from prebuilt local bundle via Cloud Run `--no-build --base-image=nodejs22 --run-upload`, executing `npm start` (`node server.js` listening on `0.0.0.0:${PORT}` when `K_SERVICE` is set). Portable container builds are also supported via the multi-stage [`Dockerfile`](../Dockerfile) running `nginxinc/nginx-unprivileged:1.27-alpine` with [`nginx.conf`](../nginx.conf).
- **Security Header Segmentation (`server.js` & `nginx.conf`):**
  - **Main App & Assets (`/`, `/gtm-init.js`, `/assets/*`, `/og-image.png`, favicons, `/robots.txt`, `/sitemap.xml`):**
    - `Content-Security-Policy`: `default-src 'self'; script-src 'self' https://www.googletagmanager.com https://*.google-analytics.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com; connect-src 'self' https://generativelanguage.googleapis.com https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com; frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`
    - `X-Frame-Options: DENY`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), display-capture=(self)`
    - `Referrer-Policy: strict-origin-when-cross-origin`
  - **Isolated Sandbox Routes (`/sandbox.html`, `/sandbox-runner.js`):**
    - `Content-Security-Policy`: `default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'; img-src 'none'; media-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`
    - `X-Frame-Options: SAMEORIGIN`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), display-capture=()`
    - `Referrer-Policy: no-referrer`
    - `Cache-Control: no-cache` (with `404` returned cleanly if missing — never falls back to `index.html`)
  - **Shared Defenses:** `GET`/`HEAD` only (`405` otherwise), dotfile & null-byte path rejection (`403`/`404`), `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`.
