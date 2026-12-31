const RESIZABLE = '/api/image/';

/**
 * URL of a resized image. The width must be one of the widths supported by the
 * server (server/content/image-variant.ts), otherwise it returns the original.
 */
export function imageUrl(src: string, width: number, ratio?: string): string {
  if (!src.startsWith(RESIZABLE)) return src;
  // Spaces in old file names would break srcset
  const path = src.includes('%') ? src : encodeURI(src);
  return `${path}?w=${width}${ratio ? `&ar=${ratio}` : ''}`;
}

export function imageSrcset(src: string, widths: number[]): string | null {
  if (!src.startsWith(RESIZABLE)) return null;
  return widths.map((width) => `${imageUrl(src, width)} ${width}w`).join(', ');
}
