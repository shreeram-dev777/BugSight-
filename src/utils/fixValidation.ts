import { tokenizeCode } from './syntaxHighlight';

export interface FixValidationResult {
  valid: boolean;
  reason?: string;
  detail?: string;
}

export const INVALID_FIX_WARNING =
  'Invalid fix format received from Gemini — please retry';

/**
 * Strips accidental outer Markdown code fences while preserving indentation and
 * normalizing line endings.
 */
export function sanitizeFixedCode(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, '\n').trim();
  const fenceMatch = normalized.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n?```$/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return normalized;
}

/**
 * Validates that a JavaScript fix snippet is actually runnable and cannot
 * silently pass verification as a single commented-out line or all-comment
 * no-op.
 */
export function validateSandboxFixCode(rawCode: string): FixValidationResult {
  const normalized = sanitizeFixedCode(rawCode);
  if (!normalized) {
    return {
      valid: false,
      reason: INVALID_FIX_WARNING,
      detail: 'Suggested fix is empty and contains no executable code.',
    };
  }

  const lines = normalized.split('\n');
  if (lines.length === 1 && lines[0].trimStart().startsWith('//')) {
    return {
      valid: false,
      reason: INVALID_FIX_WARNING,
      detail:
        'Suggested fix was collapsed onto a single // comment line with no executable statements.',
    };
  }

  const tokens = tokenizeCode(normalized, 'js');
  const hasExecutableToken = tokens.some(
    (token) =>
      token.kind !== 'comment' && token.value.replace(/[;\s]/g, '').length > 0,
  );

  if (!hasExecutableToken) {
    return {
      valid: false,
      reason: INVALID_FIX_WARNING,
      detail:
        'Suggested fix contains only comments or empty statements and cannot verify a runtime fix.',
    };
  }

  return { valid: true };
}
