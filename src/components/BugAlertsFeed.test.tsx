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
    expect(container.querySelector('pre code .text-sky-300')?.textContent).toBe('const');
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

  it('shows Verified Fixed! badge when alert fix is verified', async () => {
    await act(async () => {
      root.render(
        <BugAlertsFeed
          alerts={[{ ...sampleAlert, appliedFix: true, verifiedFixed: true }]}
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
  });
});
