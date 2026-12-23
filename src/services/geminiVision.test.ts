import { describe, expect, it, vi } from 'vitest';
import {
  BUGSIGHT_RESPONSE_SCHEMA,
  BUGSIGHT_SYSTEM_PROMPT,
  BugSightGeminiError,
  GEMINI_VISION_MODEL,
  analyzeFrameWithGemini,
  analyzeSandboxWithGemini,
  buildAnalysisPrompt,
  classifyGeminiError,
  isNewBugError,
  parseGeminiVisionJson,
  pushRecentError,
} from './geminiVision';

describe('geminiVision service', () => {
  it('uses gemini-helium as the active vision model', () => {
    expect(GEMINI_VISION_MODEL).toBe('gemini-helium');
  });

  it('parses quiet has_error=false JSON responses cleanly', () => {
    const result = parseGeminiVisionJson(
      JSON.stringify({
        has_error: false,
        error_id: 'ignored',
        error_title: 'ignored',
        voice_summary: 'ignored',
        root_cause: 'ignored',
        fixed_code: 'ignored',
        terminal_command: 'ignored',
      }),
    );

    expect(result).toEqual({
      has_error: false,
      error_id: '',
      error_title: '',
      voice_summary: '',
      root_cause: '',
      fixed_code: '',
      terminal_command: '',
    });
  });

  it('parses bug detections and normalizes error_id to kebab-case', () => {
    const result = parseGeminiVisionJson(
      '```json\n' +
        JSON.stringify({
          has_error: true,
          error_id: 'TypeError_Undefined_UserProfile',
          error_title: 'Undefined User Profile Access',
          voice_summary:
            'Guard userProfile with optional chaining before accessing name.',
          root_cause:
            'userProfile is undefined when accessing userProfile.name on line 4.',
          fixed_code: 'const displayName = userProfile?.name?.toUpperCase() ?? "";',
          terminal_command: '',
        }) +
        '\n```',
    );

    expect(result.has_error).toBe(true);
    expect(result.error_id).toBe('typeerror-undefined-userprofile');
    expect(result.error_title).toBe('Undefined User Profile Access');
    expect(result.terminal_command).toBe('');
  });

  it('throws invalid_response BugSightGeminiError on malformed JSON', () => {
    expect(() => parseGeminiVisionJson('not-json')).toThrowError(
      BugSightGeminiError,
    );
    try {
      parseGeminiVisionJson('{"foo": 1}');
    } catch (err) {
      expect(err).toBeInstanceOf(BugSightGeminiError);
      expect((err as BugSightGeminiError).banner.kind).toBe('invalid_response');
    }
  });

  it('includes last 3 recent errors in prompt and deduplicates repeats', () => {
    let recent = [
      { error_id: 'bug-1', error_title: 'First Bug' },
      { error_id: 'bug-2', error_title: 'Second Bug' },
      { error_id: 'bug-3', error_title: 'Third Bug' },
    ];

    const prompt = buildAnalysisPrompt('screen', recent, 'Screen pixel diff: 12.0%.');
    expect(prompt).toContain('bug-1: "First Bug"');
    expect(prompt).toContain('bug-2: "Second Bug"');
    expect(prompt).toContain('bug-3: "Third Bug"');

    expect(
      isNewBugError(
        {
          has_error: true,
          error_id: 'bug-2',
          error_title: 'Second Bug',
          voice_summary: 'v',
          root_cause: 'r',
          fixed_code: '',
          terminal_command: '',
        },
        recent,
      ),
    ).toBe(false);

    // Adding bug-4 pushes bug-3 out of the rolling 3-error window
    recent = pushRecentError(recent, {
      error_id: 'bug-4',
      error_title: 'Fourth Bug',
    });
    expect(recent.map((r) => r.error_id)).toEqual(['bug-4', 'bug-1', 'bug-2']);
  });

  it('calls @google/genai interactions.create with inline JPEG and strict JSON schema', async () => {
    const createMock = vi.fn().mockResolvedValue({
      status: 'completed',
      output_text: JSON.stringify({
        has_error: true,
        error_id: 'missing-package-zod',
        error_title: 'Missing Zod Dependency',
        voice_summary: 'Install zod in your workspace to resolve the import error.',
        root_cause: 'Vite cannot resolve the zod import because it is not installed.',
        fixed_code: '',
        terminal_command: 'npm install zod',
      }),
    });

    const result = await analyzeFrameWithGemini({
      apiKey: 'AIzaTestKey123',
      imageDataUrl: 'data:image/jpeg;base64,QUJDRA==',
      source: 'screen',
      changePercent: 9.2,
      recentErrors: [{ error_id: 'prev-err', error_title: 'Previous Error' }],
      clientFactory: () => ({ interactions: { create: createMock } }),
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    const callArg = createMock.mock.calls[0][0];
    expect(callArg.model).toBe('gemini-helium');
    expect(callArg.store).toBe(false);
    expect(callArg.system_instruction).toBe(BUGSIGHT_SYSTEM_PROMPT);
    expect(callArg.response_format).toEqual({
      type: 'text',
      mime_type: 'application/json',
      schema: BUGSIGHT_RESPONSE_SCHEMA,
    });
    expect(callArg.input).toEqual([
      expect.objectContaining({
        type: 'text',
        text: expect.stringContaining('prev-err: "Previous Error"'),
      }),
      {
        type: 'image',
        data: 'QUJDRA==',
        mime_type: 'image/jpeg',
        resolution: 'high',
      },
    ]);
    expect(result.terminal_command).toBe('npm install zod');
  });

  it('fails gracefully on missing API key before calling SDK', async () => {
    await expect(
      analyzeSandboxWithGemini({
        apiKey: '   ',
        code: 'x.y',
        errorMessage: 'ReferenceError: x is not defined',
        recentErrors: [],
      }),
    ).rejects.toMatchObject({
      banner: {
        kind: 'missing_key',
      },
    });
  });

  it('classifies invalid API keys and 429 rate limits clearly', () => {
    const invalidKeyBanner = classifyGeminiError({
      status: 400,
      message: 'API_KEY_INVALID: API key not valid. Please pass a valid API key.',
    });
    expect(invalidKeyBanner.kind).toBe('invalid_key');

    const unauthorizedBanner = classifyGeminiError({
      status: 401,
      message: 'Request had invalid authentication credentials.',
    });
    expect(unauthorizedBanner.kind).toBe('invalid_key');

    const rateLimitBanner = classifyGeminiError({
      status: 429,
      message: 'RESOURCE_EXHAUSTED: Quota exceeded.',
    });
    expect(rateLimitBanner.kind).toBe('rate_limit');

    const networkBanner = classifyGeminiError(new TypeError('Failed to fetch'));
    expect(networkBanner.kind).toBe('network');
  });
});
