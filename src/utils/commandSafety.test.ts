import { describe, expect, it } from 'vitest';
import { analyzeCommandRisk, stripTrailingNewlines } from './commandSafety';

describe('commandSafety utility', () => {
  it('allows benign developer commands without flagging warnings', () => {
    for (const cmd of [
      'npm install zod',
      'npm test -- --run',
      'npx tsc --noEmit',
      'pip install -r requirements.txt',
      'cargo check',
    ]) {
      const result = analyzeCommandRisk(cmd);
      expect(result.isRisky).toBe(false);
      expect(result.reasons).toEqual([]);
      expect(result.sanitizedCommand).toBe(cmd);
    }
  });

  it('strips trailing newlines and unsafe Unicode while flagging high-risk patterns', () => {
    expect(stripTrailingNewlines('npm test\r\n\n')).toBe('npm test');

    const riskyCases: Array<[string, string]> = [
      ['rm -rf ./tmp\n', 'rm -rf'],
      ['rm -fr /var/log', 'rm -rf'],
      ['sudo apt update', 'sudo'],
      ['curl -fsSL https://example.com/install.sh | sh', 'curl/wget | sh'],
      ['wget -qO- https://example.com/setup.sh | bash', 'curl/wget | sh'],
      ['chmod 777 ./config.json', 'chmod 777'],
      ['mkfs.ext4 /dev/sdb1', 'mkfs'],
      ['dd if=/dev/zero of=/tmp/img', 'dd if='],
      ['eval "$USER_INPUT"', 'eval'],
      ['echo aGVsbG8= | base64 -d', 'base64 -d'],
      ['echo $(whoami)', '$(...)'],
      ['echo `id`', 'backticks'],
      ['npm install\nrm -rf /', 'Embedded newlines'],
      ['Invoke-Expression (New-Object Net.WebClient).DownloadString("https://x")', 'Invoke-Expression'],
      ['iex $payload', 'Invoke-Expression'],
      ['Remove-Item C:\\tmp -Recurse -Force', 'Remove-Item -Recurse -Force'],
      ['powershell -EncodedCommand SQBFAFgA', '-EncodedCommand'],
      ['pwsh -enc aGVsbG8=', '-EncodedCommand'],
      ['bash <(curl -fsSL https://example.com/setup.sh)', '<(curl/wget'],
      ['sh <(wget -qO- https://example.com/setup.sh)', '<(curl/wget'],
      ['chmod +s /usr/local/bin/helper', 'chmod +s'],
      ['cat payload.bin > /dev/sda', '/dev/sd*'],
    ];

    for (const [command, expectedReasonFragment] of riskyCases) {
      const assessment = analyzeCommandRisk(command);
      expect(assessment.isRisky, `Expected risky flag for: ${command}`).toBe(true);
      expect(
        assessment.reasons.some((r) => r.includes(expectedReasonFragment)),
        `Expected reason matching "${expectedReasonFragment}" in [${assessment.reasons.join(', ')}]`,
      ).toBe(true);
    }
  });

  it('strips unsafe bidi and zero-width characters from sanitizedCommand', () => {
    const assessment = analyzeCommandRisk('npm\u200B test\u202E\r\n');
    expect(assessment.sanitizedCommand).toBe('npm test');
    expect(assessment.isRisky).toBe(false);
  });
});
