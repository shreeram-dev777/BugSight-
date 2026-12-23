import { describe, expect, it } from 'vitest';
import {
  COOLDOWN_MS,
  DIFF_HEIGHT,
  DIFF_WIDTH,
  computePixelDiffPercent,
  computeTarget720pDimensions,
  getCooldownRemainingMs,
  shouldTriggerAnalysis,
} from './frameDiff';

function makeFrame(
  pixelCount: number,
  rgba: [number, number, number, number] = [20, 25, 35, 255],
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(pixelCount * 4);
  for (let i = 0; i < pixelCount * 4; i += 4) {
    buf[i] = rgba[0];
    buf[i + 1] = rgba[1];
    buf[i + 2] = rgba[2];
    buf[i + 3] = rgba[3];
  }
  return buf;
}

describe('computePixelDiffPercent', () => {
  const totalPixels = DIFF_WIDTH * DIFF_HEIGHT; // 2304

  it('returns 0 for identical 64x36 frames', () => {
    const frameA = makeFrame(totalPixels);
    const frameB = makeFrame(totalPixels);
    expect(computePixelDiffPercent(frameA, frameB)).toBe(0);
  });

  it('returns 100 when all pixels change significantly', () => {
    const frameA = makeFrame(totalPixels, [0, 0, 0, 255]);
    const frameB = makeFrame(totalPixels, [255, 255, 255, 255]);
    expect(computePixelDiffPercent(frameA, frameB)).toBe(100);
  });

  it('ignores sub-threshold codec shimmer below noise floor', () => {
    const frameA = makeFrame(totalPixels, [100, 100, 100, 255]);
    const frameB = makeFrame(totalPixels, [108, 106, 105, 255]); // mean delta 6.3 <= 12
    expect(computePixelDiffPercent(frameA, frameB)).toBe(0);
  });

  it('computes exact percentage when a subset of pixels changes', () => {
    const frameA = makeFrame(totalPixels, [0, 0, 0, 255]);
    const frameB = makeFrame(totalPixels, [0, 0, 0, 255]);

    // Change 115 out of 2304 pixels (~4.99%)
    for (let p = 0; p < 115; p++) {
      const idx = p * 4;
      frameB[idx] = 200;
      frameB[idx + 1] = 200;
      frameB[idx + 2] = 200;
    }

    const diff = computePixelDiffPercent(frameA, frameB);
    expect(diff).toBeCloseTo(4.99, 2);
  });

  it('returns 0 safely on empty or mismatched buffers', () => {
    expect(
      computePixelDiffPercent(new Uint8ClampedArray(0), new Uint8ClampedArray(0)),
    ).toBe(0);
    expect(
      computePixelDiffPercent(makeFrame(10), makeFrame(12)),
    ).toBe(0);
  });
});

describe('computeTarget720pDimensions', () => {
  it('scales 1080p down to exact 1280x720', () => {
    expect(computeTarget720pDimensions(1920, 1080)).toEqual({
      width: 1280,
      height: 720,
    });
  });

  it('preserves aspect ratio for ultrawide and 16:10 displays', () => {
    expect(computeTarget720pDimensions(2560, 1600)).toEqual({
      width: 1152,
      height: 720,
    });
    expect(computeTarget720pDimensions(3440, 1440)).toEqual({
      width: 1280,
      height: 536,
    });
  });

  it('does not upscale sources smaller than 720p', () => {
    expect(computeTarget720pDimensions(800, 600)).toEqual({
      width: 800,
      height: 600,
    });
  });
});

describe('shouldTriggerAnalysis & getCooldownRemainingMs', () => {
  it('triggers when change exceeds 4% and no prior analysis ran', () => {
    expect(
      shouldTriggerAnalysis({
        changePercent: 4.1,
        lastAnalysisAt: 0,
        now: 1000,
        isAnalyzing: false,
      }),
    ).toBe(true);
  });

  it('does not trigger at or below 4%', () => {
    expect(
      shouldTriggerAnalysis({
        changePercent: 4,
        lastAnalysisAt: 0,
        now: 5000,
        isAnalyzing: false,
      }),
    ).toBe(false);
  });

  it('enforces 4-second cooldown between triggers', () => {
    const last = 10_000;
    expect(
      shouldTriggerAnalysis({
        changePercent: 18,
        lastAnalysisAt: last,
        now: last + COOLDOWN_MS - 1,
        isAnalyzing: false,
      }),
    ).toBe(false);

    expect(
      shouldTriggerAnalysis({
        changePercent: 18,
        lastAnalysisAt: last,
        now: last + COOLDOWN_MS,
        isAnalyzing: false,
      }),
    ).toBe(true);
  });

  it('blocks overlapping triggers while analyzing', () => {
    expect(
      shouldTriggerAnalysis({
        changePercent: 50,
        lastAnalysisAt: 0,
        now: 20_000,
        isAnalyzing: true,
      }),
    ).toBe(false);
  });

  it('computes remaining cooldown milliseconds accurately', () => {
    expect(getCooldownRemainingMs(0, 5000)).toBe(0);
    expect(getCooldownRemainingMs(10_000, 11_500)).toBe(2500);
    expect(getCooldownRemainingMs(10_000, 15_000)).toBe(0);
  });
});
