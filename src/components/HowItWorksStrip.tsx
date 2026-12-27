import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  ExternalLink,
  Laptop,
  Monitor,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';

interface HowItWorksStripProps {
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

const STEPS = [
  {
    number: 1,
    label: 'Share IDE/Terminal',
    icon: Monitor,
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    iconClass: 'text-emerald-400',
  },
  {
    number: 2,
    label: 'AI Spots Errors & Speaks Up',
    icon: Volume2,
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    iconClass: 'text-amber-300',
  },
  {
    number: 3,
    label: 'Approve to Copy or Apply Fix',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    iconClass: 'text-emerald-400',
  },
] as const;

const LANGUAGE_PILLS = [
  'Python',
  'JavaScript/TypeScript',
  'C/C++',
  'Java',
  'Go',
  'Rust',
  'SQL',
  'Bash/Shell',
  'HTML/CSS',
] as const;

export function HowItWorksStrip({
  isCollapsed,
  onToggleCollapsed,
}: HowItWorksStripProps) {
  return (
    <section
      id="how-it-works-strip"
      aria-labelledby="how-it-works-heading"
      className="mb-4 rounded-xl border border-slate-800 bg-[#111720] px-4 py-3.5 sm:mb-5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 xl:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-emerald-400"
          />
          <h2
            id="how-it-works-heading"
            className="whitespace-nowrap text-sm font-semibold tracking-tight text-slate-50"
          >
            How BugSight Works
          </h2>
          {isCollapsed && (
            <span className="hidden truncate text-xs text-slate-300 sm:inline">
              — Share IDE/Terminal → AI Spots Errors &amp; Speaks Up → Approve
              to Copy or Apply Fix
            </span>
          )}
        </div>

        {!isCollapsed && (
          <ol
            id="how-it-works-steps"
            className="order-3 flex w-full flex-wrap items-center gap-1.5 xl:order-2 xl:w-auto xl:flex-1 xl:justify-center xl:flex-nowrap xl:gap-2"
          >
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="flex max-w-full items-center gap-1.5 xl:gap-2"
                >
                  <div className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-[#0B0F14] px-2.5 py-1.5 text-xs font-medium text-slate-100">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold tabular-nums ${step.badgeClass}`}
                    >
                      {step.number}
                    </span>
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${step.iconClass}`} />
                    <span className="truncate">{step.label}</span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        )}

        <button
          id="toggle-how-it-works"
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!isCollapsed}
          aria-controls="how-it-works-details"
          className="order-2 inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white motion-reduce:transition-none xl:order-3 cursor-pointer"
        >
          {isCollapsed ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Show</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Hide</span>
            </>
          )}
        </button>
      </div>

      {!isCollapsed && (
        <div
          id="how-it-works-details"
          className="mt-3.5 grid grid-cols-1 divide-y divide-slate-800 border-t border-slate-800 pt-3.5 md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          {/* 1. Languages Supported */}
          <div className="min-w-0 pb-3.5 md:pr-4 md:pb-0">
            <h3 className="text-xs font-semibold text-slate-100">
              <span className="inline-flex items-center gap-2">
                <Code2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Languages Supported</span>
              </span>
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 text-pretty">
              <span className="font-medium text-slate-100">
                Screen Watch &amp; Photo Mode:
              </span>{' '}
              Any language visible in your IDE or terminal.
            </p>
            <ul
              aria-label="Supported languages"
              className="mt-2 flex flex-wrap gap-1.5"
            >
              {LANGUAGE_PILLS.map((lang) => (
                <li
                  key={lang}
                  className="rounded-md bg-[#0B0F14] px-2 py-0.5 font-mono text-xs text-slate-200"
                >
                  {lang}
                </li>
              ))}
              <li className="rounded-md bg-[#0B0F14] px-2 py-0.5 font-mono text-xs text-slate-300">
                + more
              </li>
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 text-pretty">
              <span className="font-medium text-slate-100">
                Built-In Live Sandbox:
              </span>{' '}
              JavaScript (in-browser execution).
            </p>
          </div>

          {/* 2. Supported Environments */}
          <div className="min-w-0 py-3.5 md:px-4 md:py-0">
            <h3 className="text-xs font-semibold text-slate-100">
              <span className="inline-flex items-center gap-2">
                <Laptop className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>Supported Environments</span>
              </span>
            </h3>
            <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
              <p className="text-pretty">
                <span className="font-medium text-slate-100">
                  Desktop (Live 1 FPS Screen Capture):
                </span>{' '}
                Chrome or Edge on Windows, macOS, Linux, or ChromeOS — works
                with VS Code, JetBrains, Terminal/PowerShell/Bash, and web
                IDEs.
              </p>
              <p className="text-pretty">
                <span className="font-medium text-slate-100">
                  Mobile (Android/iOS):
                </span>{' '}
                Photo/Screenshot Upload + Built-In JS Sandbox (live screen
                sharing requires a desktop browser).
              </p>
            </div>
          </div>

          {/* 3. Requirements & Privacy */}
          <div className="min-w-0 pt-3.5 md:pl-4 md:pt-0">
            <h3 className="text-xs font-semibold text-slate-100">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Requirements &amp; Privacy</span>
              </span>
            </h3>
            <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
              <p className="text-pretty">
                <span className="font-medium text-slate-100">
                  Free Gemini API key required
                </span>{' '}
                —{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-emerald-300 underline decoration-emerald-400/60 underline-offset-2 hover:text-emerald-200"
                >
                  <span>Get key in AI Studio</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                .
              </p>
              <p className="hanging-quote text-pretty">
                <span className="font-medium text-slate-100">
                  Privacy-first:
                </span>{' '}
                API key is stored only in your browser (
                <code className="rounded bg-[#0B0F14] px-1 py-0.5 font-mono text-xs text-slate-200">
                  sessionStorage
                </code>{' '}
                by default, or{' '}
                <code className="rounded bg-[#0B0F14] px-1 py-0.5 font-mono text-xs text-slate-200">
                  localStorage
                </code>{' '}
                if remembered), frames are sent only on screen changes (4s
                cooldown), and fixes only run/copy after your approval.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
