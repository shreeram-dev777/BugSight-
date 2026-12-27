import { useState } from 'react';
import { Image as ImageIcon, ScrollText, Trash2 } from 'lucide-react';
import type { ActivityLogEntry, LogCategory } from '../types/bugsight';

interface ActivityLogPanelProps {
  logs: ActivityLogEntry[];
  onClearLogs: () => void;
}

const CATEGORY_BADGES: Record<LogCategory, string> = {
  analysis: 'border-amber-500/35 bg-amber-500/12 text-amber-200',
  capture: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200',
  sandbox: 'border-emerald-500/30 bg-slate-800 text-emerald-200',
  voice: 'border-slate-600 bg-slate-800 text-slate-200',
  system: 'border-slate-700 bg-slate-900 text-slate-300',
};

const FILTER_OPTIONS: Array<{ value: 'all' | LogCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'analysis', label: 'Analysis' },
  { value: 'capture', label: 'Capture' },
  { value: 'sandbox', label: 'Sandbox' },
  { value: 'voice', label: 'Voice' },
  { value: 'system', label: 'System' },
];

export function ActivityLogPanel({ logs, onClearLogs }: ActivityLogPanelProps) {
  const [filter, setFilter] = useState<'all' | LogCategory>('all');
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);

  const counts: Record<'all' | LogCategory, number> = {
    all: logs.length,
    analysis: 0,
    capture: 0,
    sandbox: 0,
    voice: 0,
    system: 0,
  };
  for (const entry of logs) {
    counts[entry.category] += 1;
  }

  const visibleLogs =
    filter === 'all' ? logs : logs.filter((entry) => entry.category === filter);

  return (
    <aside
      aria-labelledby="activity-log-heading"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#111720]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 shrink-0 text-emerald-400" />
          <h2
            id="activity-log-heading"
            className="whitespace-nowrap text-sm font-semibold text-slate-50"
          >
            Activity Log
          </h2>
          <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs tabular-nums text-slate-200">
            {logs.length}
          </span>
        </div>

        <button
          id="clear-log-btn"
          type="button"
          onClick={onClearLogs}
          disabled={logs.length === 0}
          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:text-slate-400 motion-reduce:transition-none cursor-pointer disabled:cursor-default"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>Clear</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1 border-b border-slate-800 px-4 py-2.5 sm:px-5">
        {FILTER_OPTIONS.map((opt) => {
          const count = counts[opt.value];
          const isActive = filter === opt.value;
          const isEmpty = count === 0;

          return (
            <button
              key={opt.value}
              id={`activity-filter-${opt.value}`}
              type="button"
              aria-pressed={isActive}
              data-count={count}
              data-empty={isEmpty ? 'true' : 'false'}
              onClick={() => setFilter(opt.value)}
              className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-md border px-2 py-1 text-xs tabular-nums transition-colors motion-reduce:transition-none cursor-pointer ${
                isActive
                  ? 'border-slate-700 bg-[#1B2636] font-semibold text-slate-50'
                  : isEmpty
                    ? 'border-transparent font-normal text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    : 'border-transparent font-medium text-slate-200 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              {opt.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Log Stream */}
      <div
        id="activity-log-list"
        className="max-h-[380px] min-h-[220px] flex-1 overflow-y-auto"
      >
        {visibleLogs.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center px-5 py-6 text-center">
            <p className="text-xs font-medium text-slate-200">
              {filter === 'all'
                ? 'No activity logged yet'
                : `No ${filter} entries logged yet`}
            </p>
            <p className="hanging-quote mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400 text-pretty">
              Click <span className="font-medium text-slate-200">Share Screen</span>{' '}
              and switch windows or scroll code (&gt;4% pixel change) to see{' '}
              <span className="font-mono mono-slashed slashed-zero text-emerald-300">
                &ldquo;Frame sent for analysis&rdquo;
              </span>{' '}
              appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {visibleLogs.map((entry) => {
              const isExpanded = expandedPreviewId === entry.id;
              const timeLabel = new Date(entry.timestamp).toLocaleTimeString([], {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });

              return (
                <div key={entry.id} className="min-w-0 px-4 py-3 sm:px-5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-xs font-medium uppercase ${CATEGORY_BADGES[entry.category]}`}
                    >
                      {entry.category}
                    </span>
                    <span className="font-mono mono-slashed slashed-zero text-xs tabular-nums text-slate-400">
                      {timeLabel}
                    </span>
                  </div>

                  <p className="mt-1.5 break-words text-xs font-medium text-slate-100">
                    {entry.message}
                  </p>

                  {entry.detail && (
                    <p className="mt-0.5 break-words font-mono mono-slashed slashed-zero text-xs text-slate-300 text-pretty [overflow-wrap:anywhere]">
                      {entry.detail}
                    </p>
                  )}

                  {entry.meta?.previewUrl && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPreviewId(isExpanded ? null : entry.id)
                        }
                        className="inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-300 transition-colors hover:text-emerald-200 motion-reduce:transition-none cursor-pointer"
                      >
                        <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {isExpanded ? 'Hide JPEG snapshot' : 'Inspect ~720p JPEG'}
                        </span>
                      </button>

                      {isExpanded && (
                        <img
                          src={entry.meta.previewUrl}
                          alt="Compressed frame sent for analysis"
                          width={320}
                          height={180}
                          className="mt-2 aspect-video max-h-36 w-full rounded border border-slate-800 bg-[#090D12] object-contain"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
