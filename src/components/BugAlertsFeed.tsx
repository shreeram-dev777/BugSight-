import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ImageOff,
  Play,
  ShieldAlert,
  Terminal,
  Trash2,
  Volume2,
  WrapText,
  X,
} from 'lucide-react';
import type { BugAlert, RecentErrorContext } from '../types/bugsight';
import { analyzeCommandRisk } from '../utils/commandSafety';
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
  onClearPreviews?: () => void;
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
  onClearPreviews,
}: BugAlertsFeedProps) {
  const [wrapFixCode, setWrapFixCode] = useState(true);
  const [confirmingCommandIds, setConfirmingCommandIds] = useState<
    Record<string, boolean>
  >({});

  const hasAnyPreview = alerts.some((alert) => Boolean(alert.previewUrl));

  return (
    <section
      id="bug-alerts-feed"
      aria-labelledby="bug-alerts-heading"
      className="overflow-hidden rounded-xl border border-slate-800 bg-[#111720]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
          <h2
            id="bug-alerts-heading"
            className="whitespace-nowrap text-sm font-semibold text-slate-50"
          >
            Bug Alerts
          </h2>
          <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs tabular-nums text-slate-200">
            {alerts.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {recentErrors.length > 0 && (
            <span
              className="hidden font-mono mono-slashed slashed-zero text-xs text-slate-300 sm:inline"
              title="Rolling deduplication window (last 3 errors passed to Gemini)"
            >
              Dedup: {recentErrors.length}/3
            </span>
          )}
          {hasAnyPreview && onClearPreviews && (
            <button
              id="clear-previews-btn"
              type="button"
              onClick={onClearPreviews}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
            >
              <ImageOff className="h-3.5 w-3.5 shrink-0" />
              <span>Clear Previews</span>
            </button>
          )}
          {alerts.length > 0 && (
            <button
              id="clear-alerts-btn"
              type="button"
              onClick={onClearAlerts}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {recentErrors.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-[#0D121A] px-4 py-2.5 sm:px-5">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-slate-400">
            Suppressing repeats:
          </span>
          {recentErrors.map((err) => (
            <span
              key={err.error_id}
              className="max-w-full truncate rounded border border-slate-700/80 bg-[#0B0F14] px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs text-slate-200"
              title={err.error_title}
            >
              {err.error_id}
            </span>
          ))}
        </div>
      )}

      {alerts.length === 0 ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-5 py-8 text-center">
          <p className="text-xs font-medium text-slate-200">
            No active bug alerts
          </p>
          <p className="hanging-quote mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400 text-pretty">
            BugSight stays quiet during normal coding and surfaces actionable
            cards here only when real bugs, exceptions, or terminal failures
            appear.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-800">
          {alerts.map((alert) => {
            const fixValidation = alert.fixed_code
              ? validateSandboxFixCode(alert.fixed_code)
              : null;
            const inlineFixWarning =
              alert.fixValidationError ??
              (fixValidation && !fixValidation.valid
                ? fixValidation.reason
                : undefined);

            const commandRisk = alert.terminal_command
              ? analyzeCommandRisk(alert.terminal_command)
              : null;
            const isConfirmingRisk = Boolean(confirmingCommandIds[alert.id]);

            return (
              <article
                key={alert.id}
                data-alert-id={alert.id}
                className={`min-w-0 p-4 sm:p-5 ${
                  alert.verifiedFixed ? 'bg-emerald-950/15' : ''
                }`}
              >
                {/* Card Header */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="shrink-0 whitespace-nowrap rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wide text-slate-200">
                        {SOURCE_LABELS[alert.source]}
                      </span>
                      <span
                        className="min-w-0 truncate rounded border border-slate-800 bg-[#0B0F14] px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs text-slate-300"
                        title={alert.error_id}
                      >
                        {alert.error_id}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                      <span
                        data-testid="alert-timestamp"
                        className="shrink-0 whitespace-nowrap font-mono mono-slashed slashed-zero text-xs tabular-nums text-slate-400"
                      >
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDismissAlert(alert.id)}
                        aria-label={`Dismiss ${alert.error_title}`}
                        className="inline-flex min-h-[30px] min-w-[30px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 flex-1 text-sm font-semibold text-slate-50">
                      {alert.error_title}
                    </h3>
                    {alert.verifiedFixed && (
                      <span
                        data-testid="alert-verified-badge"
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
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
                      width={144}
                      height={80}
                      className="aspect-video h-20 w-36 shrink-0 rounded-md bg-[#090D12] object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2 text-xs">
                    <p className="leading-relaxed text-slate-200 text-pretty">
                      {alert.root_cause}
                    </p>
                    <div className="flex items-start gap-2 rounded-md bg-amber-950/20 px-2.5 py-1.5 text-amber-100">
                      <Volume2
                        aria-hidden="true"
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300"
                      />
                      <blockquote className="hanging-quote min-w-0 font-mono mono-slashed slashed-zero text-xs leading-relaxed text-amber-100 text-pretty">
                        &ldquo;{alert.voice_summary}&rdquo;
                      </blockquote>
                    </div>
                  </div>
                </div>

                {/* Syntax-Highlighted fixed_code */}
                {alert.fixed_code && (
                  <div className="mt-3 min-w-0 overflow-hidden rounded-lg bg-[#090D12]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
                      <span className="font-mono text-xs font-medium uppercase tracking-wider text-slate-300">
                        Suggested Fix
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={wrapFixCode}
                          onClick={() => setWrapFixCode((prev) => !prev)}
                          title={
                            wrapFixCode
                              ? 'Disable line wrapping'
                              : 'Enable line wrapping'
                          }
                          className={`inline-flex min-h-[30px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                            wrapFixCode
                              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-700 bg-[#111720] text-slate-200 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          <WrapText className="h-3 w-3 shrink-0" />
                          <span>{wrapFixCode ? 'Wrap' : 'Scroll'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyCode(alert)}
                          className={`inline-flex min-h-[30px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                            alert.approvedCode
                              ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                              : 'bg-emerald-500 text-slate-950 shadow-[0_4px_12px_-3px_rgba(6,78,59,0.5)] hover:bg-emerald-400'
                          }`}
                        >
                          {alert.approvedCode ? (
                            <>
                              <Check className="h-3 w-3 shrink-0" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 shrink-0" />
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
                        className="flex items-start gap-2 border-b border-amber-500/25 bg-amber-950/30 px-3 py-2 text-xs text-amber-100"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <div className="min-w-0">
                          <p className="font-semibold">{inlineFixWarning}</p>
                          {fixValidation?.detail && (
                            <p className="hanging-quote mt-0.5 text-amber-200 text-pretty">
                              {fixValidation.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="min-w-0 p-3">
                      <CodeBlock
                        code={alert.fixed_code}
                        language="js"
                        wrap={wrapFixCode}
                      />
                    </div>
                  </div>
                )}

                {/* Syntax-Highlighted terminal_command */}
                {alert.terminal_command && commandRisk && (
                  <div className="mt-2.5 min-w-0 overflow-hidden rounded-lg bg-[#090D12]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider text-slate-300">
                        <Terminal className="h-3.5 w-3.5 shrink-0" />
                        <span>Terminal Fix</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (commandRisk.isRisky && !isConfirmingRisk) {
                            setConfirmingCommandIds((prev) => ({
                              ...prev,
                              [alert.id]: true,
                            }));
                            return;
                          }
                          setConfirmingCommandIds((prev) => ({
                            ...prev,
                            [alert.id]: false,
                          }));
                          onCopyCommand(alert);
                        }}
                        className={`inline-flex min-h-[30px] max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                          alert.approvedCommand && !isConfirmingRisk
                            ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                            : isConfirmingRisk
                              ? 'border border-red-500/50 bg-red-700 text-white shadow-[0_6px_14px_-4px_rgba(127,29,29,0.5)] hover:bg-red-800'
                              : commandRisk.isRisky
                                ? 'border border-amber-500/45 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                                : 'border border-slate-700 bg-[#161E29] text-slate-100 hover:border-emerald-500/45 hover:bg-emerald-950/50 hover:text-emerald-100'
                        }`}
                      >
                        {alert.approvedCommand && !isConfirmingRisk ? (
                          <>
                            <Check className="h-3 w-3 shrink-0" />
                            <span>Copied!</span>
                          </>
                        ) : isConfirmingRisk ? (
                          <>
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              I reviewed this command — Copy anyway
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 shrink-0" />
                            <span>Approve &amp; Copy Command</span>
                          </>
                        )}
                      </button>
                    </div>
                    {commandRisk.isRisky && (
                      <div
                        role="alert"
                        data-testid="risky-command-warning"
                        className="flex items-start gap-2 border-b border-red-500/35 bg-red-950/35 px-3 py-2 text-xs text-red-100"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <div className="min-w-0">
                          <p className="font-semibold text-amber-200">
                            High-risk shell pattern detected — review carefully before running:
                          </p>
                          <p className="mt-0.5 text-red-100 text-pretty">
                            {commandRisk.reasons.join(' · ')}
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="flex min-w-0 items-start gap-2 px-3 py-2.5">
                      <span className="select-none font-mono mono-slashed slashed-zero text-xs text-slate-400">
                        $
                      </span>
                      <CodeBlock
                        code={commandRisk.sanitizedCommand || alert.terminal_command}
                        language="bash"
                        wrap={true}
                        className="min-w-0 flex-1"
                      />
                    </div>
                  </div>
                )}

                {/* Card Action Footer */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onDismissAlert(alert.id)}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5 shrink-0" />
                    <span>Dismiss</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSpeakSummary(alert.voice_summary)}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#161E29] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800 motion-reduce:transition-none cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                      <span>Speak Summary</span>
                    </button>

                    {alert.fixed_code && (
                      <button
                        type="button"
                        onClick={() => onApplyFix(alert)}
                        className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                          alert.verifiedFixed
                            ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                            : 'bg-emerald-500 text-slate-950 shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)] hover:bg-emerald-400'
                        }`}
                      >
                        {alert.verifiedFixed ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Verified Fixed!</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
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
