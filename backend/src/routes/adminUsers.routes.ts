import { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createUsersController } from '../controllers/users.controller.js';
import { requireCsrf, requireRole } from '../middleware/auth.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import type { UsersService } from '../services/auth/users.service.js';

export function createAdminUsersRoutes(deps: {
  usersService: UsersService;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createUsersController(deps.usersService);
  const checkOrigin = createOriginCheckMiddleware(deps.config);

  router.use(deps.requireAuth, requireRole('super_admin'));
  router.get('/', controller.list);
  router.patch('/:id', checkOrigin, requireCsrf, controller.update);

  return router;
}
