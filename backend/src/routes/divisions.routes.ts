import { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createDivisionsController } from '../controllers/divisions.controller.js';
import { requireCsrf, requireRole } from '../middleware/auth.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import type { DivisionService } from '../services/divisions/division.service.js';

export function createDivisionRoutes(deps: {
  divisionService: DivisionService;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createDivisionsController(deps.divisionService);
  const checkOrigin = createOriginCheckMiddleware(deps.config);

  router.post(
    '/admin',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    controller.create,
  );
  router.get(
    '/admin/list',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    controller.listAdmin,
  );
  router.get(
    '/admin/:id',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    controller.getAdmin,
  );
  router.patch(
    '/admin/:id',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    controller.update,
  );
  router.post(
    '/admin/:id/publish',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    controller.publish,
  );
  router.post(
    '/admin/:id/hide',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    controller.hide,
  );
  router.delete(
    '/admin/:id',
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
    checkOrigin,
    requireCsrf,
    controller.delete,
  );

  router.get('/', controller.listPublic);
  router.get('/:slug', controller.getPublic);

  return router;
}
