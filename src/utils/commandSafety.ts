export interface CommandRiskAssessment {
  isRisky: boolean;
  reasons: string[];
  sanitizedCommand: string;
}

const UNSAFE_UNICODE_REGEX =
  /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u200B-\u200D\uFEFF]/g;

interface RiskRule {
  pattern: RegExp;
  reason: string;
}

const HIGH_RISK_RULES: RiskRule[] = [
  {
    pattern:
      /\brm\s+(?:-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\b|\brm\b[^\r\n]*(?:-r[^\r\n]*-f|-f[^\r\n]*-r|--recursive[^\r\n]*--force|--force[^\r\n]*--recursive)\b/i,
    reason: 'Recursive forced deletion (rm -rf)',
  },
  {
    pattern: /\bsudo\b/i,
    reason: 'Privileged execution (sudo)',
  },
  {
    pattern:
      /\b(?:curl|wget)\b[^\r\n]*\|[^\r\n]*(?:\bsudo\b[^\r\n]*)?\b(?:sh|bash|zsh|dash|ksh)\b/i,
    reason: 'Remote script piped to shell (curl/wget | sh)',
  },
  {
    pattern: /\bchmod\b[^\r\n]*(?:\b0?777\b|\ba\+rwx\b)/i,
    reason: 'World-writable permissions (chmod 777)',
  },
  {
    pattern: /\bmkfs(?:\.[a-z0-9_-]+)?\b/i,
    reason: 'Filesystem formatting command (mkfs)',
  },
  {
    pattern: /\bdd\s+[^\r\n]*\bif=/i,
    reason: 'Raw disk/block write (dd if=)',
  },
  {
    pattern: /(?:^|[;&|(\s])eval(?:\s|$)/i,
    reason: 'Dynamic shell evaluation (eval)',
  },
  {
    pattern: /\bbase64\b[^\r\n]*(?:-d|--decode)\b/i,
    reason: 'Obfuscated payload decoding (base64 -d)',
  },
  {
    pattern: /\$\([^)]*\)|`[^`]*`/,
    reason: 'Command substitution ($(...) or backticks)',
  },
  {
    pattern: /[\r\n]/,
    reason: 'Embedded newlines inside command',
  },
];

export function stripTrailingNewlines(command: string): string {
  return command.replace(/[\r\n]+$/g, '');
}

export function analyzeCommandRisk(command: string): CommandRiskAssessment {
  const withoutUnsafeUnicode = command.replace(UNSAFE_UNICODE_REGEX, '');
  const sanitizedCommand = stripTrailingNewlines(withoutUnsafeUnicode);

  if (!sanitizedCommand.trim()) {
    return {
      isRisky: false,
      reasons: [],
      sanitizedCommand: '',
    };
  }

  const reasons: string[] = [];
  for (const rule of HIGH_RISK_RULES) {
    if (rule.pattern.test(sanitizedCommand)) {
      reasons.push(rule.reason);
    }
  }

  return {
    isRisky: reasons.length > 0,
    reasons,
    sanitizedCommand,
  };
}
