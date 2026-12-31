import express, { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createMediaController } from '../controllers/media.controller.js';
import { requireCsrf, requireRole } from '../middleware/auth.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import { MAX_IMAGE_BYTES } from '../services/media/cloudinary.service.js';
import type { MediaService } from '../services/media/media.service.js';

export function createMediaRoutes(deps: {
  mediaService: MediaService;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createMediaController(deps.mediaService);
  const checkOrigin = createOriginCheckMiddleware(deps.config);

  router.post(
    '/images',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    express.raw({ type: '*/*', limit: MAX_IMAGE_BYTES }),
    controller.uploadImage,
  );

  return router;
}
