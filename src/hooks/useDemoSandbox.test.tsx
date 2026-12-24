import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SANDBOX_PRESETS } from '../data/sandboxPresets';
import type { LogCategory } from '../types/bugsight';
import { useDemoSandbox } from './useDemoSandbox';

describe('useDemoSandbox verification guard', () => {
  let container: HTMLDivElement;
  let root: Root;
  let sandboxApi: ReturnType<typeof useDemoSandbox> | null = null;
  let onFixVerified: ReturnType<typeof vi.fn<(alertId: string, verified: boolean) => void>>;
  let onLog: ReturnType<typeof vi.fn<(category: LogCategory, message: string, detail?: string) => void>>;

  function Harness() {
    sandboxApi = useDemoSandbox({
      onSandboxError: vi.fn().mockResolvedValue(undefined),
      onLog,
      onFixVerified,
    });
    return null;
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    onFixVerified = vi.fn<(alertId: string, verified: boolean) => void>();
    onLog = vi.fn<(category: LogCategory, message: string, detail?: string) => void>();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    sandboxApi = null;
  });

  it('rejects collapsed single-line // commented fixedCode without overwriting code or marking Verified Fixed!', async () => {
    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      sandboxApi!.selectPreset('async-json-parse');
    });

    const originalCode = sandboxApi!.code;
    let validationResult: { valid: boolean; reason?: string } | undefined;

    await act(async () => {
      validationResult = sandboxApi!.applyFixAndVerify(
        'alert-1',
        '// Async JSON Parse Error async function loadConfig() { console.log("Port:", 5173); } loadConfig();',
      );
    });

    expect(validationResult?.valid).toBe(false);
    expect(validationResult?.reason).toBe(
      'Invalid fix format received from Gemini — please retry',
    );
    expect(sandboxApi!.code).toBe(originalCode);
    expect(sandboxApi!.srcDoc).toBe('');
    expect(sandboxApi!.verifiedFixed).toBe(false);
    expect(onFixVerified).not.toHaveBeenCalled();
  });

  it('applies valid multi-line async-json-parse fix and marks Verified Fixed! only when settled without errors', async () => {
    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      sandboxApi!.selectPreset('async-json-parse');
    });

    const validFix = `async function loadConfig() {
  console.log('Fetching workspace config...');
  const rawPayload = '{ "port": 5173, "mode": "development" }';
  const config = JSON.parse(rawPayload);
  console.log('Port:', config.port);
}
loadConfig();`;

    let validationResult: { valid: boolean } | undefined;
    await act(async () => {
      validationResult = sandboxApi!.applyFixAndVerify('alert-1', validFix);
    });

    expect(validationResult?.valid).toBe(true);
    expect(sandboxApi!.code).toBe(validFix);

    const runIdMatch = sandboxApi!.srcDoc.match(/var RUN_ID = "([^"]+)"/);
    expect(runIdMatch).not.toBeNull();
    const runId = runIdMatch![1];

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'console',
            level: 'log',
            message: 'Port: 5173',
          },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'run-settled',
            hasError: false,
          },
        }),
      );
    });

    expect(sandboxApi!.verifiedFixed).toBe(true);
    expect(sandboxApi!.output.some((item) => item.message === 'Port: 5173')).toBe(
      true,
    );
    expect(onFixVerified).toHaveBeenCalledWith('alert-1', true);
    expect(SANDBOX_PRESETS.some((p) => p.id === 'async-json-parse')).toBe(true);
  });
});
