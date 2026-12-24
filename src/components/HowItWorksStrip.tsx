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
    badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    iconClass: 'text-emerald-400',
  },
  {
    number: 2,
    label: 'AI Spots Errors & Speaks Up',
    icon: Volume2,
    badgeClass: 'border-sky-500/35 bg-sky-500/15 text-sky-300',
    iconClass: 'text-sky-400',
  },
  {
    number: 3,
    label: 'Approve to Copy or Apply Fix',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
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
      className="mb-4 rounded-xl border border-white/[0.08] bg-[#111720]/95 px-3.5 py-2.5 sm:mb-5 sm:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 lg:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-emerald-500/25 bg-emerald-500/10">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </span>
          <h2
            id="how-it-works-heading"
            className="whitespace-nowrap text-xs font-semibold tracking-tight text-slate-100"
          >
            How BugSight Works
          </h2>
          {isCollapsed && (
            <span className="hidden truncate text-[11px] text-slate-400 sm:inline">
              · Share IDE/Terminal → AI Spots Errors &amp; Speaks Up → Approve
              to Copy or Apply Fix
            </span>
          )}
        </div>

        {!isCollapsed && (
          <ol
            id="how-it-works-steps"
            className="order-3 flex w-full flex-wrap items-center gap-1.5 lg:order-2 lg:w-auto lg:flex-1 lg:justify-center lg:flex-nowrap lg:gap-2"
          >
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="flex items-center gap-1.5 lg:gap-2"
                >
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#0B0F14] px-2.5 py-1 text-[11px] font-medium text-slate-200 whitespace-nowrap">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold ${step.badgeClass}`}
                    >
                      {step.number}
                    </span>
                    <Icon className={`h-3 w-3 shrink-0 ${step.iconClass}`} />
                    <span>{step.label}</span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="hidden h-3.5 w-3.5 shrink-0 text-slate-600 sm:block"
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
          className="order-2 inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F14] px-2.5 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:border-white/20 hover:text-slate-200 lg:order-3 cursor-pointer"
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
          className="mt-2.5 grid grid-cols-1 gap-2 border-t border-white/[0.06] pt-2.5 md:grid-cols-3"
        >
          {/* 1. Languages Supported */}
          <div className="min-w-0 rounded-lg border border-white/[0.06] bg-[#0B0F14]/90 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
              <Code2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Languages Supported</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">
                Screen Watch &amp; Photo Mode:
              </span>{' '}
              Any language visible in your IDE or terminal.
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {LANGUAGE_PILLS.map((lang) => (
                <span
                  key={lang}
                  className="rounded border border-white/[0.08] bg-[#111720] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                >
                  {lang}
                </span>
              ))}
              <span className="rounded border border-white/[0.06] bg-[#111720]/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                + more
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              <span className="font-medium text-slate-200">
                Built-In Live Sandbox:
              </span>{' '}
              JavaScript (in-browser execution).
            </p>
          </div>

          {/* 2. Supported Environments */}
          <div className="min-w-0 rounded-lg border border-white/[0.06] bg-[#0B0F14]/90 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
              <Laptop className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>Supported Environments</span>
            </div>
            <div className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-slate-400">
              <p>
                <span className="font-medium text-slate-200">
                  Desktop (Live 1 FPS Screen Capture):
                </span>{' '}
                Chrome or Edge on Windows, macOS, Linux, or ChromeOS — works
                with VS Code, JetBrains, Terminal/PowerShell/Bash, and web IDEs.
              </p>
              <p>
                <span className="font-medium text-slate-200">
                  Mobile (Android/iOS):
                </span>{' '}
                Photo/Screenshot Upload + Built-In JS Sandbox (live screen
                sharing requires a desktop browser).
              </p>
            </div>
          </div>

          {/* 3. Requirements & Privacy */}
          <div className="min-w-0 rounded-lg border border-white/[0.06] bg-[#0B0F14]/90 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Requirements &amp; Privacy</span>
            </div>
            <div className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-slate-400">
              <p>
                <span className="font-medium text-slate-200">
                  Free Gemini API key required
                </span>{' '}
                —{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 font-medium text-emerald-400 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-300"
                >
                  <span>Get key in AI Studio</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                </a>
                .
              </p>
              <p>
                <span className="font-medium text-slate-200">
                  Privacy-first:
                </span>{' '}
                API key is stored only in your browser{' '}
                <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10px] text-slate-300">
                  localStorage
                </code>
                , frames are sent only on screen changes (4s cooldown), and
                fixes only run/copy after your approval.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
