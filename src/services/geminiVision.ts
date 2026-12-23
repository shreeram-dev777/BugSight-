import { ApiError, GoogleGenAI } from '@google/genai';
import type {
  ApiBannerError,
  GeminiBugAnalysis,
  RecentErrorContext,
} from '../types/bugsight';

/**
 * Uses `gemini-helium` in place of deprecated `gemini-2.5-flash` per
 * Google GenAI SDK migration rules.
 */
export const GEMINI_VISION_MODEL = 'gemini-helium';
export const MAX_RECENT_ERRORS = 3;

export const BUGSIGHT_SYSTEM_PROMPT = `You are BugSight, a proactive AI pair programmer watching the developer's IDE, code editor, or terminal.

Analyze the captured view and follow these rules strictly:
1. ONLY report genuine code bugs, syntax errors, compiler or type checker errors, uncaught runtime exceptions, or failing terminal/build/test output clearly visible in the capture.
2. Stay quiet (set has_error to false and all string fields to "") when the developer is typing normally, editing incomplete lines without an error diagnostic, browsing docs, or viewing passing/healthy output.
3. Never invent issues or nitpick formatting, comments, or style preferences.
4. Check the recently reported error_ids and titles provided in the prompt. If the visible error is the exact same unresolved bug already listed there, set has_error to false and leave all string fields empty ("") so you do not repeatedly alert on it.
5. When has_error is true:
   - error_id: short kebab-case slug uniquely identifying the specific bug (e.g. "ts-undefined-user-name", "missing-module-zod").
   - error_title: short 3-6 word title.
   - voice_summary: 1 crisp spoken sentence strictly under 20 words explaining the bug and the fix.
   - root_cause: concise 1-2 sentence explanation of why it happened.
   - fixed_code: corrected code snippet if applicable (when analyzing JS sandbox code, provide the complete corrected runnable snippet so it can be applied directly back into the sandbox), otherwise "".
   - terminal_command: exact terminal command to fix it if applicable, otherwise "".`;

export const BUGSIGHT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    has_error: {
      type: 'boolean',
      description:
        'True only if a genuine code bug, syntax error, exception, or failing terminal error is clearly visible.',
    },
    error_id: {
      type: 'string',
      description:
        'Short kebab-case slug identifying the specific bug, or empty string when has_error is false.',
    },
    error_title: {
      type: 'string',
      description:
        'Short 3-6 word title describing the bug, or empty string when has_error is false.',
    },
    voice_summary: {
      type: 'string',
      description:
        'One crisp spoken sentence under 20 words explaining the bug and fix, or empty string when has_error is false.',
    },
    root_cause: {
      type: 'string',
      description:
        'Concise 1-2 sentence explanation of the root cause, or empty string when has_error is false.',
    },
    fixed_code: {
      type: 'string',
      description: 'Corrected code snippet if applicable, otherwise empty string.',
    },
    terminal_command: {
      type: 'string',
      description:
        'Exact terminal fix command if applicable, otherwise empty string.',
    },
  },
  required: [
    'has_error',
    'error_id',
    'error_title',
    'voice_summary',
    'root_cause',
    'fixed_code',
    'terminal_command',
  ],
} as const;

export class BugSightGeminiError extends Error {
  readonly banner: ApiBannerError;

  constructor(banner: ApiBannerError) {
    super(banner.message);
    this.name = 'BugSightGeminiError';
    this.banner = banner;
  }
}

export function toKebabSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function extractBase64FromDataUrl(dataUrl: string): {
  base64: string;
  mimeType: string;
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  if (!match) {
    throw new BugSightGeminiError({
      kind: 'invalid_response',
      title: 'Frame Encoding Error',
      message: 'Captured image frame was not a valid base64 data URL.',
      timestamp: Date.now(),
    });
  }
  return {
    mimeType: match[1],
    base64: match[2],
  };
}

export function buildAnalysisPrompt(
  source: 'screen' | 'photo' | 'sandbox',
  recentErrors: RecentErrorContext[],
  extraContext?: string,
): string {
  const sourceLabel =
    source === 'screen'
      ? 'Live desktop IDE/terminal screen capture'
      : source === 'photo'
        ? 'Uploaded/snapped photo of a code editor or terminal screen'
        : 'JavaScript sandbox code and runtime error output';

  const recentSection =
    recentErrors.length > 0
      ? `\n\nRecently reported errors (last ${recentErrors.length} — DO NOT re-alert if one of these same unresolved bugs is still what is shown; return has_error: false instead):\n${recentErrors
          .slice(0, MAX_RECENT_ERRORS)
          .map((item) => `- ${item.error_id}: "${item.error_title}"`)
          .join('\n')}`
      : '\n\nRecently reported errors: none yet.';

  return [
    `Source: ${sourceLabel}.`,
    extraContext ? `\n${extraContext}` : '',
    recentSection,
    '\nReturn strict JSON matching the schema.',
  ]
    .filter(Boolean)
    .join('');
}

export function parseGeminiVisionJson(rawText: string): GeminiBugAnalysis {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    throw new BugSightGeminiError({
      kind: 'invalid_response',
      title: 'Empty Model Response',
      message: 'Gemini returned an empty response while analyzing this frame.',
      timestamp: Date.now(),
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new BugSightGeminiError({
      kind: 'invalid_response',
      title: 'Malformed Structured Response',
      message: 'Gemini output was not valid JSON matching the BugSight schema.',
      timestamp: Date.now(),
    });
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BugSightGeminiError({
      kind: 'invalid_response',
      title: 'Unexpected Response Shape',
      message: 'Gemini JSON response was not an object.',
      timestamp: Date.now(),
    });
  }

  const record = parsed as Record<string, unknown>;
  if (typeof record.has_error !== 'boolean') {
    throw new BugSightGeminiError({
      kind: 'invalid_response',
      title: 'Schema Validation Failed',
      message: 'Gemini response omitted required boolean field "has_error".',
      timestamp: Date.now(),
    });
  }

  if (!record.has_error) {
    return {
      has_error: false,
      error_id: '',
      error_title: '',
      voice_summary: '',
      root_cause: '',
      fixed_code: '',
      terminal_command: '',
    };
  }

  const asString = (val: unknown): string =>
    typeof val === 'string' ? val.trim() : '';

  const errorTitle = asString(record.error_title) || 'Code Error Detected';
  const errorId =
    toKebabSlug(asString(record.error_id)) ||
    toKebabSlug(errorTitle) ||
    'detected-bug';
  const rootCause =
    asString(record.root_cause) || 'An error diagnostic was detected on screen.';
  const voiceSummary =
    asString(record.voice_summary) || `${errorTitle}. ${rootCause}`;

  return {
    has_error: true,
    error_id: errorId,
    error_title: errorTitle,
    voice_summary: voiceSummary,
    root_cause: rootCause,
    fixed_code: asString(record.fixed_code),
    terminal_command: asString(record.terminal_command),
  };
}

export function isNewBugError(
  analysis: GeminiBugAnalysis,
  recentErrors: RecentErrorContext[],
): boolean {
  if (!analysis.has_error || !analysis.error_id) return false;
  return !recentErrors.some((entry) => entry.error_id === analysis.error_id);
}

export function pushRecentError(
  recentErrors: RecentErrorContext[],
  next: RecentErrorContext,
  maxItems: number = MAX_RECENT_ERRORS,
): RecentErrorContext[] {
  const filtered = recentErrors.filter(
    (entry) => entry.error_id !== next.error_id,
  );
  return [next, ...filtered].slice(0, maxItems);
}

export function classifyGeminiError(error: unknown): ApiBannerError {
  if (error instanceof BugSightGeminiError) {
    return error.banner;
  }

  const timestamp = Date.now();
  const errObj =
    error && typeof error === 'object'
      ? (error as {
          status?: unknown;
          statusCode?: unknown;
          message?: unknown;
          body?: unknown;
        })
      : null;

  const status =
    error instanceof ApiError
      ? error.status
      : typeof errObj?.status === 'number'
        ? errObj.status
        : typeof errObj?.statusCode === 'number'
          ? errObj.statusCode
          : undefined;

  const msgPart =
    error instanceof Error
      ? error.message
      : typeof errObj?.message === 'string'
        ? errObj.message
        : String(error ?? 'Unknown error');
  const bodyPart = typeof errObj?.body === 'string' ? ` ${errObj.body}` : '';
  const rawMessage = `${msgPart}${bodyPart}`.trim();
  const lower = rawMessage.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    (status === 400 &&
      (lower.includes('api_key_invalid') ||
        lower.includes('api key not valid') ||
        lower.includes('invalid api key'))) ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthenticated') ||
    lower.includes('permission_denied')
  ) {
    return {
      kind: 'invalid_key',
      title: 'Invalid or Unauthorized Gemini API Key',
      message:
        'Gemini rejected your API key. Open Settings to update or replace your key.',
      timestamp,
    };
  }

  if (
    status === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      kind: 'rate_limit',
      title: 'Gemini API Rate Limit Reached',
      message:
        'Too many requests in a short window. BugSight paused triggers for 15s to cool down.',
      timestamp,
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('err_internet_disconnected')
  ) {
    return {
      kind: 'network',
      title: 'Network Error Reaching Gemini API',
      message:
        'Unable to reach the Gemini API from this browser. Check connectivity and try again.',
      timestamp,
    };
  }

  return {
    kind: 'unknown',
    title: 'Gemini Analysis Failed',
    message: rawMessage || 'An unexpected error occurred during Gemini analysis.',
    timestamp,
  };
}

export interface InteractionsClientLike {
  interactions: {
    create(params: Record<string, unknown>): Promise<{
      output_text?: string;
      status?: string;
      errors?: Array<{ message?: string }>;
      steps?: Array<{
        type?: string;
        content?: Array<{ type?: string; text?: string }>;
      }>;
    }>;
  };
}

export type ClientFactory = (apiKey: string) => InteractionsClientLike;

const defaultClientFactory: ClientFactory = (apiKey: string) =>
  new GoogleGenAI({ apiKey }) as unknown as InteractionsClientLike;

function extractInteractionOutputText(response: {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text;
  }

  const textParts: string[] = [];
  for (const step of response.steps ?? []) {
    if (step.type === 'model_output') {
      for (const item of step.content ?? []) {
        if (item.type === 'text' && typeof item.text === 'string') {
          textParts.push(item.text);
        }
      }
    }
  }
  return textParts.join('\n').trim();
}

export interface AnalyzeFrameWithGeminiParams {
  apiKey: string;
  imageDataUrl: string;
  source: 'screen' | 'photo';
  recentErrors: RecentErrorContext[];
  changePercent?: number;
  clientFactory?: ClientFactory;
}

export async function analyzeFrameWithGemini({
  apiKey,
  imageDataUrl,
  source,
  recentErrors,
  changePercent,
  clientFactory = defaultClientFactory,
}: AnalyzeFrameWithGeminiParams): Promise<GeminiBugAnalysis> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new BugSightGeminiError({
      kind: 'missing_key',
      title: 'Gemini API Key Required',
      message:
        'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to run live vision analysis.',
      timestamp: Date.now(),
    });
  }

  const { base64, mimeType } = extractBase64FromDataUrl(imageDataUrl);
  const deltaHint =
    source === 'screen' && typeof changePercent === 'number'
      ? `Screen pixel diff: ${changePercent.toFixed(1)}%.`
      : undefined;

  const prompt = buildAnalysisPrompt(source, recentErrors, deltaHint);
  const ai = clientFactory(trimmedKey);

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_VISION_MODEL,
      store: false,
      system_instruction: BUGSIGHT_SYSTEM_PROMPT,
      input: [
        { type: 'text', text: prompt },
        {
          type: 'image',
          data: base64,
          mime_type: mimeType,
          resolution: 'high',
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BUGSIGHT_RESPONSE_SCHEMA,
      },
    });

    if (interaction.status === 'failed' && interaction.errors?.length) {
      throw new Error(interaction.errors[0]?.message || 'Gemini interaction failed.');
    }

    const rawText = extractInteractionOutputText(interaction);
    return parseGeminiVisionJson(rawText);
  } catch (err) {
    throw new BugSightGeminiError(classifyGeminiError(err));
  }
}

export interface AnalyzeSandboxWithGeminiParams {
  apiKey: string;
  code: string;
  errorMessage: string;
  stack?: string;
  recentErrors: RecentErrorContext[];
  clientFactory?: ClientFactory;
}

export async function analyzeSandboxWithGemini({
  apiKey,
  code,
  errorMessage,
  stack,
  recentErrors,
  clientFactory = defaultClientFactory,
}: AnalyzeSandboxWithGeminiParams): Promise<GeminiBugAnalysis> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new BugSightGeminiError({
      kind: 'missing_key',
      title: 'Gemini API Key Required',
      message:
        'Paste your Gemini API key in Settings (or configure VITE_GEMINI_API_KEY in .env) to analyze sandbox errors.',
      timestamp: Date.now(),
    });
  }

  const sandboxContext = [
    `Runtime Error: ${errorMessage}`,
    stack ? `Stack:\n${stack}` : '',
    `Code:\n\`\`\`js\n${code}\n\`\`\``,
  ]
    .filter(Boolean)
    .join('\n\n');

  const prompt = buildAnalysisPrompt('sandbox', recentErrors, sandboxContext);
  const ai = clientFactory(trimmedKey);

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_VISION_MODEL,
      store: false,
      system_instruction: BUGSIGHT_SYSTEM_PROMPT,
      input: prompt,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BUGSIGHT_RESPONSE_SCHEMA,
      },
    });

    if (interaction.status === 'failed' && interaction.errors?.length) {
      throw new Error(interaction.errors[0]?.message || 'Gemini interaction failed.');
    }

    const rawText = extractInteractionOutputText(interaction);
    return parseGeminiVisionJson(rawText);
  } catch (err) {
    throw new BugSightGeminiError(classifyGeminiError(err));
  }
}
