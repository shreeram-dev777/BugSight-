import type { RefObject } from 'react';
import {
  Activity,
  AlertCircle,
  Monitor,
  Square,
  Timer,
  Video,
} from 'lucide-react';
import { CHANGE_THRESHOLD_PERCENT, COOLDOWN_MS } from '../engine/frameDiff';
import type { EngineStatus } from '../types/bugsight';

interface ScreenWatcherPanelProps {
  isWatching: boolean;
  status: EngineStatus;
  changePercent: number;
  cooldownMs: number;
  framesSampled: number;
  sourceResolution: string | null;
  lastPayloadMeta: {
    width: number;
    height: number;
    sizeKb: number;
  } | null;
  errorMessage: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  onStartWatching: () => void;
  onStopWatching: () => void;
  onDismissError: () => void;
}

export function ScreenWatcherPanel({
  isWatching,
  status,
  changePercent,
  cooldownMs,
  framesSampled,
  sourceResolution,
  lastPayloadMeta,
  errorMessage,
  videoRef,
  onStartWatching,
  onStopWatching,
  onDismissError,
}: ScreenWatcherPanelProps) {
  const isOverThreshold = changePercent > CHANGE_THRESHOLD_PERCENT;
  const clampedMeterWidth = Math.min(100, Math.max(0, changePercent));
  const cooldownProgress =
    cooldownMs > 0 ? Math.min(100, (cooldownMs / COOLDOWN_MS) * 100) : 0;

  return (
    <section
      aria-labelledby="screen-watcher-heading"
      className="rounded-xl border border-slate-800 bg-[#111720] p-4 sm:p-5"
    >
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 shrink-0 text-emerald-400" />
            <h2
              id="screen-watcher-heading"
              className="text-sm font-semibold text-slate-50"
            >
              Screen-Watching Engine
            </h2>
          </div>
          <p className="mt-1 font-mono mono-slashed slashed-zero text-xs text-slate-300 text-pretty">
            1 FPS capture · 64×36 diff · &gt;4% &amp; 4s cooldown · ~720p JPEG
          </p>
        </div>

        <button
          id="share-screen-btn"
          type="button"
          onClick={isWatching ? onStopWatching : onStartWatching}
          className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
            isWatching
              ? 'border border-red-500/45 bg-red-500/15 text-red-100 shadow-[0_6px_14px_-4px_rgba(127,29,29,0.5)] hover:bg-red-500/25'
              : 'bg-emerald-500 text-slate-950 shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)] hover:bg-emerald-400'
          }`}
        >
          {isWatching ? (
            <>
              <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
              <span>Stop Watching</span>
            </>
          ) : (
            <>
              <Monitor className="h-3.5 w-3.5 shrink-0" />
              <span>Share Screen</span>
            </>
          )}
        </button>
      </div>

      {/* Permission / Stream Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3.5 flex items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-100"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-300" />
            <span className="hanging-quote break-words">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/15 hover:text-white motion-reduce:transition-none cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live Preview Thumbnail + Unified Telemetry Readout */}
      <div className="mt-4 grid gap-3.5 sm:grid-cols-12 sm:items-stretch">
        {/* Live Preview Thumbnail */}
        <div className="min-w-0 sm:col-span-5">
          <div className="relative aspect-video min-h-[162px] w-full overflow-hidden rounded-lg bg-[#0B0F14] sm:h-full">
            <div
              aria-hidden={isWatching}
              className={`absolute inset-0 flex flex-col items-center justify-center p-4 text-center transition-opacity duration-200 motion-reduce:transition-none ${
                isWatching ? 'pointer-events-none opacity-0' : 'opacity-100'
              }`}
            >
              <Monitor className="h-6 w-6 text-slate-400" />
              <p className="mt-2 text-xs font-medium text-slate-200">
                No screen stream active
              </p>
              <p className="mt-1 text-xs text-slate-400 text-pretty">
                Share tab, VS Code, or terminal
              </p>
            </div>

            {/* Fade live video + overlapping HUD badges together at the parent container level */}
            <div
              className={`relative h-full w-full transition-opacity duration-200 motion-reduce:transition-none ${
                isWatching ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
            >
              <video
                ref={videoRef}
                muted
                playsInline
                className="h-full w-full object-contain"
              />
              <div className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded bg-slate-950/90 px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>LIVE · 1 FPS</span>
              </div>
              {sourceResolution && (
                <div className="absolute right-2 bottom-2 rounded bg-slate-950/90 px-2 py-0.5 font-mono mono-slashed slashed-zero text-xs text-slate-200">
                  {sourceResolution}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Change % Meter & Cooldown Readout */}
        <div className="flex min-w-0 flex-col justify-between rounded-lg bg-[#0B0F14] p-3.5 sm:col-span-7">
          {/* Change % Meter */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-200">
                <Activity className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">Change % (64×36 Diff)</span>
              </div>
              <span
                id="change-percent-value"
                className={`min-w-[5.5ch] shrink-0 text-right font-mono mono-slashed slashed-zero text-sm font-semibold tabular-nums ${
                  isOverThreshold ? 'text-emerald-300' : 'text-slate-100'
                }`}
              >
                {changePercent.toFixed(1)}%
              </span>
            </div>

            <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full w-full origin-left rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none ${
                  isOverThreshold ? 'bg-emerald-400' : 'bg-slate-400'
                }`}
                style={{ transform: `scaleX(${clampedMeterWidth / 100})` }}
              />
              {/* 4% Threshold Marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                style={{ left: `${CHANGE_THRESHOLD_PERCENT}%` }}
                title="4% Trigger Threshold"
              />
            </div>

            <div className="mt-2 flex items-center justify-between font-mono mono-slashed slashed-zero text-xs text-slate-400">
              <span>Trigger: &gt;4.0%</span>
              <span className="tabular-nums">Samples: {framesSampled}</span>
            </div>
          </div>

          {/* Cooldown Countdown & JPEG Payload Summary */}
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-slate-800">
            <div className="min-h-[42px] min-w-0 sm:pr-3">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>Cooldown</span>
                </span>
                <span
                  id="cooldown-value"
                  className={`min-w-[5ch] text-right font-mono mono-slashed slashed-zero text-xs font-semibold tabular-nums ${
                    cooldownMs > 0 ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {cooldownMs > 0
                    ? `${(cooldownMs / 1000).toFixed(1)}s`
                    : status === 'analyzing'
                      ? 'Busy'
                      : 'Ready'}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full w-full origin-left rounded-full bg-amber-400 transition-transform duration-150 ease-out motion-reduce:transition-none"
                  style={{ transform: `scaleX(${cooldownProgress / 100})` }}
                />
              </div>
            </div>

            <div className="min-h-[42px] min-w-0 sm:pl-3">
              <div className="text-xs font-medium text-slate-200">
                Last Frame Sent
              </div>
              <div className="mt-1.5 truncate font-mono mono-slashed slashed-zero text-xs text-slate-400">
                {lastPayloadMeta ? (
                  <span className="text-slate-200">
                    {lastPayloadMeta.width}×{lastPayloadMeta.height} ·{' '}
                    {lastPayloadMeta.sizeKb} KB
                  </span>
                ) : (
                  <span>Awaiting trigger</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
