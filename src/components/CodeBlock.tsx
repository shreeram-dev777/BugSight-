import { useMemo } from 'react';
import { tokenizeCode, type TokenKind } from '../utils/syntaxHighlight';

interface CodeBlockProps {
  code: string;
  language?: 'js' | 'bash';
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
  className = '',
}: CodeBlockProps) {
  const tokens = useMemo(() => tokenizeCode(code, language), [code, language]);

  return (
    <pre
      className={`overflow-x-auto font-mono text-xs leading-relaxed ${className}`}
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
