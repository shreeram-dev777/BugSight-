# BugSight — Living Project Memory

> **Note to Future AI Sessions:** Read `docs/MEMORY.md` and `docs/RULES.md` at the beginning of any task in this repo. Update `docs/MEMORY.md` (status, live revision/commit, architectural decisions, and fixed issues) and `docs/TASKS.md` after every major change, bugfix, security update, or deployment.

---

## 1. Current Live Status

- **Live Production URL:** [https://bugsight-ai.cloud.run/](https://bugsight-ai.cloud.run/) (Cloud Run service URL: `https://bugsight-e2nynhzofq-el.a.run.app`)
- **Cloud Run Deployment:** Service `bugsight`, region `asia-south1`, GCP project `certain-resource-8v85f` (Starter Tier: `--max=1`, `--no-cpu-boost`, source deployed with `--no-build --base-image=nodejs22 --run-upload`).
- **Latest Deployed Revision:** `bugsight-00012-nxj` (serving 100% traffic, `Ready: True`).
- **GitHub Repository:** `shreeram-dev777/BugSight-` (Public, branch `main`; latest code commit before docs: `5af09ce`).
- **Verification Baseline (latest build & test pass):**
  - `npm test`: `16` test files, `72` tests passing (`vitest run`).
  - `npx tsc --noEmit` & `npm run build`: clean pass (`0` errors).
  - `impeccable detect src/`, `impeccable detect http://localhost:4191`, `impeccable measure align http://localhost:4191` (`5af09ce`): `0` anti-patterns and `0` alignment findings (`162` elements checked).

---

## 2. Key Architectural & Security Decisions

1. **Gemini Interactions API (`gemini-helium`) in Place of `gemini-2.5-flash`:**
   - Implemented in `src/services/geminiVision.ts` using `@google/genai` `ai.interactions.create`, `GEMINI_VISION_MODEL = 'gemini-helium'`, `store: false`, `generation_config: { thinking_level: 'low' }`, and `response_format` JSON schema (`BUGSIGHT_RESPONSE_SCHEMA`).
2. **External `/sandbox.html` + `/sandbox-runner.js` Isolation (Replacing `srcDoc`):**
   - Main app routes enforce strict `Content-Security-Policy` without `'unsafe-inline'`. Because `<iframe srcDoc>` inherits the parent's CSP, inline runner scripts and `new Function(code)` were blocked.
   - Solved cleanly by serving dedicated `/sandbox.html` (zero inline scripts) and `/sandbox-runner.js` with `sandbox="allow-scripts"` (no `allow-same-origin` -> opaque `'null'` origin) and a strict route-specific CSP (`script-src 'self' 'unsafe-eval'`, `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), display-capture=()`).
   - **Important Lesson:** Do **not** add `crossorigin="anonymous"` to `<script src="/sandbox-runner.js">` in `public/sandbox.html`; opaque `'null'` origin fetches fail CORS in Chrome. Also `public/sandbox-runner.js` includes `if (window.self === window.top) return;` so direct top-level visits cannot arm the listener or emit `ready`.
3. **Opaque-Origin Promise Rejection Capture (`compileUserFunction`):**
   - Blink/Chromium mutes `window`'s `unhandledrejection` event for scripts evaluated cross-origin from an opaque `'null'` sandbox iframe. `sandbox-runner.js` wraps trailing calls (after stripping trailing semicolons before `lastIndexOf(';')`/`'\n'`) in `return (...)` plus explicit `setTimeout` and `Promise.reject` instrumentation so async errors like `Async JSON Parse Error` are reliably reported.
4. **BYOK Privacy & Build Dead-Code Elimination:**
   - Settings modal stores keys in `sessionStorage` by default (cleared on tab close) and writes to `localStorage` only if `"Remember key on this device"` is explicitly checked.
   - `readEnvGeminiKey()` in `src/services/settings.ts` checks `if (!import.meta.env.DEV) return undefined;` so Vite statically removes `import.meta.env.VITE_GEMINI_API_KEY` from production bundles.
5. **Dual Production Server Support (`server.js` + `nginx.conf`):**
   - Cloud Run `--no-build --base-image=nodejs22` runs `npm start` (`node server.js`), while `Dockerfile` builds a portable `nginxinc/nginx-unprivileged:1.27-alpine` container (`nginx.conf`). Both enforce identical CSP, `X-Frame-Options`, `HSTS`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `GET`/`HEAD` method limits (`405`), and dotfile protections. Remember: in Nginx, location-level `add_header` suppresses server-level headers, so every `location` block must declare the complete header list.
6. **Prompt-Injection, Fix Validation & Command Safety:**
   - Untrusted visual/log framing in `BUGSIGHT_SYSTEM_PROMPT`; bidirectional/zero-width Unicode stripping via `sanitizeDisplayText` & `truncateSandboxMessage`; executable code validation (`validateSandboxFixCode`) blocking comment-only no-ops; 16-rule `analyzeCommandRisk` requiring a two-click confirmation for dangerous terminal suggestions.
7. **Unified UI Craft System & Visual Assets:**
   - Eliminated `sky-*`, `rose-*`, `#10b981` dark-glows, `nested-cards`, and `transition-all` layout animations; standardized strictly on `slate-*` + `emerald-*` + `amber-*`/`red-*`, GPU `scaleX(...)` meters, `tabular-nums slashed-zero`, `hanging-punctuation`, `whitespace-nowrap` single-line buttons, `SettingsModal` form validation, and `1200×630` `public/og-image.png`.
8. **CSP-Safe Google Tag Manager (`GTM-NP5GQ946`):**
   - Loaded `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NP5GQ946"></script>` alongside external `<script src="/gtm-init.js"></script>` (`public/gtm-init.js`) instead of an inline `dataLayer`/`gtag` script so main `script-src` stays strict without `'unsafe-inline'`, while allowing `https://www.googletagmanager.com`, `https://*.google-analytics.com`, and `https://analytics.google.com` / `https://*.analytics.google.com` across `script-src`/`connect-src`/`img-src` on non-sandbox routes only.

---

## 3. Notable Bugs Already Fixed

| Bug | Root Cause & Fix Summary |
| --- | --- |
| **Inconsistent 10s vs 4s Cooldown & Keyless Cooldown** | Aligned `COOLDOWN_MS` to `4000` ms across UI and engine, and skipped starting cooldown when `resolveGeminiApiKey()` is empty so no API request was attempted (`1add28c`). |
| **Missing `System` Filter Tab & Misleading Quiet Dedup Logs** | Added `System` filter tab + live counts per tab (`All`..`System`) and introduced `status: "suppressed"` + explicit `"Suppressed duplicate alert (<id>)"` logs instead of `"No error detected (quiet)"` (`1add28c`, `ef32620`). |
| **Duplicate Sandbox Console Lines in Mobile Preview** | Switching to `"Watch Built-In Sandbox"` previously re-ran/duplicated console output across component mounts; fixed by hoisting a single root `<iframe key={sandbox.activeRunKey}>` into `App.tsx` (`c623b02`, `b397040`). |
| **Single-Line `//`-Commented `fixed_code` False Positive** | Gemini occasionally collapsed fixes onto one `// Comment ...` line, making sandbox execution pass as an empty no-op and falsely show `"Verified Fixed!"`. Fixed via stricter prompt/schema rules + `validateSandboxFixCode` blocking comment-only/single-line `//` snippets (`ef32620`). |
| **Alert Card Timestamp Wrapping & `<pre>` Overflow** | Fixed flex shrink/wrapping (`min-w-0 flex-1` on title, `whitespace-nowrap shrink-0` on `Verified Fixed!` & timestamps) and defaulted code blocks to wrapped (`ef32620`). |
| **Mobile `390px` Fallback Notice Squeeze** | `#mobile-fallback-notice` used `flex-wrap` next to `Back to Desktop Capture`, squeezing text into a narrow column; switched to `flex-col sm:flex-row` (`5af09ce`). |
| **`sitemap.xml` / `robots.txt` / Favicons / `og-image.png` Serving** | Added explicit Nginx static regex location with `try_files $uri =404` and MIME mappings in `server.js` so crawler/social assets never fall through to SPA `index.html` (`810c796`, `5af09ce`). |

---

## 4. Instructions for Future AI Sessions

Whenever making non-trivial edits in `BugSight-`:
1. **Check Constraints First:** Review `docs/RULES.md` and `docs/DESIGN.md` before changing colors, layout, sandbox headers, or API key storage.
2. **Verify All Gates Locally:** Run `npm test`, `npx tsc --noEmit`, `npm run build`, and (when touching UI) `npx impeccable detect src/` / live DOM checks before committing.
3. **Never Leak Secrets:** Verify `.gitignore`, `.gcloudignore`, and `git ls-files` exclude `.env`, and run `rg` checks on `dist/assets/*.js` for `import.meta.env.VITE_GEMINI_API_KEY` and `AIza...`.
4. **Update `docs/MEMORY.md` & `docs/TASKS.md`:** Append newly fixed bugs, newly deployed Cloud Run revision names, updated test counts, or architectural changes before finishing the task.
