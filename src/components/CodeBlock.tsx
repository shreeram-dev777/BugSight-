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
  keyword: 'text-sky-300 font-medium',
  string: 'text-emerald-300',
  comment: 'text-slate-500 italic',
  number: 'text-amber-300',
  operator: 'text-slate-400',
  flag: 'text-amber-200',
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
      className={`font-mono text-xs leading-relaxed ${
        wrap
          ? 'whitespace-pre-wrap break-words'
          : 'overflow-x-auto whitespace-pre'
      } ${className}`}
    >
      <code>
        {tokens.map((token, idx) => (
          <span key={idx} className={TOKEN_CLASSES[token.kind]}>
            {token.value}
          </span>
        ))}
      </code>
    </pre>
  );
}
