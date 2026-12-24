import { useCallback, useEffect, useRef, useState } from 'react';
import { SANDBOX_PRESETS, buildSandboxSrcDoc } from '../data/sandboxPresets';
import {
  validateSandboxFixCode,
  type FixValidationResult,
} from '../utils/fixValidation';
import type { LogCategory, SandboxConsoleItem } from '../types/bugsight';

function createRunId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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
  const [srcDoc, setSrcDoc] = useState('');
  const [verifiedFixed, setVerifiedFixed] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const activeRunIdRef = useRef('');
  const pendingVerifyRef = useRef<{ runId: string; alertId: string } | null>(
    null,
  );
  const codeRef = useRef(code);
  const autoAnalyzeRef = useRef(autoAnalyzeErrors);
  const callbacksRef = useRef({ onSandboxError, onLog, onFixVerified });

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
    setCodeState(nextCode);
    setActivePresetId(null);
    setVerifiedFixed(false);
  }, []);

  const selectPreset = useCallback((presetId: string) => {
    const preset = SANDBOX_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setCodeState(preset.code);
    setActivePresetId(preset.id);
    setVerifiedFixed(false);
    setOutput([]);
  }, []);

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

      const runId = createRunId();
      activeRunIdRef.current = runId;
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
      setSrcDoc(buildSandboxSrcDoc(targetCode, runId));
      return { valid: true } satisfies FixValidationResult;
    },
    [],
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
      const data = event.data;
      if (
        !data ||
        typeof data !== 'object' ||
        data.source !== 'bugsight-sandbox' ||
        data.runId !== activeRunIdRef.current
      ) {
        return;
      }

      if (data.kind === 'console') {
        const level: SandboxConsoleItem['level'] =
          data.level === 'error' || data.level === 'warn' ? data.level : 'log';
        setOutput((prev) => [
          ...prev,
          {
            id: createRunId(),
            level,
            message: String(data.message ?? ''),
            timestamp: Date.now(),
          },
        ]);
      } else if (data.kind === 'runtime-error') {
        const msg = String(data.message ?? 'Runtime error');
        const stack = typeof data.stack === 'string' ? data.stack : undefined;

        setOutput((prev) => [
          ...prev,
          {
            id: createRunId(),
            level: 'error',
            message: msg,
            stack,
            timestamp: Date.now(),
          },
        ]);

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
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const hasRuntimeError = output.some((item) => item.level === 'error');

  return {
    isOpen,
    setIsOpen,
    code,
    setCode,
    activePresetId,
    selectPreset,
    autoAnalyzeErrors,
    setAutoAnalyzeErrors,
    output,
    srcDoc,
    verifiedFixed,
    isRunning,
    hasRuntimeError,
    runCode,
    applyFixAndVerify,
  };
}
