import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { loadConfig, type AppConfig } from './config/env.js';
import { getPrisma } from './config/prisma.js';
import { createRequireAuth } from './middleware/auth.js';
import { LoginRateLimiter } from './middleware/rateLimit.js';
import { createCorsMiddleware, createHelmetMiddleware } from './middleware/security.js';
import { createAdminUsersRoutes } from './routes/adminUsers.routes.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import { createEventRoutes } from './routes/events.routes.js';
import { createDivisionRoutes } from './routes/divisions.routes.js';
import { createProjectRoutes } from './routes/projects.routes.js';
import { createTimelineRoutes } from './routes/timeline.routes.js';
import { createAchievementRoutes } from './routes/achievements.routes.js';
import { createSiteContentRoutes } from './routes/siteContent.routes.js';
import { createMediaRoutes } from './routes/media.routes.js';
import healthRoutes from './routes/health.routes.js';
import { AuthService } from './services/auth/auth.service.js';
import { createPrismaAuthStore, type AuthStore } from './services/auth/auth.store.js';
import { UsersService } from './services/auth/users.service.js';
import { createPrismaEventStore, type EventStore } from './services/events/event.store.js';
import { EventService } from './services/events/event.service.js';
import { createPrismaDivisionStore, type DivisionStore } from './services/divisions/division.store.js';
import { DivisionService } from './services/divisions/division.service.js';
import { createPrismaProjectStore, type ProjectStore } from './services/projects/project.store.js';
import { ProjectService } from './services/projects/project.service.js';
import { createPrismaTimelineStore, type TimelineStore } from './services/timeline/timeline.store.js';
import { TimelineService } from './services/timeline/timeline.service.js';
import { createPrismaAchievementStore, type AchievementStore } from './services/achievements/achievement.store.js';
import { AchievementService } from './services/achievements/achievement.service.js';
import {
  createPrismaSiteContentStore,
  type SiteContentStore,
} from './services/site-content/siteContent.store.js';
import { SiteContentService } from './services/site-content/siteContent.service.js';
import { CloudinaryService } from './services/media/cloudinary.service.js';
import { MediaService } from './services/media/media.service.js';
import { createPrismaMediaStore, type MediaStore } from './services/media/media.store.js';
import { AppError, errorPayload } from './utils/errors.js';

export type AppDependencies = {
  config?: AppConfig;
  authStore?: AuthStore;
  eventStore?: EventStore;
  divisionStore?: DivisionStore;
  projectStore?: ProjectStore;
  timelineStore?: TimelineStore;
  achievementStore?: AchievementStore;
  siteContentStore?: SiteContentStore;
  mediaStore?: MediaStore;
  cloudinaryService?: CloudinaryService;
  rateLimiter?: LoginRateLimiter;
  clock?: () => Date;
};

export function createApp(deps: AppDependencies = {}) {
  const config = deps.config ?? loadConfig();
  const authStore = deps.authStore ?? createPrismaAuthStore(getPrisma());
  const eventStore = deps.eventStore ?? createPrismaEventStore(getPrisma());
  const divisionStore = deps.divisionStore ?? createPrismaDivisionStore(getPrisma());
  const projectStore = deps.projectStore ?? createPrismaProjectStore(getPrisma());
  const timelineStore = deps.timelineStore ?? createPrismaTimelineStore(getPrisma());
  const achievementStore =
    deps.achievementStore ?? createPrismaAchievementStore(getPrisma());
  const siteContentStore =
    deps.siteContentStore ?? createPrismaSiteContentStore(getPrisma());
  const mediaStore = deps.mediaStore ?? createPrismaMediaStore(getPrisma());
  const clock = deps.clock ?? (() => new Date());
  const rateLimiter = deps.rateLimiter ?? new LoginRateLimiter(config, () => clock().getTime());
  const authService = new AuthService(authStore, config, clock);
  const usersService = new UsersService(authStore, clock);
  const eventService = new EventService(eventStore, clock);
  const divisionService = new DivisionService(divisionStore, clock);
  const projectService = new ProjectService(projectStore, clock);
  const timelineService = new TimelineService(timelineStore, clock);
  const achievementService = new AchievementService(achievementStore, clock);
  const siteContentService = new SiteContentService(siteContentStore, clock);
  const cloudinaryService =
    deps.cloudinaryService ?? new CloudinaryService(config.cloudinary);
  const mediaService = new MediaService(cloudinaryService, mediaStore);
  const requireAuth = createRequireAuth(authService, config);

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy > 0) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(createHelmetMiddleware());
  app.use(createCorsMiddleware(config));
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', healthRoutes);
  app.use('/api/v1/auth', createAuthRoutes({ authService, rateLimiter, requireAuth, config }));
  app.use(
    '/api/v1/admin/users',
    createAdminUsersRoutes({ usersService, requireAuth, config }),
  );
  app.use('/api/v1/events', createEventRoutes({ eventService, requireAuth, config }));
  app.use('/api/v1/divisions', createDivisionRoutes({ divisionService, requireAuth, config }));
  app.use('/api/v1/projects', createProjectRoutes({ projectService, requireAuth, config }));
  app.use('/api/v1/timeline', createTimelineRoutes({ timelineService, requireAuth, config }));
  app.use(
    '/api/v1/achievements',
    createAchievementRoutes({ achievementService, requireAuth, config }),
  );
  app.use(
    '/api/v1/site-content',
    createSiteContentRoutes({ siteContentService, requireAuth, config }),
  );
  app.use('/api/v1/media', createMediaRoutes({ mediaService, requireAuth, config }));

  app.use((_request: Request, _response: Response, next: NextFunction) => {
    next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'));
  });

  app.use(
    (error: unknown, _request: Request, response: Response, _next: NextFunction) => {
      void _next;
      if (error instanceof AppError) {
        if (error.retryAfterSeconds !== undefined) {
          response.setHeader('Retry-After', String(error.retryAfterSeconds));
        }
        response.status(error.statusCode).json(errorPayload(error));
        return;
      }
      if (
        error instanceof SyntaxError &&
        'status' in error &&
        (error as { status?: number }).status === 400
      ) {
        response.status(400).json({
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        });
        return;
      }
      if (
        typeof error === 'object' &&
        error !== null &&
        'type' in error &&
        error.type === 'entity.too.large'
      ) {
        response.status(413).json({
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Image uploads must be 5 MB or smaller.',
        });
        return;
      }
      console.error('Unhandled API error:', error instanceof Error ? error.name : 'UnknownError');
      response.status(500).json({
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      });
    },
  );

  return app;
}

const app = createApp();
export default app;
