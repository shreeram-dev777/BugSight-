import type { ApiKeyResolution } from '../types/bugsight';

export const GEMINI_API_KEY_STORAGE_KEY = 'bugsight_gemini_api_key';
export const VOICE_MUTED_STORAGE_KEY = 'bugsight_voice_muted';
export const INTRO_COLLAPSED_STORAGE_KEY = 'bugsight_intro_collapsed';

export function readEnvGeminiKey(): string | undefined {
  try {
    if (!import.meta.env?.DEV) return undefined;
    return import.meta.env?.VITE_GEMINI_API_KEY;
  } catch {
    return undefined;
  }
}

function readFromStorage(storage: Storage | undefined): string {
  if (!storage) return '';
  try {
    return storage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

function removeFromStorage(storage: Storage | undefined): void {
  if (!storage) return;
  try {
    storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isGeminiApiKeyRemembered(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(readFromStorage(window.localStorage));
}

export function getStoredGeminiApiKeySource():
  | 'sessionStorage'
  | 'localStorage'
  | 'none' {
  if (typeof window === 'undefined') return 'none';
  if (readFromStorage(window.sessionStorage)) {
    return 'sessionStorage';
  }
  if (readFromStorage(window.localStorage)) {
    return 'localStorage';
  }
  return 'none';
}

export function getStoredGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  return (
    readFromStorage(window.sessionStorage) ||
    readFromStorage(window.localStorage)
  );
}

export function saveGeminiApiKey(
  apiKey: string,
  rememberOnDevice: boolean = false,
): void {
  if (typeof window === 'undefined') return;
  const trimmed = apiKey.trim();
  if (!trimmed) {
    removeFromStorage(window.sessionStorage);
    removeFromStorage(window.localStorage);
    return;
  }

  try {
    if (rememberOnDevice) {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
      removeFromStorage(window.sessionStorage);
    } else {
      window.sessionStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
      removeFromStorage(window.localStorage);
    }
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

export function clearGeminiApiKey(): void {
  if (typeof window === 'undefined') return;
  removeFromStorage(window.sessionStorage);
  removeFromStorage(window.localStorage);
}

export function resolveGeminiApiKey(
  envKey: string | undefined = readEnvGeminiKey(),
): ApiKeyResolution {
  if (typeof window !== 'undefined') {
    const sessionKey = readFromStorage(window.sessionStorage);
    if (sessionKey) {
      return { key: sessionKey, source: 'sessionStorage' };
    }

    const localKey = readFromStorage(window.localStorage);
    if (localKey) {
      return { key: localKey, source: 'localStorage' };
    }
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
