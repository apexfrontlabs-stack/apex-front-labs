import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env.js';
import { createLocalDownloadToken, verifyLocalDownloadToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '../..');

export const LOCAL_PUBLIC_DIR = path.resolve(SERVER_ROOT, 'uploads/public');
export const LOCAL_PRIVATE_DIR = path.resolve(SERVER_ROOT, 'uploads/private');

export const SIGNED_URL_TTL_SECONDS = 15 * 60; // 15 minutes

let s3Client = null;

if (env.STORAGE_IS_CLOUD) {
  s3Client = new S3Client({
    region: env.S3_REGION,
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
}

function resolveConfinedPath(baseDir, relativeKey) {
  const safeKey = String(relativeKey || '').replace(/^[/\\]+/, '');
  if (!safeKey || safeKey.includes('\0')) {
    throw new AppError(400, 'INVALID_STORAGE_KEY', 'Invalid storage key.');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, safeKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new AppError(403, 'FORBIDDEN_PATH', 'Access outside storage boundary is denied.');
  }
  return resolvedTarget;
}

export function sanitizeDownloadFilename(originalName, fallback = 'template.zip') {
  const base = path.basename(String(originalName || fallback));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return fallback;
  }
  return cleaned.toLowerCase().endsWith('.zip') ? cleaned : `${cleaned}.zip`;
}

export async function ensureLocalUploadDirs() {
  if (env.STORAGE_IS_CLOUD || env.isProduction) return;
  await fs.mkdir(LOCAL_PUBLIC_DIR, { recursive: true });
  await fs.mkdir(LOCAL_PRIVATE_DIR, { recursive: true });
}

export async function uploadPublicImage({ buffer, mimeType, ext }) {
  const id = crypto.randomUUID();
  const filename = `${id}.${ext}`;
  const key = `images/${filename}`;

  if (env.STORAGE_IS_CLOUD) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_PUBLIC_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    return {
      id,
      key,
      url: `${env.S3_PUBLIC_BASE_URL}/${key}`,
    };
  }

  if (env.isProduction) {
    throw new AppError(500, 'STORAGE_MISCONFIGURED', 'Cloud storage must be configured in production.');
  }

  const targetPath = resolveConfinedPath(LOCAL_PUBLIC_DIR, key);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer);

  return {
    id,
    key,
    url: `${env.API_PUBLIC_URL}/uploads/public/${key}`,
  };
}

export async function uploadPrivateZip({ buffer, mimeType }) {
  const id = crypto.randomUUID();
  const key = `packages/${id}.zip`;

  if (env.STORAGE_IS_CLOUD) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_PRIVATE_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: 'private, no-store',
      })
    );
    return { id, key };
  }

  if (env.isProduction) {
    throw new AppError(500, 'STORAGE_MISCONFIGURED', 'Cloud storage must be configured in production.');
  }

  const targetPath = resolveConfinedPath(LOCAL_PRIVATE_DIR, key);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer);

  return { id, key };
}

export async function createZipDownloadUrl({ key, filename }) {
  const safeFilename = sanitizeDownloadFilename(filename);

  if (env.STORAGE_IS_CLOUD) {
    const command = new GetObjectCommand({
      Bucket: env.S3_PRIVATE_BUCKET,
      Key: key,
      ResponseContentType: 'application/zip',
      ResponseContentDisposition: `attachment; filename="${safeFilename}"`,
    });

    const url = await getSignedUrl(s3Client, command, {
      expiresIn: SIGNED_URL_TTL_SECONDS,
    });

    return {
      url,
      filename: safeFilename,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    };
  }

  if (env.isProduction) {
    throw new AppError(500, 'STORAGE_MISCONFIGURED', 'Cloud storage must be configured in production.');
  }

  const exp = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
  const token = createLocalDownloadToken({ key, filename: safeFilename, exp });
  const url = `${env.API_PUBLIC_URL}/api/downloads/local/${encodeURIComponent(token)}`;

  return {
    url,
    filename: safeFilename,
    expiresInSeconds: SIGNED_URL_TTL_SECONDS,
  };
}

export async function resolveLocalPrivateDownload(token) {
  if (env.STORAGE_IS_CLOUD || env.isProduction) {
    throw new AppError(404, 'NOT_FOUND', 'Resource not found.');
  }

  const payload = verifyLocalDownloadToken(token);
  if (!payload) {
    throw new AppError(403, 'DOWNLOAD_LINK_EXPIRED', 'Download link is invalid or has expired.');
  }

  const filePath = resolveConfinedPath(LOCAL_PRIVATE_DIR, payload.key);
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      throw new AppError(404, 'FILE_NOT_FOUND', 'Requested archive was not found.');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(404, 'FILE_NOT_FOUND', 'Requested archive was not found.');
  }

  return {
    filePath,
    filename: sanitizeDownloadFilename(payload.filename),
  };
}

export async function deleteStoredObject({ kind, key }) {
  if (!key) return;
  if (env.STORAGE_IS_CLOUD) {
    const bucket = kind === 'zip' ? env.S3_PRIVATE_BUCKET : env.S3_PUBLIC_BUCKET;
    await s3Client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return;
  }
  if (env.isProduction) return;
  const baseDir = kind === 'zip' ? LOCAL_PRIVATE_DIR : LOCAL_PUBLIC_DIR;
  const targetPath = resolveConfinedPath(baseDir, key);
  await fs.rm(targetPath, { force: true });
}
