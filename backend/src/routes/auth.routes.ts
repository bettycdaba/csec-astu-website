import { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createAuthController } from '../controllers/auth.controller.js';
import { requireCsrf } from '../middleware/auth.js';
import type { LoginRateLimiter } from '../middleware/rateLimit.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import type { AuthService } from '../services/auth/auth.service.js';

export function createAuthRoutes(deps: {
  authService: AuthService;
  rateLimiter: LoginRateLimiter;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createAuthController(deps.authService, deps.rateLimiter, deps.config);
  const checkOrigin = createOriginCheckMiddleware(deps.config);

  router.post('/login', checkOrigin, controller.login);
  router.get('/me', deps.requireAuth, controller.me);
  router.post('/logout', checkOrigin, deps.requireAuth, requireCsrf, controller.logout);

  return router;
}
