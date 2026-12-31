import type {
  ImageUploadInput,
  CloudinaryService,
} from './cloudinary.service.js';
import type { MediaAssetRecord, MediaStore } from './media.store.js';

export class MediaService {
  constructor(
    private readonly cloudinary: Pick<CloudinaryService, 'upload'>,
    private readonly store: MediaStore,
  ) {}

  async upload(
    input: ImageUploadInput,
    uploadedBy: string,
  ): Promise<MediaAssetRecord> {
    const cloudinaryImage = await this.cloudinary.upload(input);
    return this.store.create({
      ...cloudinaryImage,
      altText: input.altText,
      uploadedBy,
    });
  }
}
