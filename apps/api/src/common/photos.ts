import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { base64Bytes, PHOTO_MAX_BYTES, type PhotoUpload } from '@momu/shared';
import type { FileKind, Prisma } from '../generated/prisma/client';

/** Proof photos (packing, gate, complaint) are kept about 60 days (doc 05: photo_retention_days). */
export const PHOTO_KEEP_DAYS = 60;

/** Decodes a photo sent as base64 and checks it really is a JPEG or WebP of allowed size. */
export function checkPhoto(p: PhotoUpload): { mime: string; data: Uint8Array<ArrayBuffer> } {
  if (base64Bytes(p.base64) > PHOTO_MAX_BYTES) throw new BadRequestException('Photo is too big (up to 2 MB)');
  const data = new Uint8Array(Buffer.from(p.base64, 'base64'));
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const webp = Buffer.from(data.subarray(0, 4)).toString() === 'RIFF' && Buffer.from(data.subarray(8, 12)).toString() === 'WEBP';
  if ((p.mime === 'image/jpeg' && !jpeg) || (p.mime === 'image/webp' && !webp)) {
    throw new BadRequestException('Photo is not a JPEG or WebP picture');
  }
  return { mime: p.mime, data };
}

/**
 * Saves a checked photo as a private file (doc 05 files). The pilot keeps it in the database;
 * storageKey "db:<id>" says so. Returns the file id.
 */
export async function savePhoto(
  tx: Prisma.TransactionClient,
  kind: FileKind,
  uploadedBy: string,
  photo: { mime: string; data: Uint8Array<ArrayBuffer> },
): Promise<string> {
  const id = randomUUID();
  await tx.storedFile.create({
    data: {
      id,
      kind,
      storageKey: `db:${id}`,
      mime: photo.mime,
      sizeBytes: photo.data.length,
      data: photo.data,
      uploadedBy,
      deleteAfter: new Date(Date.now() + PHOTO_KEEP_DAYS * 86_400_000),
    },
  });
  return id;
}
