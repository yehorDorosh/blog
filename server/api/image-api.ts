import { Readable } from 'stream';
import {
  GetObjectCommand,
  PutObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { environment } from '../../src/environments/environment.js';
import { RequestHandler } from 'express';
import fs from 'fs';
import path from 'path';
import s3 from './s3-client'; // Cloudflare R2 Storage
import { clearVariants, getVariantFile, optimizeUpload } from './image-cache';
import { parseVariant } from '../content/image-variant';

// An image can be replaced under the same URL, so the cache must expire
const IMAGE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';

const getStatus = (err: unknown) =>
  (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
    ?.httpStatusCode;

export const getImage: RequestHandler = async (req, res) => {
  const { id, key } = req.params;
  // Encoded slashes and dots would point outside of the article folder
  if (/[\\/]|^\.+$/.test(id) || /[\\/]/.test(key)) {
    return res.status(404).send('Image not found');
  }
  const source = { Bucket: 'blog', Key: `${id}/${key}` };
  const variant = parseVariant(req.query, req.headers.accept);

  try {
    if (variant) {
      const file = await getVariantFile(id, key, variant, async () => {
        const { Body } = await s3.send(new GetObjectCommand(source));
        return Body!.transformToByteArray();
      }).catch((err) => {
        // Not found in the storage: there is no original to fall back to
        if (getStatus(err)) throw err;
        console.error(`Error resizing image: ${id}/${key}`, err);
        return null;
      });

      if (file) {
        res.set({ 'Cache-Control': IMAGE_CACHE, Vary: 'Accept' });
        if (variant.format !== 'original') {
          res.type(`image/${variant.format}`);
        } else {
          res.type(path.extname(key));
        }
        // Adds ETag and answers 304
        return res.sendFile(file, { cacheControl: false }, (err) => {
          if (err && !res.headersSent) res.status(500).end();
        });
      }
    }

    const { Body, ContentType, ETag, ContentLength } = await s3.send(
      new GetObjectCommand({
        ...source,
        IfNoneMatch: req.headers['if-none-match'],
      })
    );

    if (!(Body instanceof Readable)) {
      return res.status(500).send('Error fetching image');
    }
    res.writeHead(200, {
      'Content-Type': ContentType || 'application/octet-stream',
      'Cache-Control': IMAGE_CACHE,
      ...(ETag ? { ETag } : {}),
      ...(ContentLength ? { 'Content-Length': ContentLength } : {}),
    });
    return Body.pipe(res);
  } catch (err) {
    const status = getStatus(err);
    if (status === 304) {
      return res
        .set({
          'Cache-Control': IMAGE_CACHE,
          ETag: req.headers['if-none-match'],
        })
        .status(304)
        .end();
    }
    if (status === 404) {
      return res
        .set('Cache-Control', 'no-store')
        .status(404)
        .send('Image not found');
    }

    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    console.error(
      `${new Date().getDate()}-${new Date().getMonth()} Error fetching image: ${id}/${key}`,
      clientIp
    );
    console.error(err);
    return res
      .set('Cache-Control', 'no-store')
      .status(500)
      .send('Error fetching image');
  }
};

export const uploadImage: RequestHandler = async (req, res) => {
  const articleId = req.query['id'] as string;
  const file = req.file;

  if (!file) {
    return res.status(422).send('No file uploaded.');
  }

  // Multer's temp file must go away whatever happens with the upload
  const removeTempFile = () =>
    fs.unlink(file.path, (err) => {
      if (err) console.error('Error removing temp file:', err);
    });

  if (!articleId) {
    removeTempFile();
    return res.status(422).send('No file uploaded.');
  }

  try {
    const optimized = await optimizeUpload(file.path, file.mimetype);
    const command = new PutObjectCommand({
      Bucket: environment.r2.bucket,
      Key: `${articleId}/${file.originalname}`,
      Body: optimized ?? fs.readFileSync(file.path),
      ContentType: file.mimetype,
    });
    const response = await s3.send(command);
    await clearVariants(articleId);
    return res.send(response);
  } catch (err) {
    console.error('Error uploading file:', err);
    return res.status(500).send('Error uploading file.');
  } finally {
    removeTempFile();
  }
};

export const getImageList: RequestHandler = async (req, res) => {
  const listParams = {
    Bucket: 'blog',
    Prefix: req.params['id'],
  };

  try {
    const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

    if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
      return res.status(404).send('No object found');
    }

    const images = listedObjects.Contents.map((object) => object.Key);
    return res.send(images);
  } catch (err) {
    console.error('Error when getting list of articles imgs', err);
    return res.status(500).send('Error when getting list of articles imgs.');
  }
};

export const deleteImage: RequestHandler = async (req, res) => {
  let command;
  if (!req.params['key']) {
    const listParams = {
      Bucket: 'blog',
      Prefix: req.params['id'],
    };

    try {
      const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

      if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
        return res.status(404).send('No object found');
      }

      command = new DeleteObjectsCommand({
        Bucket: 'blog',
        Delete: {
          Objects: listedObjects.Contents.map((object) => ({
            Key: object.Key,
          })),
          Quiet: true,
        },
      });
    } catch (err) {
      console.error('Error deleting image:', err);
      res
        .status(500)
        .send('Error deleting image. When trying to get list objects.');
    }
  } else {
    command = new DeleteObjectCommand({
      Bucket: 'blog',
      Key: `${req.params['id']}/${req.params['key']}`,
    });
  }

  try {
    if (command && command instanceof DeleteObjectCommand) {
      const response = await s3.send(command);
      await clearVariants(req.params['id']);
      return res.send(response);
    } else if (command && command instanceof DeleteObjectsCommand) {
      const response = await s3.send(command);
      await clearVariants(req.params['id']);
      return res.send(response);
    } else {
      return res.status(500).send('Error deleting image. No command.');
    }
  } catch (err) {
    console.error('Error deleting image:', err);
    return res.status(500).send('Error deleting image');
  }
};
