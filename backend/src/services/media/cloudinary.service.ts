import { createHash } from 'node:crypto';
import type { CloudinaryConfig } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type SupportedImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export type ImageUploadInput = {
  bytes: Buffer;
  contentType: string;
  altText: string;
};

export type CloudinaryImage = {
  providerId: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
};

type CloudinaryResponse = {
  public_id?: unknown;
  secure_url?: unknown;
  width?: unknown;
  height?: unknown;
  bytes?: unknown;
  format?: unknown;
  eager?: unknown;
};

const supportedTypes: Record<
  SupportedImageType,
  { format: string; extension: string }
> = {
  'image/jpeg': { format: 'jpg', extension: 'jpg' },
  'image/png': { format: 'png', extension: 'png' },
  'image/webp': { format: 'webp', extension: 'webp' },
};

export function validateImageUpload(
  input: ImageUploadInput,
): SupportedImageType {
  const contentType = input.contentType
    .trim()
    .toLowerCase() as SupportedImageType;
  if (!Object.hasOwn(supportedTypes, contentType)) {
    throw new AppError(
      415,
      'UNSUPPORTED_IMAGE_TYPE',
      'Upload a JPEG, PNG, or WebP image.',
    );
  }
  if (input.bytes.length === 0) {
    throw new AppError(400, 'EMPTY_IMAGE', 'The image file is empty.');
  }
  if (input.bytes.length > MAX_IMAGE_BYTES) {
    throw new AppError(
      413,
      'IMAGE_TOO_LARGE',
      'Images must be 5 MB or smaller.',
    );
  }
  if (input.altText.trim().length === 0 || input.altText.trim().length > 250) {
    throw new AppError(
      400,
      'INVALID_ALT_TEXT',
      'Alternative text is required and must be 250 characters or fewer.',
      {
        fieldErrors: {
          altText: ['Enter alternative text between 1 and 250 characters.'],
        },
      },
    );
  }

  const matchesSignature =
    (contentType === 'image/jpeg' &&
      input.bytes.length >= 3 &&
      input.bytes[0] === 0xff &&
      input.bytes[1] === 0xd8 &&
      input.bytes[2] === 0xff) ||
    (contentType === 'image/png' &&
      input.bytes.length >= 8 &&
      input.bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (contentType === 'image/webp' &&
      input.bytes.length >= 12 &&
      input.bytes.toString('ascii', 0, 4) === 'RIFF' &&
      input.bytes.toString('ascii', 8, 12) === 'WEBP');

  if (!matchesSignature) {
    throw new AppError(
      400,
      'INVALID_IMAGE_CONTENT',
      'The file content does not match a supported image type.',
    );
  }

  return contentType;
}

function createSignature(
  parameters: Record<string, string>,
  apiSecret: string,
): string {
  const canonicalParameters = Object.entries(parameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  return createHash('sha1')
    .update(`${canonicalParameters}${apiSecret}`)
    .digest('hex');
}

function deliveryUrl(secureUrl: string, cloudName: string): string {
  let parsed: URL;
  try {
    parsed = new URL(secureUrl);
  } catch {
    throw new AppError(
      502,
      'IMAGE_PROVIDER_ERROR',
      'Image storage returned an invalid URL.',
    );
  }
  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname !== 'res.cloudinary.com' ||
    !parsed.pathname.startsWith(`/${cloudName}/image/upload/`)
  ) {
    throw new AppError(
      502,
      'IMAGE_PROVIDER_ERROR',
      'Image storage returned an invalid URL.',
    );
  }
  return secureUrl.replace(
    `/${cloudName}/image/upload/`,
    `/${cloudName}/image/upload/fl_strip,f_auto,q_auto/`,
  );
}

export class CloudinaryService {
  constructor(
    private readonly config: CloudinaryConfig | undefined,
    private readonly fetcher: typeof fetch = fetch,
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async upload(input: ImageUploadInput): Promise<CloudinaryImage> {
    const contentType = validateImageUpload(input);
    const config = this.config;
    if (!config) {
      throw new AppError(
        503,
        'IMAGE_STORAGE_UNAVAILABLE',
        'Image uploads are not configured on this server.',
      );
    }

    const fileType = supportedTypes[contentType];
    const timestamp = Math.floor(this.clock() / 1000).toString();
    const folder = 'csec-astu/events';
    const eager =
      'c_limit,w_640,q_auto,fl_strip|c_limit,w_1280,q_auto,fl_strip';
    const signatureParameters = {
      allowed_formats: 'jpg,png,webp',
      eager,
      folder,
      timestamp,
      transformation: 'fl_strip',
    };
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(input.bytes)], { type: contentType }),
      `event-image.${fileType.extension}`,
    );
    form.append('api_key', config.apiKey);
    form.append('timestamp', timestamp);
    form.append('folder', folder);
    form.append('allowed_formats', signatureParameters.allowed_formats);
    form.append('eager', eager);
    form.append('transformation', signatureParameters.transformation);
    form.append(
      'signature',
      createSignature(signatureParameters, config.apiSecret),
    );

    let response: Response;
    try {
      response = await this.fetcher(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
        { method: 'POST', body: form },
      );
    } catch {
      throw new AppError(
        502,
        'IMAGE_PROVIDER_UNAVAILABLE',
        'Image storage could not be reached. Please try again.',
      );
    }

    if (!response.ok) {
      throw new AppError(
        502,
        'IMAGE_PROVIDER_ERROR',
        'Image storage rejected the upload. Check the image and try again.',
      );
    }

    let result: CloudinaryResponse;
    try {
      result = (await response.json()) as CloudinaryResponse;
    } catch {
      throw new AppError(
        502,
        'IMAGE_PROVIDER_ERROR',
        'Image storage returned an invalid response.',
      );
    }

    const validEagerSizes =
      Array.isArray(result.eager) &&
      result.eager.length >= 2 &&
      result.eager.every(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          'secure_url' in item &&
          typeof item.secure_url === 'string',
      );
    if (
      typeof result.public_id !== 'string' ||
      typeof result.secure_url !== 'string' ||
      typeof result.width !== 'number' ||
      result.width <= 0 ||
      typeof result.height !== 'number' ||
      result.height <= 0 ||
      typeof result.bytes !== 'number' ||
      result.bytes <= 0 ||
      result.bytes > MAX_IMAGE_BYTES ||
      result.format !== fileType.format ||
      !validEagerSizes
    ) {
      throw new AppError(
        502,
        'IMAGE_PROVIDER_ERROR',
        'Image storage returned incomplete image information.',
      );
    }

    return {
      providerId: result.public_id,
      url: deliveryUrl(result.secure_url, config.cloudName),
      width: result.width,
      height: result.height,
      bytes: input.bytes.length,
    };
  }
}
