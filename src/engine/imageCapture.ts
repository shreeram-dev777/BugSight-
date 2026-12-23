import type { CompressedFrame } from '../types/bugsight';
import { computeTarget720pDimensions, JPEG_QUALITY } from './frameDiff';

export function estimateDataUrlSizeKb(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(',');
  const base64Length = commaIndex >= 0 ? dataUrl.length - commaIndex - 1 : dataUrl.length;
  const approxBytes = (base64Length * 3) / 4;
  return Math.max(1, Math.round(approxBytes / 1024));
}

export function captureCompressedJpegFromSource(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  reusableCanvas?: HTMLCanvasElement,
): CompressedFrame {
  const { width, height } = computeTarget720pDimensions(sourceWidth, sourceHeight);
  if (width === 0 || height === 0) {
    throw new Error('Cannot capture frame from an empty media source.');
  }

  const canvas = reusableCanvas ?? document.createElement('canvas');
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for JPEG compression.');
  }

  ctx.drawImage(source, 0, 0, width, height);
  const imageDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);

  return {
    imageDataUrl,
    width,
    height,
    sizeKb: estimateDataUrlSizeKb(imageDataUrl),
  };
}

export async function compressImageFileTo720pJpeg(
  file: File,
): Promise<CompressedFrame> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('Selected file could not be decoded as an image.'));
      image.src = objectUrl;
    });

    return captureCompressedJpegFromSource(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
