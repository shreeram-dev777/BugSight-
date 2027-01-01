# BugSight — Development Rules & Security Guardrails

Every code change, UI refinement, or AI-assisted edit in **BugSight** must adhere to the following engineering, design, security, and verification standards.

---

## 1. TypeScript Strictness Rules

Defined in [`tsconfig.app.json`](../tsconfig.app.json):
- `"strict": true` — never weaken compiler strictness or introduce `any` where domain types (`src/types/bugsight.ts`) apply.
- `"noUnusedLocals": true` & `"noUnusedParameters": true` — remove dead imports/variables immediately.
- `"noFallthroughCasesInSwitch": true` & `"noUncheckedSideEffectImports": true`.
- Keep [`server.d.ts`](../server.d.ts) accurate if exports from [`server.js`](../server.js) change.
- **Both** `npm run build` (`tsc -b && vite build`) and `npx tsc --noEmit` must exit with `0` errors.

---

## 2. Styling & 17 UI Craft Rules (`Impeccable`)

BugSight uses Tailwind CSS v4 (`@import "tailwindcss";`) in [`src/index.css`](../src/index.css) with strict visual rules:

1. **Grid Alignment (2–3 edges):** Align header mark/title, cards, controls, and inner rails strictly onto 2–3 shared vertical edges (`px-4 sm:px-6` container, `px-4 sm:px-5` cards). Do not introduce `nested-cards` borders inside cards.
2. **Title & Link Preview Image:** Maintain `1200×630` [`public/og-image.png`](../public/og-image.png) wired to `og:image`, `twitter:image`, `summary_large_image`, and JSON-LD `image` in [`index.html`](../index.html), served with `200 OK` (`image/png`).
3. **Smooth Animations or None:** Only use GPU-composited `transform` / `opacity` transitions (e.g., `scaleX(...)` on progress bars) paired with `motion-reduce:transition-none` / `motion-reduce:animate-none`. Never animate layout dimensions (`transition-all` / `width` / `height`).
4. **One Neutral Grey Family:** Use Tailwind `slate-*` exclusively (plus dark slate surface hex `#0B0F14`, `#111720`, `#090D12`). Never use `gray-*`, `zinc-*`, `neutral-*`, or `stone-*`.
5. **Single-Line Buttons:** Add `whitespace-nowrap shrink-0` so button labels never wrap onto two lines on mobile (`390px`) or desktop.
6. **Soft Gradients:** Use clean solid dark slate surfaces or multi-stop low-delta gradients without harsh color banding.
7. **Slashed Zeros in Code & Numerics:** Enforce `font-variant-numeric: tabular-nums slashed-zero` (`font-feature-settings: "zero" 1, "tnum" 1`) via JetBrains Mono + `.mono-slashed` across code editors, sandbox output, `CodeBlock`, Activity Log timestamps, and masked API key displays.
8. **Fade Overlapping Elements Together:** Fade `<video>` and overlaid HUD pills together on one shared parent wrapper rather than fading sibling translucent layers separately.
9. **High-Contrast Readable Text:** Maintain WCAG AA (`>= 4.5:1`) contrast across every surface, badge, and button (`text-slate-950` on `bg-emerald-500`, `slate-400` minimum for muted text — avoid `text-slate-500` on `#111720`).
10. **Strict Color Palette:** Restrict colors strictly to dark slate surfaces, emerald primary accent (`emerald-*`), and semantic `amber-*` / `red-*` status tokens. Never introduce uncoordinated accents (`sky-*`, `rose-*`, `blue-*`, `purple-*`, `pink-*`).
11. **Visible Keyboard Focus Outlines:** Preserve clear `:focus-visible` emerald outlines (`2px solid #34d399`, `outline-offset: 2px`) on every interactive control; never use `outline-none` or `focus:outline-none`.
12. **Zero Horizontal Page Scroll:** Preserve `overflow-x: clip` (not `hidden`, which breaks sticky header) on `html`/`body` and `min-w-0` on flex/grid wrappers so `390px` viewports never scroll sideways.
13. **No Thin Small Text:** Keep body, badge, and caption copy at `>= 12px` (`text-xs`) and font weights at `>= 400` (never `font-light` or `font-thin`).
14. **Descriptive Error States:** Form validation (such as empty or invalid Gemini API keys in `SettingsModal`) and API/photo/sandbox failures must show plain-English recovery guidance (`role="alert"`), never just red borders.
15. **Zero Layout Shift:** Reserve stable widths/aspect ratios for `#status-pill` (`min-w-[116px]`), thumbnails (`aspect-video` + `width`/`height`), telemetry rows, and empty feed containers.
16. **Tinted Shadows:** Use subtle deep color-tinted offset shadows (e.g., `rgba(6, 78, 59, 0.55)` on emerald CTAs, `rgba(127, 29, 29, 0.5)` on red actions) without bright saturated `[dark-glow]` halos.
17. **Hanging Punctuation:** Apply `hanging-punctuation: first last` (`.hanging-quote` / `blockquote`) to quoted voice summaries and callout text.

---

## 3. BYOK & Sandbox Security Guardrails

### API Key Hygiene & Storage
- **Never commit `.env`, `.env.*` (except `.env.example`), or real Gemini API keys (`AIza...`).**
- Keep `VITE_GEMINI_API_KEY` read inside `if (!import.meta.env.DEV) return undefined;` (`readEnvGeminiKey` in `src/services/settings.ts`) so Vite eliminates dev env access completely from production bundles.
- Default user key storage to `sessionStorage`; write to `localStorage` only when `"Remember key on this device"` is checked. `clearGeminiApiKey()` must clear both storages.

### JS Sandbox Isolation (`public/sandbox.html`, `public/sandbox-runner.js`, `useDemoSandbox.ts`)
- Mount only `<iframe sandbox="allow-scripts" src="/sandbox.html">` — **never** add `allow-same-origin` and **never** revert to inline `<iframe srcDoc>` (blocked by root `script-src 'self'`).
- Keep `if (window.self === window.top) return;` at line 1 inside `public/sandbox-runner.js` so `/sandbox.html` is inert if opened as a top-level tab.
- Keep `event.origin === 'null'` and `event.source === iframeRef.current?.contentWindow` checks in `useDemoSandbox.ts`, plus the `5s` timeout watchdog and `100`-item / `2,000`-char caps.

### Prompt Injection, Command Safety & Headers
- Maintain untrusted-data framing in `BUGSIGHT_SYSTEM_PROMPT` and apply `sanitizeDisplayText` / `truncateSandboxMessage` to strip Unicode directional overrides (`\u202A-\u202E`, `\u2066-\u2069`, `\u200E-\u200F`, zero-width `\u200B-\u200D\uFEFF`).
- Keep `validateSandboxFixCode` enforcing runnable multi-line fixes before setting **Verified Fixed!**.
- Keep `analyzeCommandRisk` warnings and the two-click review confirmation for flagged commands.
- Keep main `script-src` free of `'unsafe-inline'` and `'unsafe-eval'`: Google Tag Manager (`GTM-NP5GQ946`) initialization must live in [`public/gtm-init.js`](../public/gtm-init.js) rather than an inline `<script>` block.
- Keep CSP, `X-Frame-Options`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `GET`/`HEAD` restrictions, dotfile guards, and non-root Nginx (`nginxinc/nginx-unprivileged`) synchronized across [`server.js`](../server.js), [`nginx.conf`](../nginx.conf), and [`Dockerfile`](../Dockerfile). Note that in Nginx, any `location` block setting `add_header` overrides server-level headers, so every `location` block must explicitly declare the full header set.

---

## 4. Required Pre-Push Verification

Before committing or pushing changes:
1. Run `npm test` — all Vitest test files and cases must pass (`16` files, `72` tests currently).
2. Run `npx tsc --noEmit` and `npm run build` — zero TypeScript or bundle errors.
3. Verify production bundle env elimination & secret cleanliness:
   - `rg -n 'import\.meta\.env\.VITE_GEMINI_API_KEY' dist/assets/*.js` returns zero matches.
   - `git ls-files` tracks no `.env` files and `rg` finds no `AIza...` tokens.
4. For any UI, CSS, or layout edit:
   - Run `npx impeccable detect src/` and `.agent/skills/impeccable/scripts/impeccable detect --json --changed`.
   - When modifying visual layout/styles, inspect the live built app (`node server.js`) with `npx impeccable detect http://localhost:<PORT>`, `impeccable measure align http://localhost:<PORT>`, and desktop (`1280px`) + mobile (`390px`) browser verification.
