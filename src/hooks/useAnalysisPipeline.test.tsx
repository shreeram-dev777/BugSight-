import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOLDOWN_MS } from '../engine/frameDiff';
import { saveGeminiApiKey } from '../services/settings';
import * as geminiVision from '../services/geminiVision';
import { useAnalysisPipeline } from './useAnalysisPipeline';

describe('useAnalysisPipeline cooldown QA behavior', () => {
  let container: HTMLDivElement;
  let root: Root;
  let latestPipeline: ReturnType<typeof useAnalysisPipeline> | null = null;

  function Harness() {
    latestPipeline = useAnalysisPipeline({ isMuted: true });
    return null;
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    container.remove();
    latestPipeline = null;
  });

  it('does not start cooldown when Gemini API key is missing and no API request was sent', async () => {
    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError('x.y', 'ReferenceError: x is not defined');
    });

    expect(latestPipeline!.apiError?.kind).toBe('missing_key');
    expect(latestPipeline!.status).toBe('idle');
    expect(latestPipeline!.cooldownMs).toBe(0);
    expect(latestPipeline!.getLastAnalysisAt()).toBe(0);

    await act(async () => {
      await latestPipeline!.analyzeCapturedFrame(
        {
          imageDataUrl: 'data:image/jpeg;base64,QUJD',
          width: 1280,
          height: 720,
          sizeKb: 10,
        },
        'photo',
      );
    });

    expect(latestPipeline!.status).toBe('idle');
    expect(latestPipeline!.cooldownMs).toBe(0);
  });

  it('uses a consistent 4-second cooldown when an API request fails (auth or rate limit)', async () => {
    saveGeminiApiKey('AIzaFakeKeyForTest');
    vi.spyOn(geminiVision, 'analyzeSandboxWithGemini').mockRejectedValue(
      new geminiVision.BugSightGeminiError({
        kind: 'invalid_key',
        title: 'Invalid or Unauthorized Gemini API Key',
        message: 'Gemini rejected your API key.',
        timestamp: Date.now(),
      }),
    );

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError('x.y', 'ReferenceError: x is not defined');
    });

    expect(latestPipeline!.apiError?.kind).toBe('invalid_key');
    expect(latestPipeline!.status).toBe('cooldown');
    expect(latestPipeline!.cooldownMs).toBe(COOLDOWN_MS);
    expect(latestPipeline!.getActiveCooldownMs()).toBe(4000);
  });

  it('logs explicit suppressed duplicate entry instead of "No error detected (quiet)" when a repeat bug occurs', async () => {
    vi.useFakeTimers();
    saveGeminiApiKey('AIzaFakeKeyForTest');
    const mockAnalyze = vi.spyOn(geminiVision, 'analyzeSandboxWithGemini');

    // Run 1: new bug detected
    mockAnalyze.mockResolvedValueOnce({
      status: 'bug',
      has_error: true,
      error_id: 'js-invalid-json-missing-mode-value',
      error_title: 'Invalid JSON Configuration String',
      voice_summary: 'Provide a string value for mode before calling JSON.parse.',
      root_cause: 'rawPayload is missing a value for "mode".',
      fixed_code:
        'async function loadConfig() {\n  const rawPayload = \'{ "port": 5173, "mode": "dev" }\';\n  const config = JSON.parse(rawPayload);\n  console.log("Port:", config.port);\n}\nloadConfig();',
      terminal_command: '',
    });

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError(
        'JSON.parse(raw)',
        "SyntaxError: Unexpected token '}'",
      );
    });

    expect(latestPipeline!.alerts).toHaveLength(1);
    expect(latestPipeline!.lastOutcome).toMatchObject({
      status: 'detected',
      bugId: 'js-invalid-json-missing-mode-value',
      source: 'sandbox',
    });

    // Advance past 4s cooldown
    await act(async () => {
      vi.advanceTimersByTime(COOLDOWN_MS + 50);
    });

    // Run 2: Gemini reports suppressed repeat
    mockAnalyze.mockResolvedValueOnce({
      status: 'suppressed',
      has_error: true,
      error_id: 'js-invalid-json-missing-mode-value',
      error_title: 'Invalid JSON Configuration String',
      voice_summary: '',
      root_cause: '',
      fixed_code: '',
      terminal_command: '',
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError(
        'JSON.parse(raw)',
        "SyntaxError: Unexpected token '}'",
      );
    });

    expect(latestPipeline!.alerts).toHaveLength(1);
    expect(latestPipeline!.lastOutcome).toEqual({
      status: 'suppressed',
      bugId: 'js-invalid-json-missing-mode-value',
      title: 'Invalid JSON Configuration String',
      source: 'sandbox',
    });

    const messages = latestPipeline!.logs.map((entry) => entry.message);
    expect(messages).toContain(
      'Suppressed duplicate alert (js-invalid-json-missing-mode-value) — Source: sandbox',
    );
    expect(messages).not.toContain('No error detected (quiet)');

    // Advance past cooldown again: even if Gemini accidentally returns quiet on identical sandbox error, treat as suppressed
    await act(async () => {
      vi.advanceTimersByTime(COOLDOWN_MS + 50);
    });

    mockAnalyze.mockResolvedValueOnce({
      status: 'quiet',
      has_error: false,
      error_id: '',
      error_title: '',
      voice_summary: '',
      root_cause: '',
      fixed_code: '',
      terminal_command: '',
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError(
        'JSON.parse(raw)',
        "SyntaxError: Unexpected token '}'",
      );
    });

    expect(latestPipeline!.lastOutcome?.status).toBe('suppressed');
    expect(
      latestPipeline!.logs.filter(
        (entry) => entry.message === 'No error detected (quiet)',
      ),
    ).toHaveLength(0);

    vi.useRealTimers();
  });

  it('logs "No error detected (quiet)" strictly when no bug is visible', async () => {
    saveGeminiApiKey('AIzaFakeKeyForTest');
    vi.spyOn(geminiVision, 'analyzeFrameWithGemini').mockResolvedValueOnce({
      status: 'quiet',
      has_error: false,
      error_id: '',
      error_title: '',
      voice_summary: '',
      root_cause: '',
      fixed_code: '',
      terminal_command: '',
    });

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latestPipeline!.analyzeCapturedFrame(
        {
          imageDataUrl: 'data:image/jpeg;base64,QUJD',
          width: 1280,
          height: 720,
          sizeKb: 12,
        },
        'photo',
      );
    });

    expect(latestPipeline!.lastOutcome).toEqual({
      status: 'quiet',
      source: 'photo',
    });
    expect(latestPipeline!.logs[0]).toMatchObject({
      category: 'analysis',
      message: 'No error detected (quiet)',
      detail: 'Source: photo',
    });
  });

  it('blocks Verified Fixed! if alert fixed_code is a single-line // comment no-op', async () => {
    saveGeminiApiKey('AIzaFakeKeyForTest');
    vi.spyOn(geminiVision, 'analyzeSandboxWithGemini').mockResolvedValueOnce({
      status: 'bug',
      has_error: true,
      error_id: 'js-invalid-json-missing-mode-value',
      error_title: 'Invalid JSON Configuration String',
      voice_summary: 'Fix JSON payload.',
      root_cause: 'Missing mode value.',
      fixed_code:
        '// Async JSON Parse Error async function loadConfig() { console.log("Port:", 5173); } loadConfig();',
      terminal_command: '',
    });

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      await latestPipeline!.analyzeSandboxError(
        'JSON.parse(raw)',
        "SyntaxError: Unexpected token '}'",
      );
    });

    const alertId = latestPipeline!.alerts[0].id;
    await act(async () => {
      latestPipeline!.markFixVerified(alertId, true);
    });

    expect(latestPipeline!.alerts[0].verifiedFixed).toBe(false);
    expect(latestPipeline!.alerts[0].fixValidationError).toBe(
      'Invalid fix format received from Gemini — please retry',
    );
    expect(latestPipeline!.toasts[0]).toMatchObject({
      tone: 'warning',
      text: 'Invalid fix format received from Gemini — please retry',
    });
  });
});
