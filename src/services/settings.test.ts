import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearGeminiApiKey,
  GEMINI_API_KEY_STORAGE_KEY,
  getStoredVoiceMuted,
  isGeminiApiKeyRemembered,
  maskApiKey,
  readEnvGeminiKey,
  resolveGeminiApiKey,
  saveGeminiApiKey,
  setStoredVoiceMuted,
} from './settings';

describe('settings service', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to sessionStorage so API key does not persist to localStorage unless opted in', () => {
    saveGeminiApiKey('session-key-123456');
    expect(window.sessionStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBe(
      'session-key-123456',
    );
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(isGeminiApiKeyRemembered()).toBe(false);

    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'session-key-123456',
      source: 'sessionStorage',
    });
  });

  it('stores in localStorage when rememberOnDevice is true and clears sessionStorage', () => {
    saveGeminiApiKey('session-old');
    saveGeminiApiKey('local-key-123456', true);
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBe(
      'local-key-123456',
    );
    expect(window.sessionStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(isGeminiApiKeyRemembered()).toBe(true);

    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'local-key-123456',
      source: 'localStorage',
    });
  });

  it('clears both sessionStorage and localStorage on clearGeminiApiKey()', () => {
    window.sessionStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, 'sess-1');
    window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, 'local-1');

    clearGeminiApiKey();

    expect(window.sessionStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)).toBeNull();
    expect(isGeminiApiKeyRemembered()).toBe(false);

    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'env-key-999999',
      source: 'env',
    });
  });

  it('gates readEnvGeminiKey() behind import.meta.env.DEV so production builds never expose bundled env keys', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_GEMINI_API_KEY', 'prod-env-should-not-expose');
    expect(readEnvGeminiKey()).toBeUndefined();
    expect(resolveGeminiApiKey()).toEqual({
      key: '',
      source: 'none',
    });

    vi.stubEnv('DEV', true);
    expect(readEnvGeminiKey()).toBe('prod-env-should-not-expose');
  });

  it('returns none when neither storage nor env key is present', () => {
    const resolved = resolveGeminiApiKey('');
    expect(resolved).toEqual({
      key: '',
      source: 'none',
    });
  });

  it('masks API keys safely for display', () => {
    expect(maskApiKey('')).toBe('Not configured');
    expect(maskApiKey('AIzaSy1234567890wxyz')).toBe('AIza••••wxyz');
  });

  it('persists voice mute preference in localStorage', () => {
    expect(getStoredVoiceMuted()).toBe(false);
    setStoredVoiceMuted(true);
    expect(getStoredVoiceMuted()).toBe(true);
    setStoredVoiceMuted(false);
    expect(getStoredVoiceMuted()).toBe(false);
  });
});
