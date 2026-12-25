import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DIFF_HEIGHT,
  DIFF_WIDTH,
  computePixelDiffPercent,
  shouldTriggerAnalysis,
} from '../engine/frameDiff';
import { captureCompressedJpegFromSource } from '../engine/imageCapture';
import type { CompressedFrame, LogCategory } from '../types/bugsight';

export interface UseScreenWatcherOptions {
  onFrameTrigger: (
    frame: CompressedFrame,
    source: 'screen',
    changePercent: number,
  ) => Promise<void>;
  onWatchingChange: (watching: boolean) => void;
  onLog: (category: LogCategory, message: string, detail?: string) => void;
  getLastAnalysisAt: () => number;
  getActiveCooldownMs: () => number;
  isAnalyzing: () => boolean;
}

export function detectDisplayMediaSupport(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  );
}

export function useScreenWatcher({
  onFrameTrigger,
  onWatchingChange,
  onLog,
  getLastAnalysisAt,
  getActiveCooldownMs,
  isAnalyzing,
}: UseScreenWatcherOptions) {
  const isDisplayMediaSupported = detectDisplayMediaSupport();

  const [isWatching, setIsWatching] = useState(false);
  const [changePercent, setChangePercent] = useState(0);
  const [framesSampled, setFramesSampled] = useState(0);
  const [sourceResolution, setSourceResolution] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<number | null>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previousPixelsRef = useRef<Uint8ClampedArray | null>(null);
  const isWatchingRef = useRef(false);

  const callbacksRef = useRef({
    onFrameTrigger,
    onWatchingChange,
    onLog,
    getLastAnalysisAt,
    getActiveCooldownMs,
    isAnalyzing,
  });

  useEffect(() => {
    callbacksRef.current = {
      onFrameTrigger,
      onWatchingChange,
      onLog,
      getLastAnalysisAt,
      getActiveCooldownMs,
      isAnalyzing,
    };
  }, [
    onFrameTrigger,
    onWatchingChange,
    onLog,
    getLastAnalysisAt,
    getActiveCooldownMs,
    isAnalyzing,
  ]);

  const releaseOffscreenCanvases = useCallback(() => {
    const clearCanvas = (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      canvas.width = 0;
      canvas.height = 0;
    };

    clearCanvas(diffCanvasRef.current);
    diffCanvasRef.current = null;
    clearCanvas(captureCanvasRef.current);
    captureCanvasRef.current = null;
    previousPixelsRef.current = null;
  }, []);

  const stopWatching = useCallback(
    (reason?: string) => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.onended = null;
          track.stop();
        }
        streamRef.current = null;
      }

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      const wasWatching = isWatchingRef.current;
      isWatchingRef.current = false;
      releaseOffscreenCanvases();
      setIsWatching(false);
      setChangePercent(0);
      setSourceResolution(null);
      callbacksRef.current.onWatchingChange(false);

      if (wasWatching) {
        callbacksRef.current.onLog(
          'capture',
          'Stopped screen watching',
          reason ?? 'Stream tracks released',
        );
      }
    },
    [releaseOffscreenCanvases],
  );

  const sampleFrame = useCallback(() => {
    if (!isWatchingRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    if (!diffCanvasRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = DIFF_WIDTH;
      canvas.height = DIFF_HEIGHT;
      diffCanvasRef.current = canvas;
    }

    const diffCanvas = diffCanvasRef.current;
    const diffCtx = diffCanvas.getContext('2d', { willReadFrequently: true });
    if (!diffCtx) return;

    diffCtx.drawImage(video, 0, 0, DIFF_WIDTH, DIFF_HEIGHT);
    const currentImageData = diffCtx.getImageData(0, 0, DIFF_WIDTH, DIFF_HEIGHT).data;

    setFramesSampled((n) => n + 1);
    setSourceResolution(`${video.videoWidth}×${video.videoHeight}`);

    // First frame establishes baseline without firing an immediate false diff
    if (!previousPixelsRef.current) {
      previousPixelsRef.current = new Uint8ClampedArray(currentImageData);
      setChangePercent(0);
      return;
    }

    const diff = computePixelDiffPercent(previousPixelsRef.current, currentImageData);
    previousPixelsRef.current = new Uint8ClampedArray(currentImageData);
    setChangePercent(diff);

    const now = Date.now();
    const shouldFire = shouldTriggerAnalysis({
      changePercent: diff,
      lastAnalysisAt: callbacksRef.current.getLastAnalysisAt(),
      now,
      isAnalyzing: callbacksRef.current.isAnalyzing(),
      cooldownMs: callbacksRef.current.getActiveCooldownMs(),
    });

    if (shouldFire) {
      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement('canvas');
      }

      try {
        const compressed = captureCompressedJpegFromSource(
          video,
          video.videoWidth,
          video.videoHeight,
          captureCanvasRef.current,
        );
        void callbacksRef.current.onFrameTrigger(compressed, 'screen', diff);
      } catch (err) {
        callbacksRef.current.onLog(
          'capture',
          'Frame compression skipped',
          err instanceof Error ? err.message : 'Unable to encode frame',
        );
      }
    }
  }, []);

  const startWatching = useCallback(async () => {
    if (!isDisplayMediaSupported) {
      setErrorMessage('Live screen capture is unavailable in this browser.');
      return;
    }

    setErrorMessage(null);

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 2, max: 15 },
        },
        audio: false,
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        throw new Error('No video track was returned by getDisplayMedia.');
      }

      streamRef.current = stream;
      previousPixelsRef.current = null;
      setFramesSampled(0);
      setChangePercent(0);

      videoTrack.onended = () => {
        stopWatching('Browser share session ended');
      };

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          setSourceResolution(`${video.videoWidth}×${video.videoHeight}`);
        }
      }

      isWatchingRef.current = true;
      setIsWatching(true);
      callbacksRef.current.onWatchingChange(true);

      const settings = videoTrack.getSettings();
      const label = videoTrack.label || 'Shared surface';
      const dims =
        settings.width && settings.height ? ` (${settings.width}×${settings.height})` : '';

      callbacksRef.current.onLog(
        'capture',
        'Started 1 FPS screen watching',
        `${label}${dims} · 64×36 diff grid · >4% threshold`,
      );

      // Capture baseline immediately once metadata is ready, then tick every 1000ms (1 FPS)
      window.setTimeout(sampleFrame, 120);
      intervalRef.current = window.setInterval(sampleFrame, 1000);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Screen share permission was cancelled or denied.'
          : err instanceof Error
            ? err.message
            : 'Unable to start screen capture.';

      setErrorMessage(message);
      callbacksRef.current.onLog('capture', 'Screen share not started', message);
      stopWatching();
    }
  }, [isDisplayMediaSupported, sampleFrame, stopWatching]);

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.onended = null;
          track.stop();
        }
        streamRef.current = null;
      }
      releaseOffscreenCanvases();
    };
  }, [releaseOffscreenCanvases]);

  return {
    isDisplayMediaSupported,
    isWatching,
    changePercent,
    framesSampled,
    sourceResolution,
    errorMessage,
    videoRef,
    startWatching,
    stopWatching,
    clearError: () => setErrorMessage(null),
  };
}
