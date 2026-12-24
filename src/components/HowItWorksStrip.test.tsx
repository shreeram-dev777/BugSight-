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

  it('renders the 3 quick steps and details grid when expanded and hides everything together when collapsed', async () => {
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

    // Details grid content
    expect(container.textContent).toContain('Languages Supported');
    expect(container.textContent).toContain('Python');
    expect(container.textContent).toContain('JavaScript/TypeScript');
    expect(container.textContent).toContain('Rust');
    expect(container.textContent).toContain('Built-In Live Sandbox');
    expect(container.textContent).toContain('JavaScript (in-browser execution)');

    expect(container.textContent).toContain('Supported Environments');
    expect(container.textContent).toContain('Chrome or Edge on Windows, macOS, Linux, or ChromeOS');
    expect(container.textContent).toContain('VS Code, JetBrains, Terminal/PowerShell/Bash, and web IDEs');
    expect(container.textContent).toContain('Mobile (Android/iOS)');

    expect(container.textContent).toContain('Requirements & Privacy');
    expect(container.textContent).toContain('Free Gemini API key required');
    expect(container.textContent).toContain('localStorage');
    expect(container.textContent).toContain('4s cooldown');
    expect(container.textContent).toContain('fixes only run/copy after your approval');

    const apiKeyLink = container.querySelector(
      'a[href="https://aistudio.google.com/apikey"]',
    ) as HTMLAnchorElement | null;
    expect(apiKeyLink).not.toBeNull();
    expect(apiKeyLink?.getAttribute('target')).toBe('_blank');
    expect(apiKeyLink?.getAttribute('rel')).toContain('noopener');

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
    expect(container.querySelector('#how-it-works-details')).toBeNull();
    expect(container.textContent).not.toContain('Languages Supported');
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn?.textContent).toContain('Show');
  });
});
