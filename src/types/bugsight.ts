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
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  category: LogCategory;
  message: string;
  detail?: string;
  meta?: ActivityLogMeta;
}

export interface GeminiBugAnalysis {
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
}

export interface BugAlert extends GeminiBugAnalysis {
  id: string;
  source: AnalysisSource;
  timestamp: number;
  approvedCode: boolean;
  approvedCommand: boolean;
  appliedFix: boolean;
  verifiedFixed: boolean;
  previewUrl?: string;
  meta?: {
    width?: number;
    height?: number;
    sizeKb?: number;
    changePercent?: number;
    sandboxError?: string;
  };
}

export interface ToastMessage {
  id: string;
  text: string;
  detail?: string;
  tone?: 'success' | 'info' | 'error';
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
  source: 'localStorage' | 'env' | 'none';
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
