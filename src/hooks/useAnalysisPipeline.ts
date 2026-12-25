import { useCallback, useEffect, useRef, useState } from 'react';
import { COOLDOWN_MS, getCooldownRemainingMs } from '../engine/frameDiff';
import {
  BugSightGeminiError,
  analyzeFrameWithGemini,
  analyzeSandboxWithGemini,
  classifyGeminiError,
  isNewBugError,
  pushRecentError,
  sanitizeDisplayText,
} from '../services/geminiVision';
import { resolveGeminiApiKey } from '../services/settings';
import { speakAlert, stopSpeaking } from '../services/voiceAlert';
import { copyTextToClipboard } from '../utils/clipboard';
import { analyzeCommandRisk } from '../utils/commandSafety';
import {
  INVALID_FIX_WARNING,
  validateSandboxFixCode,
  type FixValidationResult,
} from '../utils/fixValidation';
import type {
  ActivityLogEntry,
  AnalysisOutcome,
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

export const MAX_ALERT_PREVIEWS = 5;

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
  const [lastOutcome, setLastOutcome] = useState<AnalysisOutcome | null>(null);
  const [lastPayloadMeta, setLastPayloadMeta] = useState<{
    width: number;
    height: number;
    sizeKb: number;
    source: AnalysisSource;
    previewUrl?: string;
  } | null>(null);

  const isScreenWatchingRef = useRef(false);
  const isSandboxWatchingRef = useRef(false);
  const isAnalyzingRef = useRef(false);
  const lastAnalysisAtRef = useRef(0);
  const cooldownTimerRef = useRef<number | null>(null);
  const recentErrorsRef = useRef<RecentErrorContext[]>([]);
  const alertsRef = useRef<BugAlert[]>([]);
  const apiErrorRef = useRef<ApiBannerError | null>(null);
  const isMutedRef = useRef(isMuted);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  useEffect(() => {
    apiErrorRef.current = apiError;
  }, [apiError]);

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
    apiErrorRef.current = null;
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
      COOLDOWN_MS,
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

  const startCooldownCountdown = useCallback(() => {
    clearCooldownTimer();
    lastAnalysisAtRef.current = Date.now();
    setCooldownMs(COOLDOWN_MS);
    setStatus('cooldown');

    cooldownTimerRef.current = window.setInterval(() => {
      const remaining = getCooldownRemainingMs(
        lastAnalysisAtRef.current,
        Date.now(),
        COOLDOWN_MS,
      );
      setCooldownMs(remaining);
      if (remaining <= 0) {
        clearCooldownTimer();
        if (!isAnalyzingRef.current) {
          setStatus(
            isScreenWatchingRef.current || isSandboxWatchingRef.current
              ? 'watching'
              : 'idle',
          );
        }
      }
    }, 100);
  }, [clearCooldownTimer]);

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
        setLastPayloadMeta((prev) =>
          prev && prev.previewUrl ? { ...prev, previewUrl: undefined } : prev,
        );
        if (!isSandboxWatchingRef.current) {
          clearCooldownTimer();
          lastAnalysisAtRef.current = 0;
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
    ): AnalysisOutcome => {
      apiErrorRef.current = null;
      setApiError(null);

      const isExplicitSuppressed = analysis.status === 'suppressed';
      const isRepeatedBug =
        analysis.has_error && !isNewBugError(analysis, recentErrorsRef.current);

      if (isExplicitSuppressed || isRepeatedBug) {
        const matchedRecent =
          recentErrorsRef.current.find(
            (entry) => entry.error_id === analysis.error_id,
          ) ??
          (meta?.sandboxError
            ? recentErrorsRef.current.find(
                (entry) =>
                  entry.sandboxError && entry.sandboxError === meta.sandboxError,
              )
            : undefined) ??
          (isExplicitSuppressed ? recentErrorsRef.current[0] : undefined);

        const bugId =
          analysis.error_id || matchedRecent?.error_id || 'repeated-bug';
        const title = analysis.error_title || matchedRecent?.error_title;
        const outcome: AnalysisOutcome = {
          status: 'suppressed',
          bugId,
          title,
          source,
        };
        setLastOutcome(outcome);
        appendLog(
          'analysis',
          `Suppressed duplicate alert (${bugId}) — Source: ${source}`,
          title,
          { source, bugId },
        );
        return outcome;
      }

      if (!analysis.has_error || analysis.status === 'quiet') {
        if (source === 'sandbox' && meta?.sandboxError) {
          const matchedSandboxRecent = recentErrorsRef.current.find(
            (entry) =>
              entry.sandboxError && entry.sandboxError === meta.sandboxError,
          );
          if (matchedSandboxRecent) {
            const outcome: AnalysisOutcome = {
              status: 'suppressed',
              bugId: matchedSandboxRecent.error_id,
              title: matchedSandboxRecent.error_title,
              source,
            };
            setLastOutcome(outcome);
            appendLog(
              'analysis',
              `Suppressed duplicate alert (${matchedSandboxRecent.error_id}) — Source: ${source}`,
              matchedSandboxRecent.error_title,
              { source, bugId: matchedSandboxRecent.error_id },
            );
            return outcome;
          }
        }

        const outcome: AnalysisOutcome = {
          status: 'quiet',
          source,
        };
        setLastOutcome(outcome);
        appendLog(
          'analysis',
          'No error detected (quiet)',
          `Source: ${source}`,
          { source },
        );
        return outcome;
      }

      const nextRecent = pushRecentError(recentErrorsRef.current, {
        error_id: analysis.error_id,
        error_title: analysis.error_title,
        sandboxError: meta?.sandboxError,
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

      const nextAlerts = [newAlert, ...alertsRef.current]
        .slice(0, 50)
        .map((item, index) =>
          index < MAX_ALERT_PREVIEWS ? item : { ...item, previewUrl: undefined },
        );
      alertsRef.current = nextAlerts;
      setAlerts(nextAlerts);

      const outcome: AnalysisOutcome = {
        status: 'detected',
        bugId: analysis.error_id,
        source,
        alert: newAlert,
      };
      setLastOutcome(outcome);

      appendLog(
        'analysis',
        `Bug alert: ${analysis.error_title}`,
        `${analysis.error_id} · ${analysis.voice_summary}`,
        { source, bugId: analysis.error_id },
      );
      emitVoiceAlert(analysis.voice_summary);
      return outcome;
    },
    [appendLog, emitVoiceAlert],
  );

  const handleAnalysisFailure = useCallback(
    (error: unknown) => {
      const banner =
        error instanceof BugSightGeminiError
          ? error.banner
          : classifyGeminiError(error);
      const isDuplicateMissingKeyBanner =
        banner.kind === 'missing_key' &&
        apiErrorRef.current?.kind === 'missing_key';
      apiErrorRef.current = banner;
      setApiError(banner);
      if (!isDuplicateMissingKeyBanner) {
        appendLog('system', banner.title, banner.message);
      }
      return banner;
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
        // No API request was sent, so surface the missing-key banner without starting cooldown
        handleAnalysisFailure(
          new BugSightGeminiError({
            kind: 'missing_key',
            title: 'Gemini API Key Required',
            message:
              'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to analyze frames.',
            timestamp: Date.now(),
          }),
        );
        syncIdleOrWatchingStatus();
        return;
      }

      isAnalyzingRef.current = true;
      setStatus('analyzing');
      setLastPayloadMeta({
        width: frame.width,
        height: frame.height,
        sizeKb: frame.sizeKb,
        source,
        previewUrl: frame.imageDataUrl,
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
          setLastPayloadMeta((prev) =>
            prev && prev.previewUrl ? { ...prev, previewUrl: undefined } : prev,
          );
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
        startCooldownCountdown();
      } catch (err) {
        isAnalyzingRef.current = false;
        handleAnalysisFailure(err);
        startCooldownCountdown();
      }
    },
    [
      appendLog,
      handleAnalysisFailure,
      handleAnalysisSuccess,
      startCooldownCountdown,
      syncIdleOrWatchingStatus,
    ],
  );

  const analyzeSandboxError = useCallback(
    async (code: string, errorMessage: string, stack?: string) => {
      if (isAnalyzingRef.current) return;
      const remaining = getCooldownRemainingMs(
        lastAnalysisAtRef.current,
        Date.now(),
        COOLDOWN_MS,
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
        // No API request was sent, so surface the missing-key banner without starting cooldown
        handleAnalysisFailure(
          new BugSightGeminiError({
            kind: 'missing_key',
            title: 'Gemini API Key Required',
            message:
              'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to diagnose sandbox errors.',
            timestamp: Date.now(),
          }),
        );
        syncIdleOrWatchingStatus();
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
        startCooldownCountdown();
      } catch (err) {
        isAnalyzingRef.current = false;
        handleAnalysisFailure(err);
        startCooldownCountdown();
      }
    },
    [
      appendLog,
      handleAnalysisFailure,
      handleAnalysisSuccess,
      startCooldownCountdown,
      syncIdleOrWatchingStatus,
    ],
  );

  const copyCodeSnippet = useCallback(
    async (alert: BugAlert) => {
      if (!alert.fixed_code) return false;
      const copied = await copyTextToClipboard(alert.fixed_code);
      if (copied) {
        const nextAlerts = alertsRef.current.map((item) =>
          item.id === alert.id ? { ...item, approvedCode: true } : item,
        );
        alertsRef.current = nextAlerts;
        setAlerts(nextAlerts);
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
      const commandToCopy = sanitizeDisplayText(alert.terminal_command).replace(
        /[\r\n]+$/g,
        '',
      );
      if (!commandToCopy) return false;
      const risk = analyzeCommandRisk(commandToCopy);
      const copied = await copyTextToClipboard(commandToCopy);
      if (copied) {
        const nextAlerts = alertsRef.current.map((item) =>
          item.id === alert.id ? { ...item, approvedCommand: true } : item,
        );
        alertsRef.current = nextAlerts;
        setAlerts(nextAlerts);
        showToast('Copied!', commandToCopy, 'success');
        appendLog(
          'system',
          risk.isRisky
            ? 'Approved & copied flagged terminal fix command'
            : 'Approved & copied terminal fix command',
          risk.isRisky
            ? `${commandToCopy} · Risk notice acknowledged (${risk.reasons.join(', ')})`
            : commandToCopy,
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

  const clearAlertPreviews = useCallback(() => {
    const nextAlerts = alertsRef.current.map((item) =>
      item.previewUrl ? { ...item, previewUrl: undefined } : item,
    );
    alertsRef.current = nextAlerts;
    setAlerts(nextAlerts);
    setLastPayloadMeta((prev) =>
      prev && prev.previewUrl ? { ...prev, previewUrl: undefined } : prev,
    );
    setLogs((prev) =>
      prev.map((entry) =>
        entry.meta?.previewUrl
          ? { ...entry, meta: { ...entry.meta, previewUrl: undefined } }
          : entry,
      ),
    );
    appendLog('system', 'Cleared screen frame previews');
  }, [appendLog]);

  const reportInvalidFixFormat = useCallback(
    (alertId: string, validation: FixValidationResult) => {
      const warning = validation.reason ?? INVALID_FIX_WARNING;
      const nextAlerts = alertsRef.current.map((item) =>
        item.id === alertId
          ? {
              ...item,
              appliedFix: false,
              verifiedFixed: false,
              fixValidationError: warning,
            }
          : item,
      );
      alertsRef.current = nextAlerts;
      setAlerts(nextAlerts);
      showToast(warning, validation.detail, 'warning');
      appendLog('sandbox', warning, validation.detail);
    },
    [appendLog, showToast],
  );

  const markFixVerified = useCallback(
    (alertId: string, verified: boolean) => {
      const target = alertsRef.current.find((item) => item.id === alertId);
      if (verified) {
        const validation = target?.fixed_code
          ? validateSandboxFixCode(target.fixed_code)
          : {
              valid: false,
              reason: INVALID_FIX_WARNING,
              detail: 'No executable fix code present.',
            };
        if (!validation.valid) {
          reportInvalidFixFormat(alertId, validation);
          return;
        }
      }

      const nextAlerts = alertsRef.current.map((item) =>
        item.id === alertId
          ? {
              ...item,
              appliedFix: true,
              verifiedFixed: verified,
              fixValidationError: undefined,
            }
          : item,
      );
      alertsRef.current = nextAlerts;
      setAlerts(nextAlerts);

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
    [appendLog, reportInvalidFixFormat, showToast],
  );

  const dismissAlert = useCallback(
    (id: string) => {
      const target = alertsRef.current.find((item) => item.id === id);
      if (target) {
        appendLog('system', 'Dismissed bug alert', target.error_title);
      }
      const nextAlerts = alertsRef.current.filter((item) => item.id !== id);
      alertsRef.current = nextAlerts;
      setAlerts(nextAlerts);
    },
    [appendLog],
  );

  const clearAlerts = useCallback(() => {
    alertsRef.current = [];
    setAlerts([]);
    recentErrorsRef.current = [];
    setRecentErrors([]);
    setLastOutcome(null);
    appendLog('system', 'Cleared Bug Alerts and deduplication history');
  }, [appendLog]);

  const getLastAnalysisAt = useCallback(() => lastAnalysisAtRef.current, []);
  const getActiveCooldownMs = useCallback(() => COOLDOWN_MS, []);
  const isAnalyzing = useCallback(() => isAnalyzingRef.current, []);

  return {
    status,
    cooldownMs,
    logs,
    alerts,
    recentErrors,
    apiError,
    toasts,
    lastOutcome,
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
    reportInvalidFixFormat,
    markFixVerified,
    dismissAlert,
    clearAlerts,
    clearAlertPreviews,
    emitVoiceAlert,
    getLastAnalysisAt,
    getActiveCooldownMs,
    isAnalyzing,
  };
}
