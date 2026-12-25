export type EngineStatus = 'idle' | 'watching' | 'cooldown' | 'analyzing';

export type AnalysisSource = 'screen' | 'photo' | 'sandbox';

export type LogCategory = 'analysis' | 'capture' | 'voice' | 'system' | 'sandbox';

export interface ActivityLogMeta {
  changePercent?: number;
  width?: number;
  height?: number;
  sizeKb?: number;
  source?: AnalysisSource;
  previewUrl?: string;
  bugId?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  category: LogCategory;
  message: string;
  detail?: string;
  meta?: ActivityLogMeta;
}

export type GeminiAnalysisStatus = 'quiet' | 'bug' | 'suppressed';

export interface GeminiBugAnalysis {
  status?: GeminiAnalysisStatus;
  has_error: boolean;
  error_id: string;
  error_title: string;
  voice_summary: string;
  root_cause: string;
  fixed_code: string;
  terminal_command: string;
}

export interface RecentErrorContext {
  error_id: string;
  error_title: string;
  sandboxError?: string;
}

export interface BugAlert extends GeminiBugAnalysis {
  id: string;
  source: AnalysisSource;
  timestamp: number;
  approvedCode: boolean;
  approvedCommand: boolean;
  appliedFix: boolean;
  verifiedFixed: boolean;
  fixValidationError?: string;
  previewUrl?: string;
  meta?: {
    width?: number;
    height?: number;
    sizeKb?: number;
    changePercent?: number;
    sandboxError?: string;
  };
}

export type AnalysisOutcome =
  | {
      status: 'quiet';
      source: AnalysisSource;
    }
  | {
      status: 'suppressed';
      bugId: string;
      title?: string;
      source: AnalysisSource;
    }
  | {
      status: 'detected';
      bugId: string;
      source: AnalysisSource;
      alert: BugAlert;
    };

export interface ToastMessage {
  id: string;
  text: string;
  detail?: string;
  tone?: 'success' | 'info' | 'warning' | 'error';
}

export type GeminiErrorKind =
  | 'missing_key'
  | 'invalid_key'
  | 'rate_limit'
  | 'network'
  | 'invalid_response'
  | 'unknown';

export interface ApiBannerError {
  kind: GeminiErrorKind;
  title: string;
  message: string;
  timestamp: number;
}

export interface ApiKeyResolution {
  key: string;
  source: 'sessionStorage' | 'localStorage' | 'env' | 'none';
}

export interface CompressedFrame {
  imageDataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

export interface SandboxConsoleItem {
  id: string;
  level: 'log' | 'warn' | 'error';
  message: string;
  stack?: string;
  timestamp: number;
}
