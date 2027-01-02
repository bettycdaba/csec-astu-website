import { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createProjectsController } from '../controllers/projects.controller.js';
import { requireCsrf, requireRole } from '../middleware/auth.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import type { ProjectService } from '../services/projects/project.service.js';

export function createProjectRoutes(deps: {
  projectService: ProjectService;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createProjectsController(deps.projectService);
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
