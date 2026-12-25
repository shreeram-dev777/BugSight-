import { Settings, Smartphone, Volume2, VolumeX } from 'lucide-react';
import type { ApiKeyResolution, EngineStatus } from '../types/bugsight';

interface HeaderProps {
  status: EngineStatus;
  cooldownMs: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  apiKeyResolution: ApiKeyResolution;
  isDisplayMediaSupported: boolean;
  isMobilePreview: boolean;
  onToggleMobilePreview: () => void;
}

const STATUS_STYLES: Record<
  EngineStatus,
  { label: string; pillClass: string; dotClass: string; pulse: boolean }
> = {
  idle: {
    label: 'Idle',
    pillClass: 'border-white/10 bg-slate-800/70 text-slate-300',
    dotClass: 'bg-slate-400',
    pulse: false,
  },
  watching: {
    label: 'Watching',
    pillClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    dotClass: 'bg-emerald-400',
    pulse: true,
  },
  cooldown: {
    label: 'Cooldown',
    pillClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dotClass: 'bg-amber-400',
    pulse: false,
  },
  analyzing: {
    label: 'Analyzing',
    pillClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    dotClass: 'bg-sky-400',
    pulse: true,
  },
};

export function Header({
  status,
  cooldownMs,
  isMuted,
  onToggleMute,
  onOpenSettings,
  apiKeyResolution,
  isDisplayMediaSupported,
  isMobilePreview,
  onToggleMobilePreview,
}: HeaderProps) {
  const statusConfig = STATUS_STYLES[status];
  const hasKey = apiKeyResolution.source !== 'none';
  const cooldownSeconds = (cooldownMs / 1000).toFixed(1);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0F14]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6">
        {/* Brand & Logo */}
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#121923]"
            aria-hidden="true"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M3 8V5.5C3 4.11929 4.11929 3 5.5 3H8M16 3H18.5C19.8807 3 21 4.11929 21 5.5V8M21 16V18.5C21 19.8807 19.8807 21 18.5 21H16M8 21H5.5C4.11929 21 3 19.8807 3 18.5V16"
                stroke="#34D399"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <path
                d="M6.5 12C8.1 9.4 9.95 8.2 12 8.2C14.05 8.2 15.9 9.4 17.5 12C15.9 14.6 14.05 15.8 12 15.8C9.95 15.8 8.1 14.6 6.5 12Z"
                stroke="#E2E8F0"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="2.1" fill="#34D399" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-50 sm:text-xl">
              BugSight
            </h1>
            <p className="hidden truncate text-xs text-slate-300 sm:block">
              Proactive AI coding companion
            </p>
          </div>
        </div>

        {/* Status Pill & Utility Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            id="status-pill"
            role="status"
            aria-live="polite"
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${statusConfig.pillClass}`}
          >
            <span className="relative flex h-2 w-2">
              {statusConfig.pulse && (
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${statusConfig.dotClass}`}
                />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${statusConfig.dotClass}`}
              />
            </span>
            <span>{statusConfig.label}</span>
            {status === 'cooldown' && cooldownMs > 0 && (
              <span className="font-mono text-xs tabular-nums">
                {cooldownSeconds}s
              </span>
            )}
          </div>

          {isDisplayMediaSupported && (
            <button
              id="toggle-mobile-preview"
              type="button"
              onClick={onToggleMobilePreview}
              aria-pressed={isMobilePreview}
              aria-label={
                isMobilePreview
                  ? 'Exit Mobile Preview'
                  : 'Preview Mobile Mode'
              }
              title="Toggle Mobile Fallback Mode preview on desktop"
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isMobilePreview
                  ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/20'
                  : 'border-white/15 bg-[#121923] text-slate-200 hover:border-white/25 hover:bg-[#192331] hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                {isMobilePreview ? 'Exit Mobile Preview' : 'Preview Mobile Mode'}
              </span>
            </button>
          )}

          <button
            id="toggle-voice-mute"
            type="button"
            onClick={onToggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? 'Unmute voice alerts' : 'Mute voice alerts'}
            title={isMuted ? 'Unmute voice alerts' : 'Mute voice alerts'}
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isMuted
                ? 'border-rose-500/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/20'
                : 'border-white/15 bg-[#121923] text-slate-200 hover:border-white/25 hover:bg-[#192331] hover:text-white'
            }`}
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span className="hidden sm:inline">
              {isMuted ? 'Voice Muted' : 'Voice On'}
            </span>
          </button>

          <button
            id="open-settings-btn"
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#121923] px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-white/25 hover:bg-[#192331] cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5 text-slate-300" />
            <span>Settings</span>
            <span
              className={`h-2 w-2 rounded-full ${
                hasKey ? 'bg-emerald-400' : 'bg-slate-400'
              }`}
              aria-label={hasKey ? 'API key configured' : 'API key not configured'}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
