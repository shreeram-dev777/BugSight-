import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';

describe('App sandbox console output stability across Mobile Preview switches', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    window.sessionStorage.clear();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getDisplayMedia: () => Promise.reject(new Error('not used in test')),
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('keeps exactly one root sandbox iframe and does not duplicate console lines when switching to Watch Built-In Sandbox', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const runBtn = container.querySelector('#run-sandbox-btn') as HTMLButtonElement | null;
    expect(runBtn).not.toBeNull();

    await act(async () => {
      runBtn?.click();
    });

    const iframes = container.querySelectorAll('iframe[title="BugSight JS Sandbox"]');
    expect(iframes).toHaveLength(1);
    const iframe = iframes[0] as HTMLIFrameElement;
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts');

    const srcDoc = iframe.getAttribute('srcDoc') ?? iframe.getAttribute('srcdoc') ?? '';
    const runIdMatch = srcDoc.match(/var RUN_ID = "([^"]+)"/);
    expect(runIdMatch).not.toBeNull();
    const runId = runIdMatch![1];

    await act(async () => {
      // Spoofed origin or source must be ignored
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          source: iframe.contentWindow,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'console',
            level: 'log',
            message: 'spoofed-origin',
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
            message: 'spoofed-source',
          },
        }),
      );

      // Authentic sandbox iframe message
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframe.contentWindow,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'console',
            level: 'log',
            message: 'Rendering profile header...',
          },
        }),
      );
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'null',
          source: iframe.contentWindow,
          data: {
            source: 'bugsight-sandbox',
            runId,
            kind: 'run-settled',
            hasError: false,
          },
        }),
      );
    });

    const consoleBefore = container.querySelector('#sandbox-console-output');
    expect(consoleBefore?.children).toHaveLength(1);
    expect(consoleBefore?.textContent).toContain('Rendering profile header...');
    expect(consoleBefore?.textContent).not.toContain('spoofed-origin');
    expect(consoleBefore?.textContent).not.toContain('spoofed-source');

    // Switch to Mobile Preview -> Watch Built-In Sandbox -> Photo -> Sandbox
    const mobilePreviewBtn = container.querySelector('#toggle-mobile-preview') as HTMLButtonElement | null;
    await act(async () => {
      mobilePreviewBtn?.click();
    });

    const sandboxTabBtn = container.querySelector('#mobile-mode-sandbox') as HTMLButtonElement | null;
    await act(async () => {
      sandboxTabBtn?.click();
    });

    // Root iframe must remain the exact same single instance without remounting
    expect(container.querySelectorAll('iframe[title="BugSight JS Sandbox"]')).toHaveLength(1);

    const consoleAfter = container.querySelector('#sandbox-console-output');
    expect(consoleAfter?.children).toHaveLength(1);
    expect(consoleAfter?.textContent).toContain('Rendering profile header...');

    // Switch away to Photo tab and back to Sandbox tab
    const photoTabBtn = container.querySelector('#mobile-mode-photo') as HTMLButtonElement | null;
    await act(async () => {
      photoTabBtn?.click();
    });
    await act(async () => {
      (container.querySelector('#mobile-mode-sandbox') as HTMLButtonElement | null)?.click();
    });

    const consoleAfterRoundTrip = container.querySelector('#sandbox-console-output');
    expect(consoleAfterRoundTrip?.children).toHaveLength(1);
  });
});
