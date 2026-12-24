import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HowItWorksStrip } from './HowItWorksStrip';

describe('HowItWorksStrip component', () => {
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

  it('renders the 3 quick steps when expanded and collapses via toggle', async () => {
    const onToggle = vi.fn();

    await act(async () => {
      root.render(
        <HowItWorksStrip isCollapsed={false} onToggleCollapsed={onToggle} />,
      );
    });

    expect(container.textContent).toContain('How BugSight Works');
    expect(container.textContent).toContain('Share IDE/Terminal');
    expect(container.textContent).toContain('AI Spots Errors & Speaks Up');
    expect(container.textContent).toContain('Approve to Copy or Apply Fix');

    const toggleBtn = container.querySelector(
      '#toggle-how-it-works',
    ) as HTMLButtonElement | null;
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');

    await act(async () => {
      toggleBtn?.click();
    });
    expect(onToggle).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.render(
        <HowItWorksStrip isCollapsed={true} onToggleCollapsed={onToggle} />,
      );
    });

    expect(container.querySelector('#how-it-works-steps')).toBeNull();
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn?.textContent).toContain('Show');
  });
});
