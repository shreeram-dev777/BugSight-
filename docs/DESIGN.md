# BugSight — Design System (`DESIGN.md`)

This document captures BugSight's implemented visual system as defined across [`index.html`](../index.html), [`src/index.css`](../src/index.css), [`public/favicon.svg`](../public/favicon.svg), [`public/og-image.png`](../public/og-image.png), and `src/components/*`.

---

## 1. Design Principles

1. **Operate-Mode Precision:** BugSight is a live engineering workbench meant to sit beside VS Code or a terminal. Chrome stays restrained and quiet so code errors and actionable diagnostics stand out immediately.
2. **Dark-Room Legibility First:** Every surface, divider, badge, and code token preserves strong contrast against deep cool slate backgrounds without harsh brightness spikes or washed-out greys.
3. **Flatten, Do Not Nest:** Separate zones using subtle recessed backgrounds (`#0B0F14` / `#090D12`) and `1px` `slate-800` hairline dividers inside top-level `#111720` cards rather than stacking bordered cards inside cards.
4. **Honest Semantic Signals:** Green (`emerald`) represents active watching, primary actions, and verified fixes; `amber` signals cooldowns, voice alerts, and review cautions; `red` strictly signals runtime errors, muted state, or destructive confirmations.

---

## 2. Color Palette

BugSight strictly restricts colors to **dark slate surfaces**, **emerald primary accent**, and **semantic amber / red status tokens** (`sky-*` and `rose-*` tokens have been completely removed).

### Surfaces & Neutrals (Slate Only)

| Role | Token / Value | Usage |
| --- | --- | --- |
| Page Canvas | `#0B0F14` | Root `html`/`body` background, sticky header backdrop (`/95`), inset panels |
| Primary Card Surface | `#111720` | Section cards (`HowItWorksStrip`, `ScreenWatcherPanel`, `LiveDemoSandbox`, `BugAlertsFeed`, `ActivityLogPanel`, `SettingsModal`, `ToastContainer`) |
| Recessed Code / Console Band | `#090D12` | Sandbox line gutter, sandbox console band, Suggested Fix & Terminal Fix code containers |
| Dedup Context Strip | `#0D121A` | `Suppressing repeats:` bar inside `BugAlertsFeed` |
| Interactive Control Surface | `#161E29` / `#1B2636` | Secondary buttons, modal key icon badge, active mode tabs, active log filter tab |
| Hairline Dividers & Borders | `slate-800` / `slate-700` | Card edges (`border-slate-800`), interactive borders (`border-slate-700`), `hover:border-slate-600` |

### Text Hierarchy (WCAG AA+ Verified)

| Role | Token | Usage |
| --- | --- | --- |
| Primary Headings & Titles | `text-slate-50` (`#F8FAFC`) | `<h1>`, `<h2>`, `<h3>`, modal headings, toast titles |
| Primary Body & Code Text | `text-slate-100` / `text-slate-200` | Interactive labels, code tokens, alert root cause, step pills |
| Secondary Description | `text-slate-300` | Subtitles, technical summaries, log details, inactive tab labels |
| Muted Telemetry / Timestamps | `text-slate-400` | Line numbers, sample/cooldown captions, `0`-count tabs, timestamps (`>= 5.5:1` on dark slate; `slate-500` is banned) |

### Primary Accent & Semantic Status

| Role | Tokens | Usage |
| --- | --- | --- |
| **Primary CTA (Emerald)** | `bg-emerald-500 text-slate-950 hover:bg-emerald-400` | `Share Screen`, `Run Code`, `Upload Screenshot`, `Approve & Copy Code`, `Approve & Apply Fix`, `Save Key` |
| **Emerald Active / Verified** | `emerald-400` (icons/dots), `emerald-300` (mono metrics/strings), `emerald-200` (`border-emerald-500/45 bg-emerald-500/15`), `bg-emerald-950/20` | Watching indicator, verified badges, security tip banner |
| **Amber Caution / Cooldown** | `amber-400` (progress bar), `amber-300` (icons/numbers), `amber-200` (JS keywords/chips), `amber-100` (`border-amber-500/40 bg-amber-950/25`) | Cooldown state, Mobile Fallback notice, voice quote callout, invalid-fix / risky-command banners |
| **Red Error / Muted / Confirm** | `bg-red-700 hover:bg-red-800 text-white` (confirm copy), `border-red-500/40 bg-red-950/35 text-red-100`, `red-400` / `red-300` / `red-200` | API error banner, runtime error pill & console lines, Stop Watching, Muted toggle, Clear Key, validation errors |

### Syntax Highlighting Tokens (`CodeBlock.tsx`)
- `plain`: `text-slate-100`
- `keyword`: `text-amber-200 font-medium`
- `string`: `text-emerald-300`
- `number`: `text-amber-300`
- `flag`: `text-emerald-200`
- `operator`: `text-slate-300`
- `comment`: `text-slate-400 italic`

---

## 3. Typography

Defined in [`index.html`](../index.html) and [`src/index.css`](../src/index.css):

- **Sans Stack (`--font-sans`):** `"Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (weights `400`, `500`, `600`, `700`).
- **Monospace Stack (`--font-mono`):** `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` (weights `400`, `500`, `600`).
- **Slashed Zeros & Tabular Numerals:** Applied globally to `code`, `pre`, `.font-mono`, and `.mono-slashed`:
  ```css
  font-variant-numeric: tabular-nums slashed-zero;
  font-feature-settings: "zero" 1, "tnum" 1;
  ```
- **Type Scale:**
  - App Title (`<h1>`): `text-lg sm:text-xl font-semibold tracking-tight`
  - Panel Headings (`<h2>`): `text-sm font-semibold` (`14px`)
  - Body Copy, Controls, Badges & Code: minimum `text-xs` (`12px`), weights `400`–`600` (zero sub-12px body/pill text and zero weights `<= 300`).
- **Hanging Punctuation:** `blockquote, q, .hanging-quote { hanging-punctuation: first last; }` applied to spoken alert `<blockquote>` callouts and key notice copy.

---

## 4. Controls, Shadows, Motion & Focus States

- **Buttons & Tabs:** Always `whitespace-nowrap shrink-0` with minimum interactive hit height `30px`–`36px` (`min-h-[30px]` / `min-h-[32px]` / `min-h-[34px]` / `min-h-[36px]`).
- **Elevation & Tinted Shadows (no bright `dark-glow`):**
  - Primary Emerald CTA: `shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)]`
  - Danger Confirm / Stop Action: `shadow-[0_6px_14px_-4px_rgba(127,29,29,0.5)]`
  - Settings Dialog: `shadow-[0_24px_60px_-15px_rgba(2,6,23,0.92)]`
  - Toasts: muted semantic shadows (`rgba(6,78,59,0.5)` / `rgba(120,53,15,0.45)` / `rgba(127,29,29,0.5)`)
- **Keyboard Focus Ring:** Global `:where(a, button, input, textarea, select, summary, [tabindex]):focus-visible` renders `outline: 2px solid #34d399; outline-offset: 2px;` (red error outline on invalid input in `SettingsModal`). `outline-none` is banned.
- **Motion:**
  - Change % and Cooldown bars animate strictly with GPU `transform: scaleX(...)` + `origin-left transition-transform`.
  - Video + live HUD badges fade together at their parent container via `transition-opacity duration-200`.
  - All transitions and `animate-ping` status pulses honor `prefers-reduced-motion` (`motion-reduce:transition-none`, `motion-reduce:animate-none`).

---

## 5. Responsive Layout & Alignment Rules

- **Desktop Workbench (`>= lg`):** `max-w-7xl mx-auto px-4 sm:px-6`, 12-column grid (`lg:col-span-7` for Screen Watcher + Collapsible Sandbox, `lg:col-span-5` for Bug Alerts + Activity Log).
- **Split-Screen & Mobile Stacking (`< lg`):** Uses `contents` on column containers with `order-1` (`ScreenWatcherPanel` / `MobileFallbackPanel`), `order-2` (`BugAlertsFeed`), `order-3` (`LiveDemoSandbox`), and `order-4` (`ActivityLogPanel`) so critical bug diagnostics always appear above secondary sandbox/log panels in narrow half-screen windows.
- **Edge Discipline:** Header logo mark (`32×32`) + `gap-3` aligns `<h1>` to the exact same vertical x-rail as left-column panel `<h2>` titles (`0` alignment drift on `impeccable measure align`).
- **Overflow Prevention:** `html, body { overflow-x: clip; }` (preserving sticky `<header>`) + `min-w-0 max-w-full` containers isolate horizontal scrolling inside unwrapped `<pre>` code blocks.
