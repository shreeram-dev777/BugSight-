import { describe, expect, it } from 'vitest';
import {
  INVALID_FIX_WARNING,
  sanitizeFixedCode,
  validateSandboxFixCode,
} from './fixValidation';

describe('fixValidation', () => {
  it('strips accidental markdown code fences while preserving newlines', () => {
    const raw =
      '```js\nasync function loadConfig() {\n  console.log("Port:", 5173);\n}\nloadConfig();\n```';
    expect(sanitizeFixedCode(raw)).toBe(
      'async function loadConfig() {\n  console.log("Port:", 5173);\n}\nloadConfig();',
    );
  });

  it('rejects single-line fixedCode commented out with //', () => {
    const collapsedFix =
      "// Async JSON Parse Error async function loadConfig() { console.log('Fetching workspace config...'); const rawPayload = '{ \"port\": 5173, \"mode\": \"dev\" }'; const config = JSON.parse(rawPayload); console.log('Port:', config.port); } loadConfig();";

    const result = validateSandboxFixCode(collapsedFix);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe(INVALID_FIX_WARNING);
  });

  it('rejects single-line // wrapped inside markdown fences or escaped \\n', () => {
    expect(
      validateSandboxFixCode('```js\n// Async JSON Parse Error async function loadConfig() {}\n```').valid,
    ).toBe(false);
    expect(
      validateSandboxFixCode('// Async JSON Parse Error\\nasync function loadConfig() {}').valid,
    ).toBe(false);
  });

  it('rejects all-comment, empty, and semicolon-only snippets', () => {
    expect(validateSandboxFixCode('').valid).toBe(false);
    expect(validateSandboxFixCode('   \n  ').valid).toBe(false);
    expect(validateSandboxFixCode('// line 1\n// line 2').valid).toBe(false);
    expect(validateSandboxFixCode('/* block comment */\n; ;').valid).toBe(false);
  });

  it('accepts valid multi-line executable code with or without a header comment line', () => {
    const multiLineWithHeader = `// Fixed JSON payload
async function loadConfig() {
  const rawPayload = '{ "port": 5173, "mode": "dev" }';
  const config = JSON.parse(rawPayload);
  console.log('Port:', config.port);
}
loadConfig();`;

    expect(validateSandboxFixCode(multiLineWithHeader)).toEqual({ valid: true });
    expect(
      validateSandboxFixCode(
        'const upperName = response?.user?.name?.toUpperCase() ?? "Guest";',
      ),
    ).toEqual({ valid: true });
  });
});
