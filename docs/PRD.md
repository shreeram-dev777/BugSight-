# BugSight — Product Requirements Document (PRD)

**Live Application:** [https://bugsight-ai.cloud.run/](https://bugsight-ai.cloud.run/)  
**Repository:** [shreeram-dev777/BugSight-](https://github.com/shreeram-dev777/BugSight-)

---

## 1. Product Overview

**BugSight** is a zero-install, dark-mode, Bring-Your-Own-Key (BYOK) proactive AI coding companion built with React, TypeScript, Tailwind CSS, Vite, and the official `@google/genai` SDK. Instead of requiring an IDE extension or asking developers to copy-paste errors into a separate chat tab, BugSight observes a shared editor window, terminal, or built-in JavaScript sandbox, stays quiet during normal coding, speaks a concise fix aloud only when a genuine diagnostic appears, and surfaces 1-click copy and sandbox verification cards.

---

## 2. Problem Statement

Developers actively debugging in VS Code, JetBrains IDEs, web IDEs, or local terminals (`Bash`, `PowerShell`, `zsh`) frequently lose flow due to:

1. **Silent regressions and noisy terminal output** that go unnoticed until manual checks fail later.
2. **Context-switching friction** from copying stack traces, formatting prompts, switching tabs, and pasting solutions back into the editor.
3. **Token waste and visual noise** in naive screen-streaming assistants that analyze every unchanged frame or alert repeatedly on the same unresolved bug.
4. **Trust and privacy concerns** when third-party coding tools store API keys, upload continuous raw video streams, or execute unverified commands automatically.

---

## 3. Product Goals

| Goal | Target Behavior | Implementation Reference |
| --- | --- | --- |
| **Quiet Until Needed** | Never interrupt typing, docs browsing, or clean builds | `BUGSIGHT_SYSTEM_PROMPT` (`status: "quiet"`) |
| **Low-Overhead Observation** | Gate analysis locally using lightweight 1 FPS pixel diffing | `src/engine/frameDiff.ts` (`64×36`, `>4%`, `4s` cooldown) |
| **Instant Voice & Card Diagnosis** | Speak `<20` words aloud and surface copy-ready fixes | `src/services/voiceAlert.ts`, `src/components/BugAlertsFeed.tsx` |
| **Verify Before Trusting** | Never silently run fixes or false-pass broken snippets | `src/utils/fixValidation.ts`, `src/utils/commandSafety.ts` |
| **Strict BYOK Privacy** | Keep API keys, canvas pixels, and frames browser-only | `src/services/settings.ts`, `src/hooks/useScreenWatcher.ts` |
| **Accessible Everywhere** | Work across desktop split-screen and mobile browsers | `src/App.tsx`, `src/components/MobileFallbackPanel.tsx` |

---

## 4. Target Users

- **Primary Users:** Software engineers coding in desktop browsers (Chrome / Edge on Windows, macOS, Linux, ChromeOS) alongside VS Code, JetBrains, web IDEs, or terminal emulators — including narrow half-screen / split-screen layouts.
- **Secondary / Evaluator Flows:** Developers and reviewers testing BugSight immediately via the built-in **Live Demo Sandbox** without sharing a local window, plus mobile users (`Android` / `iOS`) diagnosing code photos or sandbox scripts via **Mobile Fallback Mode**.

---

## 5. Core Features

### 5.1 Live 1 FPS Screen Capture & Smart Change Detection
- Captures a user-selected browser tab, IDE window, or external terminal via `navigator.mediaDevices.getDisplayMedia()` (`src/hooks/useScreenWatcher.ts`).
- Samples frames every `1,000 ms` onto an offscreen `64×36` HTML5 canvas (`2,304` pixels) and compares RGB channel deltas against the previous frame (`computePixelDiffPercent` in `src/engine/frameDiff.ts`, filtering codec noise `<= 12`).
- Triggers analysis **only** when visual change strictly exceeds **4%** and a **4-second cooldown** (`COOLDOWN_MS = 4000`) has elapsed without an active request (`shouldTriggerAnalysis`).
- Compresses triggering frames proportionally to **≤ 1280×720 (~720p JPEG)** at `0.82` quality (`captureCompressedJpegFromSource` in `src/engine/imageCapture.ts`) and displays live preview, Change % meter, sample count, cooldown bar, and payload metadata (`ScreenWatcherPanel.tsx`).
- Releases offscreen canvas buffers immediately on `stopWatching` or unmount.

### 5.2 Multimodal Vision & Structured JSON Output
- Analyzes compressed frames and sandbox diagnostics via `@google/genai` `ai.interactions.create` (`src/services/geminiVision.ts`), configured with `GEMINI_VISION_MODEL = 'gemini-helium'` (migrated from `gemini-2.5-flash` per Google GenAI SDK migration rules), `store: false`, and `generation_config: { thinking_level: 'low' }`.
- Enforces strict JSON schema responses (`BUGSIGHT_RESPONSE_SCHEMA`):
  - `status`: `"quiet" | "bug" | "suppressed"`
  - `has_error`: `boolean`
  - `error_id`: kebab-case slug (e.g. `undefined-user-name`)
  - `error_title`: concise 3–6 word title
  - `voice_summary`: one spoken sentence under 20 words
  - `root_cause`: 1–2 sentence technical explanation
  - `fixed_code`: multi-line corrected code snippet (or `""`)
  - `terminal_command`: safe terminal command fix (or `""`)
- **Rolling 3-Error Deduplication:** Sends the last 3 `error_id` slugs and titles in prompt context (`MAX_RECENT_ERRORS = 3`) and checks client-side via `isNewBugError` / `recentErrors`. Suppressed repeats log explicitly in the Activity Log rather than masquerading as `"No error detected (quiet)"`.

### 5.3 Web Speech API Voice Alerts
- Speaks `voice_summary` immediately when a new bug is detected (`window.speechSynthesis` via `src/services/voiceAlert.ts`).
- Includes a header **Voice On / Voice Muted** toggle (`localStorage` key `bugsight_voice_muted`) and per-card **Speak Summary** replay button.

### 5.4 Human-in-the-Loop Action Cards
- Renders each detected issue in `BugAlertsFeed.tsx` with source badge, error slug, timestamp, optional frame thumbnail (retained only for the 5 most recent alerts, with a **Clear Previews** action), root cause, hanging-punctuation spoken quote, syntax-highlighted `fixed_code` (default wrapped, toggleable between `Wrap` / `Scroll`), and `terminal_command`.
- **1-Click Copy & Safety Checks:**
  - **Approve & Copy Code** copies `fixed_code` with `"Copied!"` toast feedback (`src/utils/clipboard.ts`).
  - **Approve & Copy Command** strips trailing newlines/unsafe Unicode and runs `analyzeCommandRisk` (`src/utils/commandSafety.ts`). Flagged high-risk patterns (`rm -rf`, `sudo`, `curl | sh`, PowerShell `iex`/`-enc`, etc.) show an inline alert banner and require a second explicit click (`"I reviewed this command — Copy anyway"`).
  - **Approve & Apply Fix** validates runnable JS (`validateSandboxFixCode`) and verifies it inside the sandbox.

### 5.5 Live Demo Sandbox
- Built-in collapsible JavaScript editor and console (`src/components/LiveDemoSandbox.tsx`, `src/hooks/useDemoSandbox.ts`) with 3 presets (`src/data/sandboxPresets.ts`):
  1. **Undefined Property Crash**
  2. **Off-by-One Loop Bug**
  3. **Async JSON Parse Error**
- Executes untrusted snippet code inside an isolated `<iframe sandbox="allow-scripts" src="/sandbox.html">` without `allow-same-origin`, enforcing a 5-second watchdog timeout and capping output to 100 items / 2,000 characters per line.
- Clicking **Approve & Apply Fix** rejects single-line `//` comments or non-executable no-ops (`src/utils/fixValidation.ts`), replaces editor code, re-runs inside the sandbox, and marks the alert **Verified Fixed!** only on clean executable completion.

### 5.6 Mobile Fallback Mode
- Automatically activates when `navigator.mediaDevices.getDisplayMedia` is unavailable (`detectDisplayMediaSupport()`) or when toggled on desktop via **Preview Mobile Mode** (`src/components/MobileFallbackPanel.tsx`).
- Provides two full-pipeline workflows:
  1. **Upload / Snap Code Photo**: drag-and-drop image upload or mobile camera capture compressed to ~720p JPEG and sent to Gemini.
  2. **Watch Built-In Sandbox**: binds the shared root sandbox session to the Gemini pipeline without duplicating console lines across tab switches.

### 5.7 BYOK Settings, Activity Log & Discovery
- **Settings Modal (`src/components/SettingsModal.tsx`):** Stores API key in `sessionStorage` by default (cleared on tab close) with explicit `"Remember key on this device"` opt-in for `localStorage`, plus plain-English input validation (`AIza...`), masked resolved key readout, Google Cloud HTTP Referrer guidance, and **Clear Stored Key**. Local `.env` (`VITE_GEMINI_API_KEY`) fallback is statically restricted to `import.meta.env.DEV`.
- **Activity Log (`src/components/ActivityLogPanel.tsx`):** Filterable event stream across 6 tabs (`All`, `Analysis`, `Capture`, `Sandbox`, `Voice`, `System`) with live per-tab entry counts and optional inspected frame previews.
- **Onboarding & SEO (`src/components/HowItWorksStrip.tsx`, `index.html`, `public/`):** Collapsible "How BugSight Works" guide (supported languages, environments, requirements & privacy), full Open Graph/Twitter preview (`1200×630` `og-image.png`), favicons, JSON-LD `SoftwareApplication` metadata, `robots.txt`, and `sitemap.xml`.

---

## 6. Out of Scope

- **Backend persistence or user accounts:** No user logins, databases, team workspaces, or cloud alert storage.
- **Server-side Gemini proxying or shared keys:** Production deployments never ship a bundled API key (`import.meta.env.DEV` fold-out) or proxy user keys/frames through a backend server.
- **Automatic IDE / filesystem mutation:** BugSight never edits files on disk directly; code and command fixes require explicit human approval to copy or run in-browser.
- **Native IDE plugins or desktop binaries:** BugSight operates strictly as a web application over standard browser APIs.
- **Server-side multi-language execution:** Arbitrary languages (Python, Rust, Go, C/C++, etc.) are diagnosed visually via screen capture or photo upload; only client-side JavaScript executes inside the built-in sandbox.
