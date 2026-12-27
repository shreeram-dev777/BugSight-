import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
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

function validateGeminiKeyInput(rawKey: string): string | null {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return 'Enter your Gemini API key before saving, or use Clear Stored Key below to remove an existing key.';
  }
  if (/\s/.test(trimmed)) {
    return 'API keys cannot contain spaces or line breaks. Copy only the raw key from Google AI Studio and try again.';
  }
  if (!/^AIza[0-9A-Za-z_-]{8,}$/.test(trimmed)) {
    return 'That does not look like a valid Gemini API key. Paste a key starting with "AIza" from Google AI Studio (not a URL or shell command).';
  }
  return null;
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
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(storedKey);
      setRememberOnDevice(
        isKeyRemembered ?? apiKeyResolution.source === 'localStorage',
      );
      setShowKey(false);
      setValidationError(null);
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
    const errorMessage = validateGeminiKeyInput(draftKey);
    if (errorMessage) {
      setValidationError(errorMessage);
      return;
    }
    setValidationError(null);
    onSaveKey(draftKey, rememberOnDevice);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111720] p-5 shadow-[0_24px_60px_-15px_rgba(2,6,23,0.92)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-[#161E29]">
              <KeyRound className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-sm font-semibold text-slate-50"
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
            className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 motion-reduce:transition-none cursor-pointer"
            aria-label="Close settings modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {/* Active key source status */}
          <div className="rounded-lg bg-[#0B0F14] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">Active Key Source</span>
              <span
                className={`font-mono mono-slashed slashed-zero font-medium ${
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
              <p
                id="resolved-masked-key"
                className="mt-1 font-mono mono-slashed slashed-zero text-xs text-slate-300"
              >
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
                onChange={(e) => {
                  setDraftKey(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(validationError)}
                aria-describedby={
                  validationError ? 'gemini-api-key-error' : undefined
                }
                className={`w-full rounded-lg border bg-[#0B0F14] py-2 pr-10 pl-3 font-mono mono-slashed slashed-zero text-xs text-slate-100 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  validationError
                    ? 'border-red-500/75 focus:border-red-400 focus-visible:outline-red-400'
                    : 'border-slate-700 focus:border-emerald-400 focus-visible:outline-emerald-400'
                }`}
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

            {validationError && (
              <div
                id="gemini-api-key-error"
                role="alert"
                className="mt-2 flex items-start gap-2 rounded-lg bg-red-950/35 px-3 py-2 text-xs leading-relaxed text-red-100"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-300" />
                <p className="min-w-0 text-pretty">{validationError}</p>
              </div>
            )}

            <label
              htmlFor="remember-key-checkbox"
              className="mt-3 flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none"
            >
              <input
                id="remember-key-checkbox"
                type="checkbox"
                checked={rememberOnDevice}
                onChange={(e) => setRememberOnDevice(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border border-slate-600 bg-[#0B0F14] accent-emerald-500 cursor-pointer"
              />
              <span>
                <span className="font-medium text-slate-100">
                  Remember key on this device
                </span>
                <span className="block text-slate-400">
                  Stores key in{' '}
                  <code className="font-mono mono-slashed slashed-zero text-slate-300">
                    localStorage
                  </code>{' '}
                  across browser restarts instead of{' '}
                  <code className="font-mono mono-slashed slashed-zero text-slate-300">
                    sessionStorage
                  </code>
                  .
                </span>
              </span>
            </label>

            <div className="mt-3 flex items-start gap-2 rounded-lg bg-emerald-950/20 px-3 py-2.5 text-xs leading-relaxed text-slate-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p className="hanging-quote min-w-0 text-pretty">
                <span className="font-semibold text-slate-50">Security tip:</span>{' '}
                Restrict your Gemini API key in Google Cloud Console to HTTP
                Referrer{' '}
                <code className="font-mono mono-slashed slashed-zero text-emerald-300">
                  https://bugsight-ai.cloud.run/*
                </code>{' '}
                and limit it to the{' '}
                <span className="font-medium text-slate-50">
                  Generative Language API
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5">
            {storedKey ? (
              <button
                id="clear-stored-key-btn"
                type="button"
                onClick={() => {
                  onClearStoredKey();
                  setDraftKey('');
                  setValidationError(null);
                }}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-100 transition-colors hover:bg-red-500/25 motion-reduce:transition-none cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span>Clear Stored Key</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-slate-700 bg-[#161E29] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-white motion-reduce:transition-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="save-settings-btn"
                type="submit"
                className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-[0_6px_14px_-4px_rgba(6,78,59,0.55)] transition-colors hover:bg-emerald-400 motion-reduce:transition-none cursor-pointer"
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
