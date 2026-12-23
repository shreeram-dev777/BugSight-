import { useCallback, useEffect, useRef, useState } from 'react';
import { COOLDOWN_MS, getCooldownRemainingMs } from '../engine/frameDiff';
import {
  BugSightGeminiError,
  analyzeFrameWithGemini,
  analyzeSandboxWithGemini,
  classifyGeminiError,
  isNewBugError,
  pushRecentError,
} from '../services/geminiVision';
import { resolveGeminiApiKey } from '../services/settings';
import { speakAlert, stopSpeaking } from '../services/voiceAlert';
import { copyTextToClipboard } from '../utils/clipboard';
import type {
  ActivityLogEntry,
  AnalysisSource,
  ApiBannerError,
  BugAlert,
  CompressedFrame,
  EngineStatus,
  GeminiBugAnalysis,
  LogCategory,
  RecentErrorContext,
  ToastMessage,
} from '../types/bugsight';

const RATE_LIMIT_BACKOFF_MS = 15_000;
const AUTH_ERROR_BACKOFF_MS = 10_000;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export interface UseAnalysisPipelineOptions {
  isMuted: boolean;
}

export function useAnalysisPipeline({ isMuted }: UseAnalysisPipelineOptions) {
  const [status, setStatus] = useState<EngineStatus>('idle');
  const [cooldownMs, setCooldownMs] = useState<number>(0);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [alerts, setAlerts] = useState<BugAlert[]>([]);
  const [recentErrors, setRecentErrors] = useState<RecentErrorContext[]>([]);
  const [apiError, setApiError] = useState<ApiBannerError | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastPayloadMeta, setLastPayloadMeta] = useState<{
    width: number;
    height: number;
    sizeKb: number;
    source: AnalysisSource;
  } | null>(null);

  const isScreenWatchingRef = useRef(false);
  const isSandboxWatchingRef = useRef(false);
  const isAnalyzingRef = useRef(false);
  const lastAnalysisAtRef = useRef(0);
  const cooldownDurationRef = useRef(COOLDOWN_MS);
  const cooldownTimerRef = useRef<number | null>(null);
  const recentErrorsRef = useRef<RecentErrorContext[]>([]);
  const isMutedRef = useRef(isMuted);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted) {
      stopSpeaking();
    }
  }, [isMuted]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (
      text: string,
      detail?: string,
      tone: ToastMessage['tone'] = 'success',
    ) => {
      const id = createId();
      setToasts((prev) => [...prev.slice(-2), { id, text, detail, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2600);
    },
    [],
  );

  const appendLog = useCallback(
    (
      category: LogCategory,
      message: string,
      detail?: string,
      meta?: ActivityLogEntry['meta'],
    ) => {
      const entry: ActivityLogEntry = {
        id: createId(),
        timestamp: Date.now(),
        category,
        message,
        detail,
        meta,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 150));
    },
    [],
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const clearApiError = useCallback(() => {
    setApiError(null);
  }, []);

  const clearCooldownTimer = useCallback(() => {
    if (cooldownTimerRef.current !== null) {
      window.clearInterval(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
  }, []);

  const syncIdleOrWatchingStatus = useCallback(() => {
    if (isAnalyzingRef.current) {
      setStatus('analyzing');
      return;
    }
    const remaining = getCooldownRemainingMs(
      lastAnalysisAtRef.current,
      Date.now(),
      cooldownDurationRef.current,
    );
    if (remaining > 0) {
      setCooldownMs(remaining);
      setStatus('cooldown');
      return;
    }
    setCooldownMs(0);
    if (isScreenWatchingRef.current || isSandboxWatchingRef.current) {
      setStatus('watching');
    } else {
      setStatus('idle');
    }
  }, []);

  const startCooldownCountdown = useCallback(
    (durationMs: number = COOLDOWN_MS) => {
      clearCooldownTimer();
      cooldownDurationRef.current = durationMs;
      lastAnalysisAtRef.current = Date.now();
      setCooldownMs(durationMs);
      setStatus('cooldown');

      cooldownTimerRef.current = window.setInterval(() => {
        const remaining = getCooldownRemainingMs(
          lastAnalysisAtRef.current,
          Date.now(),
          cooldownDurationRef.current,
        );
        setCooldownMs(remaining);
        if (remaining <= 0) {
          clearCooldownTimer();
          cooldownDurationRef.current = COOLDOWN_MS;
          if (!isAnalyzingRef.current) {
            setStatus(
              isScreenWatchingRef.current || isSandboxWatchingRef.current
                ? 'watching'
                : 'idle',
            );
          }
        }
      }, 100);
    },
    [clearCooldownTimer],
  );

  useEffect(() => {
    return () => {
      clearCooldownTimer();
    };
  }, [clearCooldownTimer]);

  const setScreenWatchingActive = useCallback(
    (active: boolean) => {
      isScreenWatchingRef.current = active;
      if (!active) {
        isAnalyzingRef.current = false;
        if (!isSandboxWatchingRef.current) {
          clearCooldownTimer();
          lastAnalysisAtRef.current = 0;
          cooldownDurationRef.current = COOLDOWN_MS;
          setCooldownMs(0);
        }
      }
      syncIdleOrWatchingStatus();
    },
    [clearCooldownTimer, syncIdleOrWatchingStatus],
  );

  const setSandboxWatchingActive = useCallback(
    (active: boolean) => {
      isSandboxWatchingRef.current = active;
      syncIdleOrWatchingStatus();
    },
    [syncIdleOrWatchingStatus],
  );

  const emitVoiceAlert = useCallback(
    (spokenText: string) => {
      if (!spokenText.trim()) return;
      const outcome = speakAlert(spokenText, isMutedRef.current);
      if (outcome === 'spoken') {
        appendLog('voice', 'Voice alert spoken', spokenText);
      } else if (outcome === 'muted') {
        appendLog('voice', 'Voice alert muted', spokenText);
      } else {
        appendLog('voice', 'Voice synthesis unavailable in this browser');
      }
    },
    [appendLog],
  );

  const handleAnalysisSuccess = useCallback(
    (
      analysis: GeminiBugAnalysis,
      source: AnalysisSource,
      meta: BugAlert['meta'],
      previewUrl?: string,
    ) => {
      setApiError(null);

      if (!analysis.has_error) {
        appendLog(
          'analysis',
          'No error detected (quiet)',
          `Source: ${source}`,
        );
        return;
      }

      if (!isNewBugError(analysis, recentErrorsRef.current)) {
        appendLog(
          'analysis',
          `Duplicate bug suppressed (${analysis.error_id})`,
          analysis.error_title,
        );
        return;
      }

      const nextRecent = pushRecentError(recentErrorsRef.current, {
        error_id: analysis.error_id,
        error_title: analysis.error_title,
      });
      recentErrorsRef.current = nextRecent;
      setRecentErrors(nextRecent);

      const newAlert: BugAlert = {
        ...analysis,
        id: createId(),
        source,
        timestamp: Date.now(),
        approvedCode: false,
        approvedCommand: false,
        appliedFix: false,
        verifiedFixed: false,
        previewUrl,
        meta,
      };

      setAlerts((prev) => [newAlert, ...prev].slice(0, 50));
      appendLog(
        'analysis',
        `Bug alert: ${analysis.error_title}`,
        `${analysis.error_id} · ${analysis.voice_summary}`,
      );
      emitVoiceAlert(analysis.voice_summary);
    },
    [appendLog, emitVoiceAlert],
  );

  const handleAnalysisFailure = useCallback(
    (error: unknown): number => {
      const banner =
        error instanceof BugSightGeminiError
          ? error.banner
          : classifyGeminiError(error);
      setApiError(banner);
      appendLog('system', banner.title, banner.message);

      if (banner.kind === 'rate_limit') {
        return RATE_LIMIT_BACKOFF_MS;
      }
      if (banner.kind === 'invalid_key' || banner.kind === 'missing_key') {
        return AUTH_ERROR_BACKOFF_MS;
      }
      return COOLDOWN_MS;
    },
    [appendLog],
  );

  const analyzeCapturedFrame = useCallback(
    async (
      frame: CompressedFrame,
      source: 'screen' | 'photo',
      changePercent?: number,
    ) => {
      if (isAnalyzingRef.current) return;

      const resolvedKey = resolveGeminiApiKey();
      if (!resolvedKey.key) {
        const nextCooldown = handleAnalysisFailure(
          new BugSightGeminiError({
            kind: 'missing_key',
            title: 'Gemini API Key Required',
            message:
              'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to analyze frames.',
            timestamp: Date.now(),
          }),
        );
        startCooldownCountdown(nextCooldown);
        return;
      }

      isAnalyzingRef.current = true;
      setStatus('analyzing');
      setLastPayloadMeta({
        width: frame.width,
        height: frame.height,
        sizeKb: frame.sizeKb,
        source,
      });

      const detailParts = [
        source === 'screen' && typeof changePercent === 'number'
          ? `${changePercent.toFixed(1)}% diff (> 4%)`
          : 'Manual photo upload',
        `${frame.width}×${frame.height} JPEG`,
        `${frame.sizeKb} KB`,
      ];

      appendLog('analysis', 'Frame sent for analysis', detailParts.join(' · '), {
        changePercent,
        width: frame.width,
        height: frame.height,
        sizeKb: frame.sizeKb,
        source,
        previewUrl: frame.imageDataUrl,
      });

      try {
        const analysis = await analyzeFrameWithGemini({
          apiKey: resolvedKey.key,
          imageDataUrl: frame.imageDataUrl,
          source,
          recentErrors: recentErrorsRef.current,
          changePercent,
        });

        if (
          source === 'screen' &&
          !isScreenWatchingRef.current &&
          !isSandboxWatchingRef.current
        ) {
          isAnalyzingRef.current = false;
          setStatus('idle');
          return;
        }

        isAnalyzingRef.current = false;
        handleAnalysisSuccess(
          analysis,
          source,
          {
            width: frame.width,
            height: frame.height,
            sizeKb: frame.sizeKb,
            changePercent,
          },
          frame.imageDataUrl,
        );
        startCooldownCountdown(COOLDOWN_MS);
      } catch (err) {
        isAnalyzingRef.current = false;
        const backoffMs = handleAnalysisFailure(err);
        startCooldownCountdown(backoffMs);
      }
    },
    [
      appendLog,
      handleAnalysisFailure,
      handleAnalysisSuccess,
      startCooldownCountdown,
    ],
  );

  const analyzeSandboxError = useCallback(
    async (code: string, errorMessage: string, stack?: string) => {
      if (isAnalyzingRef.current) return;
      const remaining = getCooldownRemainingMs(
        lastAnalysisAtRef.current,
        Date.now(),
        cooldownDurationRef.current,
      );
      if (remaining > 0) {
        appendLog(
          'sandbox',
          'Sandbox error skipped during cooldown',
          `${errorMessage} (${(remaining / 1000).toFixed(1)}s remaining)`,
        );
        return;
      }

      const resolvedKey = resolveGeminiApiKey();
      if (!resolvedKey.key) {
        const nextCooldown = handleAnalysisFailure(
          new BugSightGeminiError({
            kind: 'missing_key',
            title: 'Gemini API Key Required',
            message:
              'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to diagnose sandbox errors.',
            timestamp: Date.now(),
          }),
        );
        startCooldownCountdown(nextCooldown);
        return;
      }

      isAnalyzingRef.current = true;
      setStatus('analyzing');
      appendLog('analysis', 'Sandbox error sent for analysis', errorMessage, {
        source: 'sandbox',
      });

      try {
        const analysis = await analyzeSandboxWithGemini({
          apiKey: resolvedKey.key,
          code,
          errorMessage,
          stack,
          recentErrors: recentErrorsRef.current,
        });

        isAnalyzingRef.current = false;
        handleAnalysisSuccess(analysis, 'sandbox', {
          sandboxError: errorMessage,
        });
        startCooldownCountdown(COOLDOWN_MS);
      } catch (err) {
        isAnalyzingRef.current = false;
        const backoffMs = handleAnalysisFailure(err);
        startCooldownCountdown(backoffMs);
      }
    },
    [
      appendLog,
      handleAnalysisFailure,
      handleAnalysisSuccess,
      startCooldownCountdown,
    ],
  );

  const copyCodeSnippet = useCallback(
    async (alert: BugAlert) => {
      if (!alert.fixed_code) return false;
      const copied = await copyTextToClipboard(alert.fixed_code);
      if (copied) {
        setAlerts((prev) =>
          prev.map((item) =>
            item.id === alert.id ? { ...item, approvedCode: true } : item,
          ),
        );
        showToast('Copied!', `Code fix for "${alert.error_title}" copied`, 'success');
        appendLog('system', 'Approved & copied fixed code', alert.error_title);
        return true;
      }
      showToast('Copy failed', 'Unable to access clipboard automatically', 'error');
      appendLog(
        'system',
        'Clipboard copy unavailable',
        'Select and copy the fixed code manually',
      );
      return false;
    },
    [appendLog, showToast],
  );

  const copyTerminalCommand = useCallback(
    async (alert: BugAlert) => {
      if (!alert.terminal_command) return false;
      const copied = await copyTextToClipboard(alert.terminal_command);
      if (copied) {
        setAlerts((prev) =>
          prev.map((item) =>
            item.id === alert.id ? { ...item, approvedCommand: true } : item,
          ),
        );
        showToast('Copied!', alert.terminal_command, 'success');
        appendLog(
          'system',
          'Approved & copied terminal fix command',
          alert.terminal_command,
        );
        return true;
      }
      showToast('Copy failed', 'Unable to access clipboard automatically', 'error');
      appendLog(
        'system',
        'Clipboard copy unavailable',
        'Select and copy the terminal command manually',
      );
      return false;
    },
    [appendLog, showToast],
  );

  const markFixVerified = useCallback(
    (alertId: string, verified: boolean) => {
      setAlerts((prev) =>
        prev.map((item) =>
          item.id === alertId
            ? { ...item, appliedFix: true, verifiedFixed: verified }
            : item,
        ),
      );
      if (verified) {
        showToast('Verified Fixed!', 'Sandbox re-ran with zero errors', 'success');
        appendLog(
          'sandbox',
          'Verified Fixed!',
          'Applied code ran cleanly in Live Demo Sandbox',
        );
      } else {
        showToast(
          'Fix still threw an error',
          'Check Console Output in the Live Demo Sandbox',
          'error',
        );
        appendLog(
          'sandbox',
          'Applied fix failed verification',
          'Sandbox reported a runtime error after applying fix',
        );
      }
    },
    [appendLog, showToast],
  );

  const dismissAlert = useCallback(
    (id: string) => {
      setAlerts((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) {
          appendLog('system', 'Dismissed bug alert', target.error_title);
        }
        return prev.filter((item) => item.id !== id);
      });
    },
    [appendLog],
  );

  const clearAlerts = useCallback(() => {
    setAlerts([]);
    recentErrorsRef.current = [];
    setRecentErrors([]);
    appendLog('system', 'Cleared Bug Alerts and deduplication history');
  }, [appendLog]);

  const getLastAnalysisAt = useCallback(() => lastAnalysisAtRef.current, []);
  const getActiveCooldownMs = useCallback(() => cooldownDurationRef.current, []);
  const isAnalyzing = useCallback(() => isAnalyzingRef.current, []);

  return {
    status,
    cooldownMs,
    logs,
    alerts,
    recentErrors,
    apiError,
    toasts,
    lastPayloadMeta,
    appendLog,
    clearLogs,
    clearApiError,
    dismissToast,
    setScreenWatchingActive,
    setSandboxWatchingActive,
    analyzeCapturedFrame,
    analyzeSandboxError,
    copyCodeSnippet,
    copyTerminalCommand,
    markFixVerified,
    dismissAlert,
    clearAlerts,
    emitVoiceAlert,
    getLastAnalysisAt,
    getActiveCooldownMs,
    isAnalyzing,
  };
}
