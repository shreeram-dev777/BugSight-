import { describe, expect, it } from 'vitest';
import { SANDBOX_PRESETS, buildSandboxSrcDoc } from '../data/sandboxPresets';
import { tokenizeCode } from './syntaxHighlight';

describe('tokenizeCode', () => {
  it('tokenizes JavaScript keywords, strings, numbers, and comments', () => {
    const tokens = tokenizeCode(
      `// guard check\nconst limit = 42;\nconst label = "ok";`,
      'js',
    );

    expect(tokens.some((t) => t.kind === 'comment' && t.value.includes('guard check'))).toBe(true);
    expect(tokens.some((t) => t.kind === 'keyword' && t.value === 'const')).toBe(true);
    expect(tokens.some((t) => t.kind === 'number' && t.value === '42')).toBe(true);
    expect(tokens.some((t) => t.kind === 'string' && t.value === '"ok"')).toBe(true);
  });

  it('tokenizes bash commands and flags', () => {
    const tokens = tokenizeCode('npm install zod --save-exact', 'bash');

    expect(tokens.some((t) => t.kind === 'keyword' && t.value === 'npm')).toBe(true);
    expect(tokens.some((t) => t.kind === 'keyword' && t.value === 'install')).toBe(true);
    expect(tokens.some((t) => t.kind === 'flag' && t.value === '--save-exact')).toBe(true);
  });
});

describe('sandboxPresets & buildSandboxSrcDoc', () => {
  it('provides the 3 quick-load buggy presets', () => {
    expect(SANDBOX_PRESETS.map((p) => p.label)).toEqual([
      'Undefined Property Crash',
      'Off-by-One Loop Bug',
      'Async JSON Parse Error',
    ]);
  });

  it('escapes closing script tags safely in generated srcDoc', () => {
    const html = buildSandboxSrcDoc('const s = "</script><script>alert(1)</script>";', 'run-1');
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).toContain('\\u003c/script>');
  });
});
