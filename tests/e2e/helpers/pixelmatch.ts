import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

export interface PixelmatchResult {
  mismatchCount: number;
  totalPixels: number;
  mismatchRatio: number;
  diffBuffer: Buffer;
}

/**
 * PACS-style pixel compare (YIQ / grayscale friendly). See pacs-viewer-testing.md in the project skill.
 */
export function compareScreenshots(
  expected: Buffer,
  actual: Buffer,
  opts: { threshold?: number; includeAA?: boolean; alpha?: number } = {},
): PixelmatchResult {
  const imgExpected = PNG.sync.read(expected);
  const imgActual = PNG.sync.read(actual);

  if (imgExpected.width !== imgActual.width || imgExpected.height !== imgActual.height) {
    throw new Error(
      `Image size mismatch: expected ${imgExpected.width}x${imgExpected.height}, ` +
        `got ${imgActual.width}x${imgActual.height}`,
    );
  }

  const { width, height } = imgExpected;
  const diff = new PNG({ width, height });

  const mismatchCount = pixelmatch(imgExpected.data, imgActual.data, diff.data, width, height, {
    threshold: opts.threshold ?? 0.05,
    includeAA: opts.includeAA ?? false,
    alpha: opts.alpha ?? 0.2,
  });

  const totalPixels = width * height;

  return {
    mismatchCount,
    totalPixels,
    mismatchRatio: totalPixels > 0 ? mismatchCount / totalPixels : 0,
    diffBuffer: PNG.sync.write(diff),
  };
}
