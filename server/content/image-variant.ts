import type { Metadata } from 'sharp';

/** Anything else is served as the original, so the cache can't grow without limit. */
export const WIDTHS = [400, 640, 800, 1200, 1600];

/** Width to height. 3x4 is for the slider on phones: it is cropped there anyway. */
const RATIOS: Record<string, number> = { '3x4': 3 / 4 };

export type VariantFormat = 'avif' | 'webp' | 'original';

export interface Variant {
  width: number;
  ratio?: string;
  format: VariantFormat;
}

export function parseVariant(
  query: Record<string, unknown>,
  accept = ''
): Variant | null {
  const width = Number(query['w']);
  if (!WIDTHS.includes(width)) return null;

  const ratio = query['ar'];
  if (ratio !== undefined && !Object.hasOwn(RATIOS, String(ratio))) return null;

  return {
    width,
    ratio: ratio === undefined ? undefined : String(ratio),
    format: accept.includes('image/avif')
      ? 'avif'
      : accept.includes('image/webp')
      ? 'webp'
      : 'original',
  };
}

/** The same area that `object-fit: cover; object-position: top` shows. */
export function getCrop(
  { width, height }: Pick<Metadata, 'width' | 'height'>,
  ratio: string
) {
  const target = RATIOS[ratio];
  if (width / height > target) {
    const cropped = Math.round(height * target);
    return {
      left: Math.floor((width - cropped) / 2),
      top: 0,
      width: cropped,
      height,
    };
  }
  return { left: 0, top: 0, width, height: Math.round(width / target) };
}
