import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActivityLogEntry } from '../types/bugsight';
import { ActivityLogPanel } from './ActivityLogPanel';

describe('ActivityLogPanel component', () => {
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

  const logs: ActivityLogEntry[] = [
    {
      id: '1',
      timestamp: Date.now(),
      category: 'system',
      message: 'Gemini API Key Required',
      detail: 'Paste your Gemini API key in Settings.',
    },
    {
      id: '2',
      timestamp: Date.now(),
      category: 'analysis',
      message: 'Frame sent for analysis',
      detail: '1280×720 JPEG · 64 KB',
    },
    {
      id: '3',
      timestamp: Date.now(),
      category: 'voice',
      message: 'Voice alerts muted',
    },
  ];

  it('includes a System filter tab that filters SYSTEM-tagged entries directly', async () => {
    await act(async () => {
      root.render(<ActivityLogPanel logs={logs} onClearLogs={vi.fn()} />);
    });

    const systemTab = container.querySelector('#activity-filter-system') as HTMLButtonElement | null;
    expect(systemTab).not.toBeNull();
    expect(systemTab?.textContent).toBe('System');

    expect(container.textContent).toContain('Gemini API Key Required');
    expect(container.textContent).toContain('Frame sent for analysis');
    expect(container.textContent).toContain('Voice alerts muted');

    await act(async () => {
      systemTab?.click();
    });

    expect(systemTab?.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Gemini API Key Required');
    expect(container.textContent).not.toContain('Frame sent for analysis');
    expect(container.textContent).not.toContain('Voice alerts muted');
  });
});
