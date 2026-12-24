import type { ApiKeyResolution } from '../types/bugsight';

export const GEMINI_API_KEY_STORAGE_KEY = 'bugsight_gemini_api_key';
export const VOICE_MUTED_STORAGE_KEY = 'bugsight_voice_muted';
export const INTRO_COLLAPSED_STORAGE_KEY = 'bugsight_intro_collapsed';

function readEnvGeminiKey(): string | undefined {
  try {
    return import.meta.env?.VITE_GEMINI_API_KEY;
  } catch {
    return undefined;
  }
}

export function getStoredGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

export function clearGeminiApiKey(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function resolveGeminiApiKey(
  envKey: string | undefined = readEnvGeminiKey(),
): ApiKeyResolution {
  const stored = getStoredGeminiApiKey();
  if (stored) {
    return { key: stored, source: 'localStorage' };
  }

  const normalizedEnv = envKey?.trim() ?? '';
  if (normalizedEnv) {
    return { key: normalizedEnv, source: 'env' };
  }

  return { key: '', source: 'none' };
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return 'Not configured';
  if (trimmed.length <= 8) return `${trimmed.slice(0, 2)}••••`;
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function getStoredVoiceMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(VOICE_MUTED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setStoredVoiceMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_MUTED_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage errors
  }
}

export function getStoredIntroCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INTRO_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setStoredIntroCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTRO_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Ignore storage errors
  }
}
