import type { PrismaClient } from '@prisma/client';
import type { CloudinaryImage } from './cloudinary.service.js';

export type MediaAssetRecord = {
  id: string;
  providerId: string;
  url: string;
  altText: string;
  width: number;
  height: number;
  bytes: number;
};

export interface MediaStore {
  create(
    input: CloudinaryImage & { altText: string; uploadedBy: string },
  ): Promise<MediaAssetRecord>;
}

export function createPrismaMediaStore(prisma: PrismaClient): MediaStore {
  return {
    async create(input) {
      return prisma.mediaAsset.create({
        data: {
          providerId: input.providerId,
          url: input.url,
          altText: input.altText.trim(),
          width: input.width,
          height: input.height,
          bytes: input.bytes,
          uploadedBy: input.uploadedBy,
        },
        select: {
          id: true,
          providerId: true,
          url: true,
          altText: true,
          width: true,
          height: true,
          bytes: true,
        },
      });
    },
  };
}
