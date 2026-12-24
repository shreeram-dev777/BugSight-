import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Play,
  ShieldAlert,
  Terminal,
  Trash2,
  Volume2,
  WrapText,
  X,
} from 'lucide-react';
import type { BugAlert, RecentErrorContext } from '../types/bugsight';
import { validateSandboxFixCode } from '../utils/fixValidation';
import { CodeBlock } from './CodeBlock';

interface BugAlertsFeedProps {
  alerts: BugAlert[];
  recentErrors: RecentErrorContext[];
  onCopyCode: (alert: BugAlert) => void;
  onCopyCommand: (alert: BugAlert) => void;
  onApplyFix: (alert: BugAlert) => void;
  onSpeakSummary: (voiceSummary: string) => void;
  onDismissAlert: (id: string) => void;
  onClearAlerts: () => void;
}

const SOURCE_LABELS: Record<BugAlert['source'], string> = {
  screen: '1 FPS Screen',
  photo: 'Code Photo',
  sandbox: 'JS Sandbox',
};

export function BugAlertsFeed({
  alerts,
  recentErrors,
  onCopyCode,
  onCopyCommand,
  onApplyFix,
  onSpeakSummary,
  onDismissAlert,
  onClearAlerts,
}: BugAlertsFeedProps) {
  const [wrapFixCode, setWrapFixCode] = useState(true);

  return (
    <section
      id="bug-alerts-feed"
      aria-labelledby="bug-alerts-heading"
      className="rounded-xl border border-white/[0.08] bg-[#111720] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-400" />
          <h2
            id="bug-alerts-heading"
            className="text-sm font-semibold text-slate-100"
          >
            Bug Alerts
          </h2>
          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] tabular-nums text-slate-300">
            {alerts.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {recentErrors.length > 0 && (
            <span
              className="hidden font-mono text-[11px] text-slate-400 sm:inline"
              title="Rolling deduplication window (last 3 errors passed to Gemini)"
            >
              Dedup: {recentErrors.length}/3
            </span>
          )}
          {alerts.length > 0 && (
            <button
              id="clear-alerts-btn"
              type="button"
              onClick={onClearAlerts}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {recentErrors.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
            Suppressing repeats:
          </span>
          {recentErrors.map((err) => (
            <span
              key={err.error_id}
              className="rounded border border-white/10 bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-slate-300"
              title={err.error_title}
            >
              {err.error_id}
            </span>
          ))}
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-white/[0.08] bg-[#0B0F14] p-5 text-center">
          <p className="text-xs font-medium text-slate-300">
            No active bug alerts
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            BugSight stays quiet during normal coding and surfaces actionable
            cards here only when real bugs, exceptions, or terminal failures
            appear.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {alerts.map((alert) => {
            const fixValidation = alert.fixed_code
              ? validateSandboxFixCode(alert.fixed_code)
              : null;
            const inlineFixWarning =
              alert.fixValidationError ??
              (fixValidation && !fixValidation.valid
                ? fixValidation.reason
                : undefined);

            return (
              <article
                key={alert.id}
                data-alert-id={alert.id}
                className={`min-w-0 rounded-lg border bg-[#0B0F14] p-4 ${
                  alert.verifiedFixed
                    ? 'border-emerald-500/35'
                    : 'border-rose-500/25'
                }`}
              >
                {/* Card Header */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="shrink-0 whitespace-nowrap rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-sky-300">
                        {SOURCE_LABELS[alert.source]}
                      </span>
                      <span
                        className="min-w-0 truncate rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400"
                        title={alert.error_id}
                      >
                        {alert.error_id}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                      <span
                        data-testid="alert-timestamp"
                        className="shrink-0 whitespace-nowrap font-mono text-[10px] tabular-nums text-slate-500"
                      >
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDismissAlert(alert.id)}
                        aria-label={`Dismiss ${alert.error_title}`}
                        className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-white/[0.06] hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-100">
                      {alert.error_title}
                    </h3>
                    {alert.verifiedFixed && (
                      <span
                        data-testid="alert-verified-badge"
                        className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span>Verified Fixed!</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Root Cause & Optional Frame Thumbnail */}
                <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
                  {alert.previewUrl && (
                    <img
                      src={alert.previewUrl}
                      alt={`Frame for ${alert.error_title}`}
                      className="h-20 w-36 shrink-0 rounded-md border border-white/10 bg-black object-cover"
                    />
                  )}
                  <div className="min-w-0 space-y-1.5 text-xs">
                    <p className="leading-relaxed text-slate-300">
                      {alert.root_cause}
                    </p>
                    <p className="font-mono text-[11px] text-amber-300/90">
                      Voice: &quot;{alert.voice_summary}&quot;
                    </p>
                  </div>
                </div>

                {/* Syntax-Highlighted fixed_code */}
                {alert.fixed_code && (
                  <div className="mt-3 overflow-hidden rounded-lg border border-white/[0.08] bg-[#111720]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-1.5">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Suggested Fix
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={wrapFixCode}
                          onClick={() => setWrapFixCode((prev) => !prev)}
                          title={
                            wrapFixCode
                              ? 'Disable line wrapping'
                              : 'Enable line wrapping'
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                            wrapFixCode
                              ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                              : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <WrapText className="h-3 w-3" />
                          <span>{wrapFixCode ? 'Wrap' : 'Scroll'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyCode(alert)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            alert.approvedCode
                              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {alert.approvedCode ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Approve &amp; Copy Code</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    {inlineFixWarning && (
                      <div
                        role="alert"
                        data-testid="invalid-fix-warning"
                        className="flex items-start gap-2 border-b border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <div className="min-w-0">
                          <p className="font-semibold">{inlineFixWarning}</p>
                          {fixValidation?.detail && (
                            <p className="mt-0.5 opacity-85">
                              {fixValidation.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="p-3">
                      <CodeBlock
                        code={alert.fixed_code}
                        language="js"
                        wrap={wrapFixCode}
                      />
                    </div>
                  </div>
                )}

                {/* Syntax-Highlighted terminal_command */}
                {alert.terminal_command && (
                  <div className="mt-2.5 overflow-hidden rounded-lg border border-white/[0.08] bg-[#111720]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        <Terminal className="h-3 w-3" />
                        <span>Terminal Fix</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onCopyCommand(alert)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          alert.approvedCommand
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                        }`}
                      >
                        {alert.approvedCommand ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Approve &amp; Copy Command</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="flex items-start gap-2 px-3 py-2.5">
                      <span className="select-none font-mono text-xs text-slate-500">
                        $
                      </span>
                      <CodeBlock
                        code={alert.terminal_command}
                        language="bash"
                        wrap={true}
                        className="min-w-0 flex-1"
                      />
                    </div>
                  </div>
                )}

                {/* Card Action Footer */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onDismissAlert(alert.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-white/20 hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Dismiss</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSpeakSummary(alert.voice_summary)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#161E29] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1E2938] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>Speak Summary</span>
                  </button>

                  {alert.fixed_code && (
                    <button
                      type="button"
                      onClick={() => onApplyFix(alert)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        alert.verifiedFixed
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'bg-sky-600 text-white hover:bg-sky-500'
                      }`}
                    >
                      {alert.verifiedFixed ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Verified Fixed!</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Approve &amp; Apply Fix</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </article>
              );
            })}
          </div>
        )}
    </section>
  );
}
