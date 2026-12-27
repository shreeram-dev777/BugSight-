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
      className="overflow-hidden rounded-xl border border-slate-800 bg-[#111720]"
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
          <Code2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="live-demo-sandbox-heading"
                className="whitespace-nowrap text-sm font-semibold text-slate-50"
              >
                Live Demo Sandbox
              </h2>
              {verifiedFixed && (
                <span
                  id="sandbox-verified-badge"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Verified Fixed!</span>
                </span>
              )}
              {!verifiedFixed && hasRuntimeError && (
                <span className="shrink-0 whitespace-nowrap rounded-full border border-red-500/45 bg-red-500/15 px-2.5 py-0.5 font-mono text-xs font-medium text-red-200">
                  Runtime Error
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs text-slate-300">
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
            className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-700 bg-[#161E29] text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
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
        <div className="border-t border-slate-800">
          {/* Presets & Run Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-1.5">
              {SANDBOX_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  id={`sandbox-preset-${preset.id}`}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  aria-pressed={activePresetId === preset.id}
                  className={`min-h-[34px] whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                    activePresetId === preset.id
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700/80 bg-[#0B0F14] text-slate-200 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="toggle-sandbox-watch"
                type="button"
                aria-pressed={autoAnalyzeErrors}
                onClick={onToggleAutoAnalyze}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                  autoAnalyzeErrors
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20'
                    : 'border-slate-700 bg-[#0B0F14] text-slate-200 hover:border-slate-600 hover:text-white'
                }`}
              >
                {autoAnalyzeErrors ? (
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 shrink-0" />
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
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)] transition-colors hover:bg-emerald-400 disabled:opacity-60 motion-reduce:transition-none cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                <span>{isRunning ? 'Running...' : 'Run Code'}</span>
              </button>
            </div>
          </div>

          {/* Flush Code Editor Band with Line Gutter */}
          <div className="flex border-t border-slate-800 bg-[#0B0F14]">
            <div
              aria-hidden="true"
              className="select-none border-r border-slate-800 bg-[#090D12] px-3 py-3 text-right font-mono mono-slashed slashed-zero text-xs leading-relaxed text-slate-400 tabular-nums"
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
              className="min-h-[176px] w-full min-w-0 resize-y bg-transparent p-3 font-mono mono-slashed slashed-zero text-xs leading-relaxed text-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400 focus-visible:-outline-offset-2"
            />
          </div>

          {/* Flush Output / Error Console Band */}
          <div className="border-t border-slate-800 bg-[#090D12] px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
                <Terminal className="h-3.5 w-3.5 text-slate-400" />
                <span>Console Output</span>
              </span>
              <span className="font-mono mono-slashed slashed-zero text-xs text-slate-400">
                Isolated iframe · catches runtime exceptions
              </span>
            </div>

            <div
              id="sandbox-console-output"
              className="min-h-[72px] max-h-40 space-y-1.5 overflow-y-auto overflow-x-auto border-t border-slate-800 pt-2.5 font-mono mono-slashed slashed-zero text-xs"
            >
              {output.length === 0 ? (
                <p className="text-xs text-slate-400 text-pretty">
                  Pick a preset or edit JS above, then click{' '}
                  <span className="font-medium text-slate-200">Run Code</span>.
                </p>
              ) : (
                output.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-md border px-2.5 py-1.5 ${
                      item.level === 'error'
                        ? 'border-red-500/30 bg-red-950/35 text-red-100'
                        : item.level === 'warn'
                          ? 'border-amber-500/30 bg-amber-950/30 text-amber-100'
                          : 'border-slate-800 bg-[#0B0F14] text-slate-200'
                    }`}
                  >
                    <span
                      className={`mr-2 font-semibold uppercase ${
                        item.level === 'error'
                          ? 'text-red-300'
                          : item.level === 'warn'
                            ? 'text-amber-300'
                            : 'text-slate-400'
                      }`}
                    >
                      [{item.level}]
                    </span>
                    <span className="break-words [overflow-wrap:anywhere]">
                      {item.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
