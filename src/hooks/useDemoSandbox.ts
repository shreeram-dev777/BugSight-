import { useCallback, useEffect, useRef, useState } from 'react';
import { SANDBOX_PRESETS } from '../data/sandboxPresets';
import {
  validateSandboxFixCode,
  type FixValidationResult,
} from '../utils/fixValidation';
import type { LogCategory, SandboxConsoleItem } from '../types/bugsight';

export const SANDBOX_TIMEOUT_MS = 5000;
export const MAX_CONSOLE_ITEMS = 100;
export const MAX_CONSOLE_MESSAGE_CHARS = 2000;

const UNSAFE_UNICODE_REGEX =
  /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u200B-\u200D\uFEFF]/g;

function createRunId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function truncateSandboxMessage(
  value: string,
  maxChars: number = MAX_CONSOLE_MESSAGE_CHARS,
): string {
  const sanitized = value.replace(UNSAFE_UNICODE_REGEX, '');
  if (sanitized.length <= maxChars) return sanitized;
  const suffix = '… [truncated]';
  if (maxChars <= suffix.length) {
    return sanitized.slice(0, maxChars);
  }
  return `${sanitized.slice(0, maxChars - suffix.length)}${suffix}`;
}

export interface UseDemoSandboxOptions {
  onSandboxError: (
    code: string,
    errorMessage: string,
    stack?: string,
  ) => Promise<void>;
  onLog: (category: LogCategory, message: string, detail?: string) => void;
  onFixVerified: (alertId: string, verified: boolean) => void;
}

export function useDemoSandbox({
  onSandboxError,
  onLog,
  onFixVerified,
}: UseDemoSandboxOptions) {
  const [isOpen, setIsOpen] = useState(true);
  const [code, setCodeState] = useState(SANDBOX_PRESETS[0].code);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    SANDBOX_PRESETS[0].id,
  );
  const [autoAnalyzeErrors, setAutoAnalyzeErrors] = useState(true);
  const [output, setOutput] = useState<SandboxConsoleItem[]>([]);
  const [activeRunKey, setActiveRunKey] = useState('');
  const [verifiedFixed, setVerifiedFixed] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const activeRunIdRef = useRef('');
  const dispatchedRunIdRef = useRef('');
  const watchdogTimerRef = useRef<number | null>(null);
  const pendingVerifyRef = useRef<{ runId: string; alertId: string } | null>(
    null,
  );
  const codeRef = useRef(code);
  const autoAnalyzeRef = useRef(autoAnalyzeErrors);
  const callbacksRef = useRef({ onSandboxError, onLog, onFixVerified });

  const clearWatchdog = useCallback(() => {
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  useEffect(() => {
    autoAnalyzeRef.current = autoAnalyzeErrors;
  }, [autoAnalyzeErrors]);

  useEffect(() => {
    callbacksRef.current = { onSandboxError, onLog, onFixVerified };
  }, [onSandboxError, onLog, onFixVerified]);

  const setCode = useCallback((nextCode: string) => {
    codeRef.current = nextCode;
    setCodeState(nextCode);
    setActivePresetId(null);
    setVerifiedFixed(false);
  }, []);

  const selectPreset = useCallback(
    (presetId: string) => {
      const preset = SANDBOX_PRESETS.find((item) => item.id === presetId);
      if (!preset) return;
      clearWatchdog();
      activeRunIdRef.current = '';
      dispatchedRunIdRef.current = '';
      pendingVerifyRef.current = null;
      codeRef.current = preset.code;
      setIsRunning(false);
      setActiveRunKey('');
      setCodeState(preset.code);
      setActivePresetId(preset.id);
      setVerifiedFixed(false);
      setOutput([]);
    },
    [clearWatchdog],
  );

  const runCode = useCallback(
    (overrideCode?: string, verifyingAlertId?: string) => {
      const targetCode = overrideCode ?? codeRef.current;

      if (verifyingAlertId) {
        const validation = validateSandboxFixCode(targetCode);
        if (!validation.valid) {
          pendingVerifyRef.current = null;
          setVerifiedFixed(false);
          setIsRunning(false);
          return validation;
        }
      }

      clearWatchdog();
      const runId = createRunId();
      activeRunIdRef.current = runId;
      dispatchedRunIdRef.current = '';
      codeRef.current = targetCode;

      if (verifyingAlertId) {
        pendingVerifyRef.current = { runId, alertId: verifyingAlertId };
      } else {
        pendingVerifyRef.current = null;
      }

      setVerifiedFixed(false);
      setIsRunning(true);
      setOutput([]);
      callbacksRef.current.onLog(
        'sandbox',
        verifyingAlertId
          ? 'Applied fix and re-running JS sandbox'
          : 'Executed JS sandbox snippet',
        verifyingAlertId
          ? 'Verifying fix passes with zero runtime errors'
          : autoAnalyzeRef.current
            ? 'Auto-analyze enabled'
            : 'Auto-analyze paused',
      );
      setActiveRunKey(runId);

      watchdogTimerRef.current = window.setTimeout(() => {
        watchdogTimerRef.current = null;
        if (activeRunIdRef.current !== runId) {
          return;
        }

        activeRunIdRef.current = '';
        dispatchedRunIdRef.current = '';
        setActiveRunKey('');
        setIsRunning(false);

        const timeoutMessage =
          'Sandbox execution timed out after 5 seconds (possible infinite loop or unresolved promise).';
        setOutput((prev) => {
          const timeoutItem: SandboxConsoleItem = {
            id: createRunId(),
            level: 'error',
            message: timeoutMessage,
            timestamp: Date.now(),
          };
          if (prev.length >= MAX_CONSOLE_ITEMS) {
            return [...prev.slice(0, MAX_CONSOLE_ITEMS - 1), timeoutItem];
          }
          return [...prev, timeoutItem];
        });

        const pending = pendingVerifyRef.current;
        if (pending && pending.runId === runId) {
          pendingVerifyRef.current = null;
          setVerifiedFixed(false);
          callbacksRef.current.onFixVerified(pending.alertId, false);
        }

        callbacksRef.current.onLog(
          'sandbox',
          'Sandbox execution timed out',
          timeoutMessage,
        );
      }, SANDBOX_TIMEOUT_MS);

      return { valid: true } satisfies FixValidationResult;
    },
    [clearWatchdog],
  );

  const applyFixAndVerify = useCallback(
    (alertId: string, fixedCode: string): FixValidationResult => {
      const validation = validateSandboxFixCode(fixedCode);
      if (!validation.valid) {
        setVerifiedFixed(false);
        return validation;
      }
      setIsOpen(true);
      setCodeState(fixedCode);
      setActivePresetId(null);
      return runCode(fixedCode, alertId);
    },
    [runCode],
  );

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const expectedSource = iframeRef.current?.contentWindow ?? null;
      const data = event.data;
      if (
        event.origin !== 'null' ||
        !expectedSource ||
        event.source !== expectedSource ||
        !data ||
        typeof data !== 'object' ||
        data.source !== 'bugsight-sandbox'
      ) {
        return;
      }

      if (data.kind === 'ready') {
        const currentRunId = activeRunIdRef.current;
        if (!currentRunId || dispatchedRunIdRef.current === currentRunId) {
          return;
        }
        dispatchedRunIdRef.current = currentRunId;
        expectedSource.postMessage(
          {
            source: 'bugsight-host',
            runId: currentRunId,
            code: codeRef.current,
          },
          '*',
        );
        return;
      }

      if (data.runId !== activeRunIdRef.current) {
        return;
      }

      if (data.kind === 'console') {
        const level: SandboxConsoleItem['level'] =
          data.level === 'error' || data.level === 'warn' ? data.level : 'log';
        const message = truncateSandboxMessage(String(data.message ?? ''));
        setOutput((prev) => {
          if (prev.length >= MAX_CONSOLE_ITEMS) {
            return prev;
          }
          return [
            ...prev,
            {
              id: createRunId(),
              level,
              message,
              timestamp: Date.now(),
            },
          ];
        });
      } else if (data.kind === 'runtime-error') {
        const msg = truncateSandboxMessage(
          String(data.message ?? 'Runtime error'),
        );
        const stack =
          typeof data.stack === 'string'
            ? truncateSandboxMessage(data.stack)
            : undefined;

        setOutput((prev) => {
          const errorItem: SandboxConsoleItem = {
            id: createRunId(),
            level: 'error',
            message: msg,
            stack,
            timestamp: Date.now(),
          };
          if (prev.length >= MAX_CONSOLE_ITEMS) {
            return [...prev.slice(0, MAX_CONSOLE_ITEMS - 1), errorItem];
          }
          return [...prev, errorItem];
        });

        const pending = pendingVerifyRef.current;
        if (pending && pending.runId === data.runId) {
          pendingVerifyRef.current = null;
          setVerifiedFixed(false);
          callbacksRef.current.onFixVerified(pending.alertId, false);
        }

        if (autoAnalyzeRef.current) {
          void callbacksRef.current.onSandboxError(codeRef.current, msg, stack);
        } else {
          callbacksRef.current.onLog(
            'sandbox',
            'Sandbox runtime error (auto-analyze paused)',
            msg,
          );
        }
      } else if (data.kind === 'run-settled') {
        clearWatchdog();
        setIsRunning(false);
        const pending = pendingVerifyRef.current;
        if (pending && pending.runId === data.runId) {
          pendingVerifyRef.current = null;
          const hasExecutableFix = validateSandboxFixCode(codeRef.current).valid;
          if (!data.hasError && hasExecutableFix) {
            setVerifiedFixed(true);
            callbacksRef.current.onFixVerified(pending.alertId, true);
          } else {
            setVerifiedFixed(false);
            callbacksRef.current.onFixVerified(pending.alertId, false);
          }
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearWatchdog();
    };
  }, [clearWatchdog]);

  const hasRuntimeError = output.some((item) => item.level === 'error');

  return {
    iframeRef,
    isOpen,
    setIsOpen,
    code,
    setCode,
    activePresetId,
    selectPreset,
    autoAnalyzeErrors,
    setAutoAnalyzeErrors,
    output,
    activeRunKey,
    verifiedFixed,
    isRunning,
    hasRuntimeError,
    runCode,
    applyFixAndVerify,
  };
}
