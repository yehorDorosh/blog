import { createHash, randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { getCrop, type Variant } from '../content/image-variant';

const CACHE_DIR = path.resolve('cache/images');
const MAX_PARALLEL = 2;
const MAX_UPLOAD_WIDTH = 2000;

// Names come from URLs, so they are hashed before they become paths
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex').slice(0, 32);

const getArticleDir = (id: string) => path.join(CACHE_DIR, hash(id));

const inProgress = new Map<string, Promise<string>>();
const queue: (() => void)[] = [];
let running = 0;

/** Encoding is heavy: a page with many new images must not take the whole CPU. */
async function withLimit<T>(task: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) {
    await new Promise<void>((resolve) => queue.push(resolve));
  } else {
    running++;
  }
  try {
    return await task();
  } finally {
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}

async function encode(source: Uint8Array, variant: Variant): Promise<Buffer> {
  let image = sharp(source);
  if (variant.ratio) {
    // Orientation is applied first, otherwise the crop would use unrotated sides
    const { data, info } = await image
      .rotate()
      .toBuffer({ resolveWithObject: true });
    image = sharp(data).extract(getCrop(info, variant.ratio));
  } else {
    image = image.rotate();
  }
  image = image.resize({ width: variant.width, withoutEnlargement: true });

  if (variant.format === 'avif') image = image.avif({ quality: 50, effort: 3 });
  if (variant.format === 'webp') image = image.webp({ quality: 75 });
  return image.toBuffer();
}

/** Returns the path of the cached file, creating it on the first request. */
export async function getVariantFile(
  id: string,
  key: string,
  variant: Variant,
  loadSource: () => Promise<Uint8Array>
): Promise<string> {
  const { width, ratio = 'full', format } = variant;
  const file = path.join(
    getArticleDir(id),
    `${hash(key)}-${width}-${ratio}.${format}`
  );

  const exists = await fs.access(file).then(
    () => true,
    () => false
  );
  if (exists) return file;

  const existing = inProgress.get(file);
  if (existing) return existing;

  const job = withLimit(async () => {
    const data = await encode(await loadSource(), variant);
    await fs.mkdir(path.dirname(file), { recursive: true });
    // Written aside and renamed, so nobody reads a half-written file
    const temp = `${file}.${randomUUID()}.tmp`;
    await fs.writeFile(temp, data);
    await fs.rename(temp, file);
    return file;
  }).finally(() => inProgress.delete(file));
  inProgress.set(file, job);
  return job;
}

/** Must be called when an image of the article is replaced or deleted. */
export async function clearVariants(id: string) {
  try {
    await fs.rm(getArticleDir(id), { recursive: true, force: true });
  } catch (err) {
    console.error('Error clearing image cache:', err);
  }
}

/**
 * Shrinks a photo before it is stored. The format stays the same, because
 * the name and URL of the image must not change. Returns null to keep the original.
 */
export async function optimizeUpload(
  filePath: string,
  mimetype: string
): Promise<Buffer | null> {
  if (!['image/jpeg', 'image/webp'].includes(mimetype)) return null;
  try {
    const original = await fs.readFile(filePath);
    const { pages = 1 } = await sharp(original).metadata();
    if (pages > 1) return null; // animation

    const image = sharp(original)
      .rotate()
      .resize({ width: MAX_UPLOAD_WIDTH, withoutEnlargement: true });
    const result = await (mimetype === 'image/jpeg'
      ? image.jpeg({ quality: 82, mozjpeg: true })
      : image.webp({ quality: 82 })
    ).toBuffer();
    return result.length < original.length ? result : null;
  } catch (err) {
    console.error('Error optimizing upload, storing the original:', err);
    return null;
  }
}
