import { Router, type RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { createSiteContentController } from '../controllers/siteContent.controller.js';
import { requireCsrf, requireRole } from '../middleware/auth.js';
import { createOriginCheckMiddleware } from '../middleware/security.js';
import type { SiteContentService } from '../services/site-content/siteContent.service.js';

export function createSiteContentRoutes(deps: {
  siteContentService: SiteContentService;
  requireAuth: RequestHandler;
  config: AppConfig;
}) {
  const router = Router();
  const controller = createSiteContentController(deps.siteContentService);
  const checkOrigin = createOriginCheckMiddleware(deps.config);
  const adminAccess = [
    deps.requireAuth,
    requireRole('content_admin', 'super_admin'),
  ];

  const contactWrite = [...adminAccess, checkOrigin, requireCsrf];
  const partner = controller.partnership;
  const base = '/partnerships/admin';
  const writes = [...adminAccess, checkOrigin, requireCsrf];
  router.get('/partnerships', partner('public'));
  router.get(base, ...adminAccess, partner('read'));
  router.post(base, ...writes, partner('created'));
  router.patch(base + '/order', ...writes, partner('saved_order'));
  router.post(base + '/order/publish', ...writes, partner('published_order'));
  router.get(base + '/:id', ...adminAccess, partner('read'));
  router.patch(base + '/:id', ...writes, partner('updated'));
  router.post(base + '/:id/publish', ...writes, partner('published'));
  router.post(base + '/:id/hide', ...writes, partner('hidden'));
  router.get('/contact', controller.publicContact);
  router.get('/contact/admin', ...adminAccess, controller.adminContact);
  router.post('/contact/admin', ...contactWrite, controller.createContact);
  router.patch('/contact/admin/:id', ...contactWrite, controller.updateContact);
  router.post(
    '/contact/admin/:id/publish',
    ...contactWrite,
    controller.publishContact,
  );
  router.post(
    '/contact/admin/:id/hide',
    ...contactWrite,
    controller.hideContact,
  );

  router.get('/about/admin/list', ...adminAccess, controller.listAdminAboutSections);
  router.get('/about/admin/:id', ...adminAccess, controller.getAdminAboutSection);
  router.post(
    '/about/admin',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.createAboutSection,
  );
  router.patch(
    '/about/admin/:id',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.updateAboutSection,
  );
  router.post(
    '/about/admin/:id/publish',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.publishAboutSection,
  );
  router.post(
    '/about/admin/:id/hide',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.hideAboutSection,
  );
  router.get('/about', controller.listPublicAboutSections);

  router.get('/home/admin/list', ...adminAccess, controller.listAdminHomeContent);
  router.get('/home/admin/:id', ...adminAccess, controller.getAdminHomeContent);
  router.post(
    '/home/admin',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.createHomeContent,
  );
  router.patch(
    '/home/admin/:id',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.updateHomeContent,
  );
  router.post(
    '/home/admin/:id/publish',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.publishHomeContent,
  );
  router.post(
    '/home/admin/:id/hide',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.hideHomeContent,
  );
  router.get('/home', controller.listPublicHomeContent);

  router.get('/statistics/admin/list', ...adminAccess, controller.listAdminStatistics);
  router.get('/statistics/admin/:id', ...adminAccess, controller.getAdminStatistic);
  router.post(
    '/statistics/admin',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.createStatistic,
  );
  router.patch(
    '/statistics/admin/:id',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.updateStatistic,
  );
  router.post(
    '/statistics/admin/:id/publish',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.publishStatistic,
  );
  router.post(
    '/statistics/admin/:id/hide',
    ...adminAccess,
    checkOrigin,
    requireCsrf,
    controller.hideStatistic,
  );
  router.get('/statistics', controller.listPublicStatistics);
  return router;
}
