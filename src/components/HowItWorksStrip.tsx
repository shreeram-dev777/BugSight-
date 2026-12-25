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
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    iconClass: 'text-emerald-400',
  },
  {
    number: 2,
    label: 'AI Spots Errors & Speaks Up',
    icon: Volume2,
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    iconClass: 'text-sky-400',
  },
  {
    number: 3,
    label: 'Approve to Copy or Apply Fix',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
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
      className="mb-4 rounded-xl border border-white/[0.08] bg-[#111720] px-4 py-3 sm:mb-5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 xl:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </span>
          <h2
            id="how-it-works-heading"
            className="whitespace-nowrap text-[13px] font-semibold tracking-tight text-slate-50"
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
                  className="flex items-center gap-1.5 xl:gap-2"
                >
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0F14] px-2.5 py-1.5 text-xs font-medium text-slate-100 whitespace-nowrap">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold ${step.badgeClass}`}
                    >
                      {step.number}
                    </span>
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${step.iconClass}`} />
                    <span>{step.label}</span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 shrink-0 text-slate-500 sm:block"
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
          className="order-2 inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#0B0F14] px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white xl:order-3 cursor-pointer"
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
          className="mt-3 grid grid-cols-1 divide-y divide-white/[0.08] border-t border-white/[0.08] pt-3 md:grid-cols-3 md:divide-x md:divide-y-0"
        >
          {/* 1. Languages Supported */}
          <div className="min-w-0 pb-3 md:pr-4 md:pb-0">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Code2 className="h-4 w-4 shrink-0 text-emerald-400" />
              Languages Supported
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
                  className="rounded-md border border-white/10 bg-[#0B0F14] px-2 py-0.5 font-mono text-xs text-slate-200"
                >
                  {lang}
                </li>
              ))}
              <li className="rounded-md border border-white/10 bg-[#0B0F14] px-2 py-0.5 font-mono text-xs text-slate-300">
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
          <div className="min-w-0 py-3 md:px-4 md:py-0">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <Laptop className="h-4 w-4 shrink-0 text-sky-400" />
              Supported Environments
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
          <div className="min-w-0 pt-3 md:pl-4 md:pt-0">
            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-100">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
              Requirements &amp; Privacy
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
                  className="inline-flex items-center gap-1 font-medium text-emerald-300 underline decoration-emerald-400/50 underline-offset-2 hover:text-emerald-200"
                >
                  <span>Get key in AI Studio</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                .
              </p>
              <p className="text-pretty">
                <span className="font-medium text-slate-100">
                  Privacy-first:
                </span>{' '}
                API key is stored only in your browser (
                <code className="rounded bg-[#0B0F14] px-1.5 py-0.5 font-mono text-xs text-slate-200">
                  sessionStorage
                </code>{' '}
                by default, or{' '}
                <code className="rounded bg-[#0B0F14] px-1.5 py-0.5 font-mono text-xs text-slate-200">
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
