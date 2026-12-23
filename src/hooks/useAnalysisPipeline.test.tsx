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
});
