import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SANDBOX_PRESETS } from '../data/sandboxPresets';
import type { LogCategory } from '../types/bugsight';
import {
  MAX_CONSOLE_ITEMS,
  MAX_CONSOLE_MESSAGE_CHARS,
  SANDBOX_TIMEOUT_MS,
  truncateSandboxMessage,
  useDemoSandbox,
} from './useDemoSandbox';

describe('useDemoSandbox verification & hardening', () => {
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
    return sandboxApi.activeRunKey ? (
      <iframe
        key={sandboxApi.activeRunKey}
        ref={sandboxApi.iframeRef}
        title="Sandbox Test Frame"
        sandbox="allow-scripts"
        src="/sandbox.html"
      />
    ) : null;
  }

  function getIframeWindow(): Window {
    const iframe = container.querySelector('iframe') as HTMLIFrameElement | null;
    expect(iframe).not.toBeNull();
    expect(iframe!.contentWindow).not.toBeNull();
    return iframe!.contentWindow!;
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
    vi.restoreAllMocks();
    vi.useRealTimers();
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
    expect(sandboxApi!.activeRunKey).toBe('');
    expect(sandboxApi!.verifiedFixed).toBe(false);
    expect(onFixVerified).not.toHaveBeenCalled();
  });

  it('completes ready -> bugsight-host handshake only for matching null origin & iframe contentWindow, then marks Verified Fixed!', async () => {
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
    expect(sandboxApi!.activeRunKey).not.toBe('');

    const iframeWin = getIframeWindow();
    const postMessageSpy = vi.spyOn(iframeWin, 'postMessage');

    // Spoofed ready signals with invalid origin or wrong source must not trigger code dispatch
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://spoofed.example',
          source: iframeWin,
          data: { source: 'bugsight-sandbox', kind: 'ready' },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: window,
          data: { source: 'bugsight-sandbox', kind: 'ready' },
        }),
      );
    });
    expect(postMessageSpy).not.toHaveBeenCalled();

    // Valid ready handshake dispatches host payload once
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframeWin,
          data: { source: 'bugsight-sandbox', kind: 'ready' },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframeWin,
          data: { source: 'bugsight-sandbox', kind: 'ready' },
        }),
      );
    });

    expect(postMessageSpy).toHaveBeenCalledTimes(1);
    expect(postMessageSpy).toHaveBeenCalledWith(
      {
        source: 'bugsight-host',
        runId: sandboxApi!.activeRunKey,
        code: validFix,
      },
      '*',
    );

    const runId = sandboxApi!.activeRunKey;

    await act(async () => {
      // Spoofed console events must be dropped
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://spoofed.example',
          source: iframeWin,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'console',
            level: 'log',
            message: 'BAD_ORIGIN',
          },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: window,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'console',
            level: 'log',
            message: 'BAD_SOURCE',
          },
        }),
      );

      // Authentic iframe messages
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframeWin,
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
          origin: 'null',
          source: iframeWin,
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
    expect(sandboxApi!.output).toHaveLength(1);
    expect(sandboxApi!.output[0].message).toBe('Port: 5173');
    expect(onFixVerified).toHaveBeenCalledWith('alert-1', true);
    expect(SANDBOX_PRESETS.some((p) => p.id === 'async-json-parse')).toBe(true);
  });

  it('triggers 5s watchdog timeout when run-settled is not received, clearing activeRunKey, resetting isRunning, and logging error', async () => {
    vi.useFakeTimers();

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      sandboxApi!.applyFixAndVerify('alert-loop', 'while (true) {}');
    });

    expect(sandboxApi!.isRunning).toBe(true);
    expect(sandboxApi!.activeRunKey).not.toBe('');

    await act(async () => {
      vi.advanceTimersByTime(SANDBOX_TIMEOUT_MS);
    });

    expect(sandboxApi!.isRunning).toBe(false);
    expect(sandboxApi!.activeRunKey).toBe('');
    expect(sandboxApi!.verifiedFixed).toBe(false);
    expect(onFixVerified).toHaveBeenCalledWith('alert-loop', false);
    expect(
      sandboxApi!.output.some(
        (item) => item.level === 'error' && item.message.includes('timed out'),
      ),
    ).toBe(true);
    expect(onLog).toHaveBeenCalledWith(
      'sandbox',
      'Sandbox execution timed out',
      expect.stringContaining('timed out after 5 seconds'),
    );
  });

  it('caps console output to 100 items, truncates messages over 2000 chars, and strips unsafe Unicode characters', async () => {
    expect(
      truncateSandboxMessage('abc\u202Edef\u2066!\u2069\u200B\u200E\uFEFF'),
    ).toBe('abcdef!');

    await act(async () => {
      root.render(<Harness />);
    });

    await act(async () => {
      sandboxApi!.runCode('console.log("spam")');
    });

    const runId = sandboxApi!.activeRunKey;
    const iframeWin = getIframeWindow();
    const oversizedMsg = `\u202E${'A'.repeat(2500)}\u200B`;

    await act(async () => {
      for (let i = 0; i < MAX_CONSOLE_ITEMS + 25; i++) {
        window.dispatchEvent(
          new MessageEvent('message', {
            origin: 'null',
            source: iframeWin,
            data: {
              source: 'bugsight-sandbox',
              runId,
              kind: 'console',
              level: 'log',
              message: i === 0 ? oversizedMsg : `line-${i}`,
            },
          }),
        );
      }
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframeWin,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'run-settled',
            hasError: false,
          },
        }),
      );
    });

    expect(sandboxApi!.output).toHaveLength(MAX_CONSOLE_ITEMS);
    expect(sandboxApi!.output[0].message.length).toBeLessThanOrEqual(
      MAX_CONSOLE_MESSAGE_CHARS,
    );
    expect(sandboxApi!.output[0].message).toContain('[truncated]');
    expect(sandboxApi!.output[0].message).not.toContain('\u202E');
    expect(sandboxApi!.output[0].message).not.toContain('\u200B');
  });
});
