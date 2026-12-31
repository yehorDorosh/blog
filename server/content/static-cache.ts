const HASHED = /-[A-Z0-9]{8}\.(js|css)$/;
// The version is a part of the font file name
const FONTS = /[\\/]assets[\\/]fonts[\\/]/;

export function getStaticCacheControl(filePath: string): string {
  if (HASHED.test(filePath) || FONTS.test(filePath)) {
    return 'public, max-age=31536000, immutable';
  }
  // Must be fresh for search engines and after a deploy
  if (/\.(html|xml|txt)$/.test(filePath)) return 'no-cache';
  return 'public, max-age=86400';
}
