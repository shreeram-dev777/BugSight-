export const DIFF_WIDTH = 64;
export const DIFF_HEIGHT = 36;
export const DEFAULT_PIXEL_NOISE_FLOOR = 12;
export const CHANGE_THRESHOLD_PERCENT = 4;
export const COOLDOWN_MS = 4000;
export const MAX_CAPTURE_WIDTH = 1280;
export const MAX_CAPTURE_HEIGHT = 720;
export const JPEG_QUALITY = 0.82;

/**
 * Computes percentage of pixels (0..100) whose mean RGB channel delta exceeds
 * `pixelNoiseFloor` between two RGBA buffers of identical dimensions.
 */
export function computePixelDiffPercent(
  prev: Uint8ClampedArray,
  curr: Uint8ClampedArray,
  pixelNoiseFloor: number = DEFAULT_PIXEL_NOISE_FLOOR,
): number {
  if (prev.length === 0 || prev.length !== curr.length) {
    return 0;
  }

  const totalPixels = Math.floor(prev.length / 4);
  if (totalPixels === 0) return 0;

  let changedPixels = 0;
  for (let i = 0; i < totalPixels * 4; i += 4) {
    const deltaR = Math.abs(curr[i] - prev[i]);
    const deltaG = Math.abs(curr[i + 1] - prev[i + 1]);
    const deltaB = Math.abs(curr[i + 2] - prev[i + 2]);
    const meanDelta = (deltaR + deltaG + deltaB) / 3;

    if (meanDelta > pixelNoiseFloor) {
      changedPixels++;
    }
  }

  return Number(((changedPixels / totalPixels) * 100).toFixed(2));
}

/**
 * Scales source dimensions proportionally to fit within 1280x720 (~720p)
 * without upscaling smaller sources.
 */
export function computeTarget720pDimensions(
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { width: 0, height: 0 };
  }

  const scale = Math.min(
    1,
    MAX_CAPTURE_WIDTH / sourceWidth,
    MAX_CAPTURE_HEIGHT / sourceHeight,
  );

  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

export interface TriggerCheckParams {
  changePercent: number;
  lastAnalysisAt: number;
  now: number;
  isAnalyzing: boolean;
  cooldownMs?: number;
}

/**
 * Returns true only when visual change strictly exceeds 4%, the cooldown
 * window (default 4s) has elapsed since the previous analysis, and no analysis is running.
 */
export function shouldTriggerAnalysis({
  changePercent,
  lastAnalysisAt,
  now,
  isAnalyzing,
  cooldownMs = COOLDOWN_MS,
}: TriggerCheckParams): boolean {
  if (isAnalyzing) return false;
  if (changePercent <= CHANGE_THRESHOLD_PERCENT) return false;
  if (lastAnalysisAt > 0 && now - lastAnalysisAt < cooldownMs) return false;
  return true;
}

export function getCooldownRemainingMs(
  lastAnalysisAt: number,
  now: number,
  cooldownMs: number = COOLDOWN_MS,
): number {
  if (lastAnalysisAt <= 0) return 0;
  return Math.max(0, cooldownMs - (now - lastAnalysisAt));
}
