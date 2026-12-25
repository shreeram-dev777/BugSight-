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

  it('shows live counts on all 6 tabs, dims 0-count tabs, and filters System entries', async () => {
    await act(async () => {
      root.render(<ActivityLogPanel logs={logs} onClearLogs={vi.fn()} />);
    });

    const allTab = container.querySelector('#activity-filter-all') as HTMLButtonElement | null;
    const analysisTab = container.querySelector('#activity-filter-analysis') as HTMLButtonElement | null;
    const captureTab = container.querySelector('#activity-filter-capture') as HTMLButtonElement | null;
    const sandboxTab = container.querySelector('#activity-filter-sandbox') as HTMLButtonElement | null;
    const voiceTab = container.querySelector('#activity-filter-voice') as HTMLButtonElement | null;
    const systemTab = container.querySelector('#activity-filter-system') as HTMLButtonElement | null;

    expect(allTab?.textContent).toBe('All (3)');
    expect(analysisTab?.textContent).toBe('Analysis (1)');
    expect(captureTab?.textContent).toBe('Capture (0)');
    expect(sandboxTab?.textContent).toBe('Sandbox (0)');
    expect(voiceTab?.textContent).toBe('Voice (1)');
    expect(systemTab?.textContent).toBe('System (1)');

    // 0-count tabs remain subtly dimmed while preserving WCAG AA contrast (>= 4.5:1)
    expect(captureTab?.getAttribute('data-empty')).toBe('true');
    expect(sandboxTab?.getAttribute('data-empty')).toBe('true');
    expect(captureTab?.className).toContain('text-slate-400');
    expect(sandboxTab?.className).toContain('text-slate-400');
    expect(analysisTab?.getAttribute('data-empty')).toBe('false');
    expect(analysisTab?.className).toContain('text-slate-200');
    expect(systemTab?.className).toContain('text-slate-200');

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
