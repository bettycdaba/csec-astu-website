import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import type { MediaService } from '../services/media/media.service.js';

function readAltText(request: AuthenticatedRequest): string {
  const rawValue = request.get('X-Image-Alt-Text') ?? '';
  try {
    return decodeURIComponent(rawValue);
  } catch {
    throw new AppError(
      400,
      'INVALID_ALT_TEXT',
      'Alternative text is not valid URL-encoded text.',
      { fieldErrors: { altText: ['Enter valid alternative text.'] } },
    );
  }
}

export function createMediaController(mediaService: MediaService) {
  return {
    async uploadImage(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        }
        if (!Buffer.isBuffer(request.body)) {
          throw new AppError(
            400,
            'INVALID_IMAGE_CONTENT',
            'Image data is required.',
          );
        }

        const contentType =
          (request.get('Content-Type') ?? '').split(';', 1)[0]?.trim() ?? '';
        const media = await mediaService.upload(
          {
            bytes: request.body,
            contentType,
            altText: readAltText(request),
          },
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ media });
      } catch (error) {
        next(error);
      }
    },
  };
}
