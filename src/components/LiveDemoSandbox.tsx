import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  EyeOff,
  Play,
  Terminal,
} from 'lucide-react';
import { SANDBOX_PRESETS } from '../data/sandboxPresets';
import type { SandboxConsoleItem } from '../types/bugsight';

interface LiveDemoSandboxProps {
  isOpen: boolean;
  onToggleOpen?: () => void;
  collapsible?: boolean;
  code: string;
  onChangeCode: (next: string) => void;
  activePresetId: string | null;
  onSelectPreset: (presetId: string) => void;
  autoAnalyzeErrors: boolean;
  onToggleAutoAnalyze: () => void;
  output: SandboxConsoleItem[];
  srcDoc: string;
  verifiedFixed: boolean;
  isRunning: boolean;
  hasRuntimeError: boolean;
  onRunCode: () => void;
}

export function LiveDemoSandbox({
  isOpen,
  onToggleOpen,
  collapsible = true,
  code,
  onChangeCode,
  activePresetId,
  onSelectPreset,
  autoAnalyzeErrors,
  onToggleAutoAnalyze,
  output,
  srcDoc,
  verifiedFixed,
  isRunning,
  hasRuntimeError,
  onRunCode,
}: LiveDemoSandboxProps) {
  const lineCount = Math.max(1, code.split('\n').length);
  const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1);

  return (
    <section
      id="live-demo-sandbox"
      aria-labelledby="live-demo-sandbox-heading"
      className="rounded-xl border border-white/[0.08] bg-[#111720]"
    >
      {/* Header / Collapse Toggle */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <button
          id="toggle-demo-sandbox"
          type="button"
          onClick={collapsible ? onToggleOpen : undefined}
          aria-expanded={collapsible ? isOpen : true}
          className={`flex min-w-0 flex-1 items-center gap-2.5 text-left ${
            collapsible ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          <Code2 className="h-4 w-4 shrink-0 text-sky-400" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="live-demo-sandbox-heading"
                className="text-sm font-semibold text-slate-100"
              >
                Live Demo Sandbox
              </h2>
              {verifiedFixed && (
                <span
                  id="sandbox-verified-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Verified Fixed!</span>
                </span>
              )}
              {!verifiedFixed && hasRuntimeError && (
                <span className="rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-300">
                  Runtime Error
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              Test BugSight in-browser with isolated JS execution and instant fix
              verification
            </p>
          </div>
        </button>

        {collapsible && onToggleOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={
              isOpen ? 'Collapse Live Demo Sandbox' : 'Expand Live Demo Sandbox'
            }
            className="rounded-lg border border-white/10 bg-[#161E29] p-1.5 text-slate-300 transition-colors hover:bg-[#1E2938] cursor-pointer"
          >
            {isOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Collapsible Sandbox Body */}
      {isOpen && (
        <div className="space-y-3 border-t border-white/[0.08] p-4 sm:p-5">
          {/* Presets & Run Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {SANDBOX_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  id={`sandbox-preset-${preset.id}`}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    activePresetId === preset.id
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                      : 'border-white/10 bg-[#0B0F14] text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                id="toggle-sandbox-watch"
                type="button"
                aria-pressed={autoAnalyzeErrors}
                onClick={onToggleAutoAnalyze}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  autoAnalyzeErrors
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/10 bg-[#0B0F14] text-slate-400'
                }`}
              >
                {autoAnalyzeErrors ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                <span>
                  {autoAnalyzeErrors ? 'Auto-Analyze On' : 'Analyze Paused'}
                </span>
              </button>

              <button
                id="run-sandbox-btn"
                type="button"
                onClick={onRunCode}
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{isRunning ? 'Running...' : 'Run Code'}</span>
              </button>
            </div>
          </div>

          {/* Editable JavaScript Code Editor with Line Gutter */}
          <div className="flex overflow-hidden rounded-lg border border-white/10 bg-[#0B0F14] focus-within:border-emerald-500/60">
            <div
              aria-hidden="true"
              className="select-none border-r border-white/[0.06] bg-[#090D12] px-2.5 py-3 text-right font-mono text-xs leading-relaxed text-slate-600"
            >
              {lineNumbers.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
            <textarea
              id="sandbox-code-editor"
              value={code}
              onChange={(e) => onChangeCode(e.target.value)}
              rows={Math.max(7, Math.min(14, lineCount + 1))}
              spellCheck={false}
              aria-label="JavaScript sandbox code editor"
              className="w-full resize-y bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
            />
          </div>

          {/* Output / Error Console Panel */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0B0F14] p-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Terminal className="h-3.5 w-3.5 text-slate-400" />
                <span>Console Output</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                Isolated iframe · catches runtime exceptions
              </span>
            </div>

            <div
              id="sandbox-console-output"
              className="mt-2 max-h-40 space-y-1.5 overflow-y-auto font-mono text-xs"
            >
              {output.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Pick a preset or edit JS above, then click{' '}
                  <span className="text-slate-300">Run Code</span>.
                </p>
              ) : (
                output.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded px-2.5 py-1.5 ${
                      item.level === 'error'
                        ? 'border border-rose-500/35 bg-rose-500/15 text-rose-300'
                        : item.level === 'warn'
                          ? 'border border-amber-500/25 bg-amber-500/10 text-amber-300'
                          : 'text-slate-300'
                    }`}
                  >
                    <span className="mr-2 uppercase opacity-75">
                      [{item.level}]
                    </span>
                    <span className="break-all">{item.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Isolated sandbox iframe kept mounted regardless of collapse state */}
      {srcDoc && (
        <iframe
          title="BugSight JS Sandbox"
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="hidden"
        />
      )}
    </section>
  );
}
