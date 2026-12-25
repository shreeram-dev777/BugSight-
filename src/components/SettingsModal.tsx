import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { maskApiKey } from '../services/settings';
import type { ApiKeyResolution } from '../types/bugsight';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKeyResolution: ApiKeyResolution;
  storedKey: string;
  isKeyRemembered?: boolean;
  onSaveKey: (key: string, rememberOnDevice: boolean) => void;
  onClearStoredKey: () => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  apiKeyResolution,
  storedKey,
  isKeyRemembered,
  onSaveKey,
  onClearStoredKey,
}: SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(storedKey);
  const [rememberOnDevice, setRememberOnDevice] = useState<boolean>(
    isKeyRemembered ?? apiKeyResolution.source === 'localStorage',
  );
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(storedKey);
      setRememberOnDevice(
        isKeyRemembered ?? apiKeyResolution.source === 'localStorage',
      );
      setShowKey(false);
    }
  }, [isOpen, storedKey, isKeyRemembered, apiKeyResolution.source]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSaveKey(draftKey, rememberOnDevice);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/10 bg-[#111720] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#161E29]">
              <KeyRound className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-sm font-semibold text-slate-100"
              >
                BugSight Settings
              </h2>
              <p className="text-xs text-slate-400">
                Configure Gemini API access for analysis
              </p>
            </div>
          </div>
          <button
            id="close-settings-btn"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-200 cursor-pointer"
            aria-label="Close settings modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Active key source status */}
          <div className="rounded-lg bg-[#0B0F14] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">Active Key Source</span>
              <span
                className={`font-mono font-medium ${
                  apiKeyResolution.source === 'none'
                    ? 'text-slate-300'
                    : 'text-emerald-300'
                }`}
              >
                {apiKeyResolution.source === 'sessionStorage' &&
                  'sessionStorage (tab only)'}
                {apiKeyResolution.source === 'localStorage' &&
                  'localStorage (remembered)'}
                {apiKeyResolution.source === 'env' && '.env (VITE_GEMINI_API_KEY)'}
                {apiKeyResolution.source === 'none' && 'Not configured'}
              </span>
            </div>
            {apiKeyResolution.source !== 'none' && (
              <p className="mt-1 font-mono text-xs text-slate-400">
                Resolved key: {maskApiKey(apiKeyResolution.key)}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="gemini-api-key-input"
              className="block text-xs font-medium text-slate-200"
            >
              Gemini API Key (clears when tab closes by default)
            </label>
            <div className="relative mt-1.5">
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-lg border border-white/15 bg-[#0B0F14] py-2 pr-10 pl-3 font-mono text-xs text-slate-100 placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
              />
              <button
                id="toggle-key-visibility"
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-300 hover:text-white cursor-pointer"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <label
              htmlFor="remember-key-checkbox"
              className="mt-3 flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none"
            >
              <input
                id="remember-key-checkbox"
                type="checkbox"
                checked={rememberOnDevice}
                onChange={(e) => setRememberOnDevice(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded border border-white/25 bg-[#0B0F14] accent-emerald-500 cursor-pointer"
              />
              <span>
                <span className="font-medium text-slate-100">
                  Remember key on this device
                </span>
                <span className="block text-slate-400">
                  Stores key in <code className="font-mono text-slate-300">localStorage</code>{' '}
                  across browser restarts instead of{' '}
                  <code className="font-mono text-slate-300">sessionStorage</code>.
                </span>
              </span>
            </label>

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-xs leading-relaxed text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p className="text-pretty">
                <span className="font-semibold text-slate-100">Security tip:</span>{' '}
                Restrict your Gemini API key in Google Cloud Console to HTTP
                Referrer{' '}
                <code className="font-mono text-emerald-300">
                  https://bugsight-ai.cloud.run/*
                </code>{' '}
                and limit it to the{' '}
                <span className="font-medium text-slate-100">
                  Generative Language API
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5">
            {storedKey ? (
              <button
                id="clear-stored-key-btn"
                type="button"
                onClick={() => {
                  onClearStoredKey();
                  setDraftKey('');
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Stored Key</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[34px] rounded-lg border border-white/15 bg-[#161E29] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1D2735] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="save-settings-btn"
                type="submit"
                className="min-h-[34px] rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-600 cursor-pointer"
              >
                Save Key
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
