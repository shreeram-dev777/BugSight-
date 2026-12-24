import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Monitor,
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
          aria-controls="how-it-works-steps"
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
    </section>
  );
}
