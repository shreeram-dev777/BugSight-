import { useMemo } from 'react';
import { tokenizeCode, type TokenKind } from '../utils/syntaxHighlight';

interface CodeBlockProps {
  code: string;
  language?: 'js' | 'bash';
  wrap?: boolean;
  className?: string;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-slate-100',
  keyword: 'text-amber-200 font-medium',
  string: 'text-emerald-300',
  comment: 'text-slate-400 italic',
  number: 'text-amber-300',
  operator: 'text-slate-300',
  flag: 'text-emerald-200',
};

export function CodeBlock({
  code,
  language = 'js',
  wrap = true,
  className = '',
}: CodeBlockProps) {
  const tokens = useMemo(() => tokenizeCode(code, language), [code, language]);

  return (
    <pre
      className={`min-w-0 max-w-full font-mono mono-slashed slashed-zero text-xs leading-relaxed ${
        wrap
          ? 'whitespace-pre-wrap break-words'
          : 'overflow-x-auto whitespace-pre'
      } ${className}`}
    >
      <code>
        {tokens.map((token, idx) => (
          <span
            key={idx}
            data-token={token.kind}
            className={TOKEN_CLASSES[token.kind]}
          >
            {token.value}
          </span>
        ))}
      </code>
    </pre>
  );
}
