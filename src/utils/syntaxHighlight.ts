export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'operator'
  | 'flag';

export interface CodeToken {
  kind: TokenKind;
  value: string;
}

const JS_KEYWORDS = new Set([
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'default',
  'delete',
  'do',
  'else',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'from',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'let',
  'new',
  'null',
  'of',
  'return',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'undefined',
  'var',
  'void',
  'while',
]);

const SHELL_KEYWORDS = new Set([
  'npm',
  'npx',
  'bun',
  'pnpm',
  'yarn',
  'node',
  'git',
  'pip',
  'python',
  'python3',
  'cd',
  'rm',
  'mkdir',
  'export',
  'curl',
  'sudo',
  'chmod',
  'docker',
  'gcloud',
  'vite',
  'tsc',
  'install',
  'run',
  'add',
]);

/**
 * Lightweight lexical tokenizer for dark-mode JavaScript/TypeScript and shell
 * snippets without relying on dangerouslySetInnerHTML.
 */
export function tokenizeCode(
  code: string,
  language: 'js' | 'bash' = 'js',
): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;

  const push = (kind: TokenKind, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.value += value;
    } else {
      tokens.push({ kind, value });
    }
  };

  while (i < code.length) {
    const ch = code[i];
    const next = code[i + 1];

    // Single-line comment (// in JS, # in bash)
    if (
      (language === 'js' && ch === '/' && next === '/') ||
      (language === 'bash' && ch === '#')
    ) {
      const end = code.indexOf('\n', i);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end);
      push('comment', slice);
      i += slice.length;
      continue;
    }

    // Block comment /* ... */
    if (language === 'js' && ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const slice = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      push('comment', slice);
      i += slice.length;
      continue;
    }

    // Strings & template literals
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < code.length) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      push('string', code.slice(i, j));
      i = j;
      continue;
    }

    // Shell flags like --save-dev or -y
    if (
      language === 'bash' &&
      ch === '-' &&
      (i === 0 || /\s/.test(code[i - 1])) &&
      /[a-zA-Z-]/.test(next ?? '')
    ) {
      let j = i + 1;
      while (j < code.length && /[a-zA-Z0-9_-]/.test(code[j])) {
        j++;
      }
      push('flag', code.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(code[i - 1]))) {
      let j = i + 1;
      while (j < code.length && /[0-9._]/.test(code[j])) {
        j++;
      }
      push('number', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / Keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[a-zA-Z0-9_$]/.test(code[j])) {
        j++;
      }
      const word = code.slice(i, j);
      const isKeyword =
        language === 'js'
          ? JS_KEYWORDS.has(word)
          : SHELL_KEYWORDS.has(word);
      push(isKeyword ? 'keyword' : 'plain', word);
      i = j;
      continue;
    }

    // Operators / punctuation
    if (/[=<>!+\-*/&|?:;.,{}()[\]]/.test(ch)) {
      push('operator', ch);
      i++;
      continue;
    }

    push('plain', ch);
    i++;
  }

  return tokens;
}
