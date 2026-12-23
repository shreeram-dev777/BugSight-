import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearGeminiApiKey,
  getStoredVoiceMuted,
  maskApiKey,
  resolveGeminiApiKey,
  saveGeminiApiKey,
  setStoredVoiceMuted,
} from './settings';

describe('settings service', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('prefers localStorage API key over VITE_GEMINI_API_KEY env fallback', () => {
    saveGeminiApiKey('local-key-123456');
    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'local-key-123456',
      source: 'localStorage',
    });
  });

  it('falls back to VITE_GEMINI_API_KEY when localStorage is empty', () => {
    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'env-key-999999',
      source: 'env',
    });
  });

  it('returns none when neither localStorage nor env key is present', () => {
    const resolved = resolveGeminiApiKey('');
    expect(resolved).toEqual({
      key: '',
      source: 'none',
    });
  });

  it('clears stored key and reverts to env fallback', () => {
    saveGeminiApiKey('local-key-123456');
    clearGeminiApiKey();
    const resolved = resolveGeminiApiKey('env-key-999999');
    expect(resolved).toEqual({
      key: 'env-key-999999',
      source: 'env',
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
