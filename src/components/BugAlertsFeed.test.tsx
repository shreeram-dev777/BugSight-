import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BugAlert } from '../types/bugsight';
import { BugAlertsFeed } from './BugAlertsFeed';

describe('BugAlertsFeed component', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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

  const sampleAlert: BugAlert = {
    id: 'alert-1',
    source: 'sandbox',
    has_error: true,
    error_id: 'undefined-user-name',
    error_title: 'Undefined User Property Access',
    voice_summary: 'Use optional chaining before reading user name.',
    root_cause: 'response.user is undefined before accessing .name.',
    fixed_code: 'const upperName = response?.user?.name?.toUpperCase() ?? "Guest";',
    terminal_command: 'npm test -- --run',
    timestamp: Date.now(),
    approvedCode: false,
    approvedCommand: false,
    appliedFix: false,
    verifiedFixed: false,
  };

  it('renders syntax-highlighted snippets and triggers HITL action callbacks', async () => {
    const onCopyCode = vi.fn();
    const onCopyCommand = vi.fn();
    const onApplyFix = vi.fn();
    const onSpeakSummary = vi.fn();
    const onDismissAlert = vi.fn();
    const onClearAlerts = vi.fn();

    await act(async () => {
      root.render(
        <BugAlertsFeed
          alerts={[sampleAlert]}
          recentErrors={[{ error_id: sampleAlert.error_id, error_title: sampleAlert.error_title }]}
          onCopyCode={onCopyCode}
          onCopyCommand={onCopyCommand}
          onApplyFix={onApplyFix}
          onSpeakSummary={onSpeakSummary}
          onDismissAlert={onDismissAlert}
          onClearAlerts={onClearAlerts}
        />,
      );
    });

    expect(container.textContent).toContain('Undefined User Property Access');
    expect(container.textContent).toContain('response.user is undefined');
    expect(container.textContent).toContain('Approve & Copy Code');
    expect(container.textContent).toContain('Approve & Copy Command');
    expect(container.textContent).toContain('Approve & Apply Fix');
    expect(container.textContent).toContain('Dismiss');

    // Verify syntax highlighting produced colored keyword/string spans inside <code>
    expect(container.querySelector('pre code [data-token="keyword"].text-amber-200')?.textContent).toBe('const');
    expect(container.querySelector('pre code .text-emerald-300')?.textContent).toBe('"Guest"');

    const buttons = Array.from(container.querySelectorAll('button'));
    const findBtn = (label: string) =>
      buttons.find((b) => b.textContent?.includes(label));

    await act(async () => {
      findBtn('Approve & Copy Code')?.click();
      findBtn('Approve & Copy Command')?.click();
      findBtn('Approve & Apply Fix')?.click();
      findBtn('Dismiss')?.click();
    });

    expect(onCopyCode).toHaveBeenCalledWith(sampleAlert);
    expect(onCopyCommand).toHaveBeenCalledWith(sampleAlert);
    expect(onApplyFix).toHaveBeenCalledWith(sampleAlert);
    expect(onDismissAlert).toHaveBeenCalledWith('alert-1');
  });

  it('shows Verified Fixed! badge without wrapping timestamp, wraps code blocks cleanly, and surfaces invalid fix warning', async () => {
    await act(async () => {
      root.render(
        <BugAlertsFeed
          alerts={[
            { ...sampleAlert, appliedFix: true, verifiedFixed: true },
            {
              ...sampleAlert,
              id: 'alert-2',
              error_id: 'js-invalid-json-missing-mode-value',
              fixed_code:
                '// Async JSON Parse Error async function loadConfig() { console.log("Port:", 5173); } loadConfig();',
            },
          ]}
          recentErrors={[]}
          onCopyCode={vi.fn()}
          onCopyCommand={vi.fn()}
          onApplyFix={vi.fn()}
          onSpeakSummary={vi.fn()}
          onDismissAlert={vi.fn()}
          onClearAlerts={vi.fn()}
        />,
      );
    });

    expect(container.textContent).toContain('Verified Fixed!');
    const timestampEl = container.querySelector('[data-testid="alert-timestamp"]');
    const badgeEl = container.querySelector('[data-testid="alert-verified-badge"]');
    const titleEl = container.querySelector('h3');

    expect(timestampEl?.className).toContain('whitespace-nowrap');
    expect(timestampEl?.className).toContain('shrink-0');
    expect(badgeEl?.className).toContain('whitespace-nowrap');
    expect(badgeEl?.className).toContain('shrink-0');
    expect(titleEl?.className).toContain('min-w-0');
    expect(titleEl?.className).toContain('flex-1');

    // Suggested fix <pre> defaults to wrapping without horizontal overflow
    const firstPre = container.querySelector('pre');
    expect(firstPre?.className).toContain('whitespace-pre-wrap');
    expect(firstPre?.className).toContain('break-words');

    // Toggle wrap off -> switches to overflow-x-auto whitespace-pre
    const wrapToggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Wrap'),
    );
    await act(async () => {
      wrapToggle?.click();
    });
    expect(container.querySelector('pre')?.className).toContain('overflow-x-auto');

    // Inline warning renders for single-line // commented fix
    const warningBanner = container.querySelector('[data-testid="invalid-fix-warning"]');
    expect(warningBanner?.textContent).toContain(
      'Invalid fix format received from Gemini — please retry',
    );
  });

  it('shows warning banner and requires second confirmation click before copying flagged commands, and renders Clear Previews', async () => {
    const onCopyCommand = vi.fn();
    const onClearPreviews = vi.fn();

    const riskyAlert: BugAlert = {
      ...sampleAlert,
      id: 'alert-risky',
      terminal_command: 'sudo rm -rf ./dist\n',
      previewUrl: 'data:image/jpeg;base64,QUJD',
    };

    await act(async () => {
      root.render(
        <BugAlertsFeed
          alerts={[riskyAlert]}
          recentErrors={[]}
          onCopyCode={vi.fn()}
          onCopyCommand={onCopyCommand}
          onApplyFix={vi.fn()}
          onSpeakSummary={vi.fn()}
          onDismissAlert={vi.fn()}
          onClearAlerts={vi.fn()}
          onClearPreviews={onClearPreviews}
        />,
      );
    });

    const riskyBanner = container.querySelector('[data-testid="risky-command-warning"]');
    expect(riskyBanner).not.toBeNull();
    expect(riskyBanner?.textContent).toContain('sudo');
    expect(riskyBanner?.textContent).toContain('rm -rf');

    const getCopyCmdBtn = () =>
      Array.from(container.querySelectorAll('button')).find(
        (b) =>
          b.textContent?.includes('Approve & Copy Command') ||
          b.textContent?.includes('I reviewed this command — Copy anyway'),
      );

    // 1st click must arm confirmation without copying
    await act(async () => {
      getCopyCmdBtn()?.click();
    });
    expect(onCopyCommand).not.toHaveBeenCalled();
    expect(getCopyCmdBtn()?.textContent).toContain(
      'I reviewed this command — Copy anyway',
    );

    // 2nd click confirms and invokes onCopyCommand
    await act(async () => {
      getCopyCmdBtn()?.click();
    });
    expect(onCopyCommand).toHaveBeenCalledTimes(1);
    expect(onCopyCommand).toHaveBeenCalledWith(riskyAlert);

    const clearPreviewsBtn = container.querySelector(
      '#clear-previews-btn',
    ) as HTMLButtonElement | null;
    expect(clearPreviewsBtn).not.toBeNull();
    await act(async () => {
      clearPreviewsBtn?.click();
    });
    expect(onClearPreviews).toHaveBeenCalledTimes(1);
  });
});
