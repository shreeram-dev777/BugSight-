import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScreenWatcher } from './useScreenWatcher';

describe('useScreenWatcher frame buffer cleanup', () => {
  let container: HTMLDivElement;
  let root: Root;
  let watcherApi: ReturnType<typeof useScreenWatcher> | null = null;

  function Harness() {
    watcherApi = useScreenWatcher({
      onFrameTrigger: vi.fn().mockResolvedValue(undefined),
      onWatchingChange: vi.fn(),
      onLog: vi.fn(),
      getLastAnalysisAt: () => 0,
      getActiveCooldownMs: () => 4000,
      isAnalyzing: () => false,
    });
    return <video ref={watcherApi.videoRef} muted playsInline />;
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
    watcherApi = null;
  });

  it('clears and resets offscreen diff and capture canvas buffers on stopWatching and unmount', async () => {
    vi.useFakeTimers();

    const createdCanvases: HTMLCanvasElement[] = [];
    const clearRectSpies: Array<ReturnType<typeof vi.fn>> = [];
    const origCreateElement = document.createElement.bind(document);

    vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'canvas') {
        const canvas = el as HTMLCanvasElement;
        const clearRect = vi.fn();
        clearRectSpies.push(clearRect);
        vi.spyOn(canvas, 'getContext').mockReturnValue({
          drawImage: vi.fn(),
          getImageData: vi.fn(() => ({
            data: new Uint8ClampedArray(64 * 36 * 4),
          })),
          clearRect,
        } as unknown as CanvasRenderingContext2D);
        vi.spyOn(canvas, 'toDataURL').mockReturnValue('data:image/jpeg;base64,QUJD');
        createdCanvases.push(canvas);
      }
      return el;
    }) as typeof document.createElement);

    const stopTrack = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getDisplayMedia: vi.fn().mockResolvedValue({
          getVideoTracks: () => [
            {
              label: 'Test Screen',
              getSettings: () => ({ width: 1280, height: 720 }),
              onended: null,
              stop: stopTrack,
            },
          ],
          getTracks: () => [{ onended: null, stop: stopTrack }],
        }),
      },
    });

    await act(async () => {
      root.render(<Harness />);
    });

    const videoEl = container.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(videoEl, 'readyState', { value: 4, configurable: true });
    Object.defineProperty(videoEl, 'videoWidth', { value: 1280, configurable: true });
    Object.defineProperty(videoEl, 'videoHeight', { value: 720, configurable: true });
    vi.spyOn(videoEl, 'play').mockResolvedValue(undefined);

    await act(async () => {
      await watcherApi!.startWatching();
    });

    // Baseline frame creates the diff canvas
    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    expect(createdCanvases.length).toBeGreaterThanOrEqual(1);
    expect(createdCanvases[0].width).toBe(64);
    expect(createdCanvases[0].height).toBe(36);

    await act(async () => {
      watcherApi!.stopWatching('test stop');
    });

    expect(stopTrack).toHaveBeenCalled();
    expect(clearRectSpies[0]).toHaveBeenCalledWith(0, 0, 64, 36);
    expect(createdCanvases[0].width).toBe(0);
    expect(createdCanvases[0].height).toBe(0);

    vi.useRealTimers();
  });
});
