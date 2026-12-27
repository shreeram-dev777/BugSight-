import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsModal } from './SettingsModal';

describe('SettingsModal component', () => {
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

  it('defaults Remember key checkbox to unchecked and passes rememberOnDevice flag cleanly on submit', async () => {
    const onSaveKey = vi.fn();
    const onClose = vi.fn();
    const onClear = vi.fn();

    await act(async () => {
      root.render(
        <SettingsModal
          isOpen={true}
          onClose={onClose}
          apiKeyResolution={{ key: '', source: 'none' }}
          storedKey=""
          isKeyRemembered={false}
          onSaveKey={onSaveKey}
          onClearStoredKey={onClear}
        />,
      );
    });

    expect(container.textContent).toContain('Remember key on this device');
    expect(container.textContent).toContain('https://bugsight-ai.cloud.run/*');
    expect(container.textContent).toContain('Generative Language API');

    const input = container.querySelector('#gemini-api-key-input') as HTMLInputElement;
    const checkbox = container.querySelector('#remember-key-checkbox') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    expect(checkbox.checked).toBe(false);

    // React controlled input value update helper
    const setNativeValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set;

    await act(async () => {
      setNativeValue?.call(input, 'AIzaSessionDemoKey1234');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onSaveKey).toHaveBeenCalledWith('AIzaSessionDemoKey1234', false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('allows opting into localStorage persistence via Remember key on this device checkbox', async () => {
    const onSaveKey = vi.fn();

    await act(async () => {
      root.render(
        <SettingsModal
          isOpen={true}
          onClose={vi.fn()}
          apiKeyResolution={{ key: 'AIzaTestKey12345', source: 'sessionStorage' }}
          storedKey="AIzaTestKey12345"
          isKeyRemembered={false}
          onSaveKey={onSaveKey}
          onClearStoredKey={vi.fn()}
        />,
      );
    });

    expect(container.textContent).toContain('sessionStorage (tab only)');

    const checkbox = container.querySelector('#remember-key-checkbox') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    await act(async () => {
      checkbox.click();
    });
    expect(checkbox.checked).toBe(true);

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onSaveKey).toHaveBeenCalledWith('AIzaTestKey12345', true);
  });

  it('shows descriptive plain-English error messages and keeps modal open for empty or invalid keys', async () => {
    const onSaveKey = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <SettingsModal
          isOpen={true}
          onClose={onClose}
          apiKeyResolution={{ key: '', source: 'none' }}
          storedKey=""
          isKeyRemembered={false}
          onSaveKey={onSaveKey}
          onClearStoredKey={vi.fn()}
        />,
      );
    });

    const input = container.querySelector('#gemini-api-key-input') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    // Empty submit shows descriptive guidance
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onSaveKey).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const emptyErr = container.querySelector('#gemini-api-key-error');
    expect(emptyErr?.textContent).toContain('Enter your Gemini API key before saving');

    // Invalid format submit shows format guidance
    const setNativeValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set;
    await act(async () => {
      setNativeValue?.call(input, 'not-a-valid-key');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onSaveKey).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    const formatErr = container.querySelector('#gemini-api-key-error');
    expect(formatErr?.textContent).toContain('starting with "AIza"');
  });
});
