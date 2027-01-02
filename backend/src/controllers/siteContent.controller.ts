import { expectedVersion } from '../validators/contentLifecycle.validators.js';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { SiteContentService } from '../services/site-content/siteContent.service.js';
import { AppError, type FieldErrors } from '../utils/errors.js';
import {
  contactDraftSchema, contactIdSchema, contactUpdateSchema,
  aboutSectionParamSchema,
  createAboutSectionSchema,
  createHomeContentSchema,
  createStatisticSchema,
  homeContentParamSchema,
  statisticParamSchema,
  updateAboutSectionSchema,
  updateHomeContentSchema,
  updateStatisticSchema,
} from '../validators/siteContent.validators.js';

function toFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    out[key] = out[key] ? [...out[key], issue.message] : [issue.message];
  }
  return out;
}

function getUuidParam(request: AuthenticatedRequest): string {
  const params = statisticParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid statistic ID.');
  }
  return params.data.id;
}

function getAboutSectionId(request: AuthenticatedRequest): string {
  const params = aboutSectionParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid About section ID.');
  }
  return params.data.id;
}

function getHomeContentId(request: AuthenticatedRequest): string {
  const params = homeContentParamSchema.safeParse(request.params);
  if (!params.success || !params.data.id) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid homepage content ID.');
  }
  return params.data.id;
}

export function createSiteContentController(service: SiteContentService) {
  function partnership(
    action:
      'public' | 'read' | Parameters<typeof service.partnerships.write>[0],
  ) {
    return async (
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) => {
      try {
        response.setHeader('Cache-Control', 'no-store');
        const api = service.partnerships;
        if (action === 'public') {
          response.json(await api.published());
          return;
        }
        if (!request.auth)
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        const id = request.params.id as string | undefined;
        if (action === 'read') {
          response.json(await api.read(id));
          return;
        }
        const data = await api.write(
          action,
          request.auth.user.id,
          request.body,
          id,
        );
        response.status(action === 'created' ? 201 : 200).json(data);
      } catch (error) {
        next(error);
      }
    };
  }

  function contactId(request: AuthenticatedRequest) {
    const result = contactIdSchema.safeParse(request.params.id);
    if (!result.success)
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid contact ID.');
    return result.data;
  }

  function contactAction(
    action: 'created' | 'updated' | 'published' | 'hidden',
  ) {
    return async (
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) => {
      try {
        if (!request.auth)
          throw new AppError(
            401,
            'UNAUTHORIZED',
            'Authentication is required.',
          );
        response.setHeader('Cache-Control', 'no-store');
        const actorId = request.auth.user.id;
        if (action === 'published' || action === 'hidden') {
          const contact = await service.changeContactStatus(
            action,
            contactId(request),
            actorId,
            expectedVersion(request.body),
          );
          response.json({ contact });
          return;
        }
        const body = (
          action === 'created' ? contactDraftSchema : contactUpdateSchema
        ).safeParse(request.body);
        if (!body.success)
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Check the highlighted contact fields.',
            {
              fieldErrors: toFieldErrors(body.error.issues),
            },
          );
        const target =
          action === 'updated'
            ? { id: contactId(request), version: expectedVersion(request.body) }
            : undefined;
        const contact = await service.saveContact(body.data, actorId, target);
        response.status(target ? 200 : 201).json({ contact });
      } catch (error) {
        next(error);
      }
    };
  }

  return {
    partnership,
    async publicContact(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      response.setHeader('Cache-Control', 'no-store');
      try {
        response.json({ contact: await service.getPublicContact() });
      } catch (error) {
        next(error);
      }
    },
    async adminContact(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      response.setHeader('Cache-Control', 'no-store');
      try {
        response.json({ contact: await service.getAdminContact() });
      } catch (error) {
        next(error);
      }
    },
    createContact: contactAction('created'),
    updateContact: contactAction('updated'),
    publishContact: contactAction('published'),
    hideContact: contactAction('hidden'),

    async listPublicAboutSections(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const sections = await service.listPublicAboutSections();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ sections });
      } catch (error) {
        next(error);
      }
    },

    async listAdminAboutSections(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const sections = await service.listAdminAboutSections();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ sections });
      } catch (error) {
        next(error);
      }
    },

    async getAdminAboutSection(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const section = await service.getAdminAboutSection(
          getAboutSectionId(request),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ section });
      } catch (error) {
        next(error);
      }
    },

    async createAboutSection(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createAboutSectionSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const section = await service.createAboutSection(
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ section });
      } catch (error) {
        next(error);
      }
    },

    async updateAboutSection(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateAboutSectionSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const section = await service.updateAboutSection(
          getAboutSectionId(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ section });
      } catch (error) {
        next(error);
      }
    },

    async publishAboutSection(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const section = await service.publishAboutSection(
          getAboutSectionId(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ section, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hideAboutSection(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const section = await service.hideAboutSection(
          getAboutSectionId(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ section, hidden: true });
      } catch (error) {
        next(error);
      }
    },

    async listPublicHomeContent(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const contents = await service.listPublicHomeContent();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ contents });
      } catch (error) {
        next(error);
      }
    },

    async listAdminHomeContent(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const contents = await service.listAdminHomeContent();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ contents });
      } catch (error) {
        next(error);
      }
    },

    async getAdminHomeContent(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const content = await service.getAdminHomeContent(getHomeContentId(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ content });
      } catch (error) {
        next(error);
      }
    },

    async createHomeContent(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createHomeContentSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const content = await service.createHomeContent(
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ content });
      } catch (error) {
        next(error);
      }
    },

    async updateHomeContent(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateHomeContentSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const content = await service.updateHomeContent(
          getHomeContentId(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ content });
      } catch (error) {
        next(error);
      }
    },

    async publishHomeContent(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const content = await service.publishHomeContent(
          getHomeContentId(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ content, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hideHomeContent(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const content = await service.hideHomeContent(
          getHomeContentId(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ content, hidden: true });
      } catch (error) {
        next(error);
      }
    },

    async listPublicStatistics(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const statistics = await service.listPublicStatistics();
        response.setHeader('Cache-Control', 'public, max-age=60');
        response.status(200).json({ statistics });
      } catch (error) {
        next(error);
      }
    },

    async listAdminStatistics(
      _request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const statistics = await service.listAdminStatistics();
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ statistics });
      } catch (error) {
        next(error);
      }
    },

    async getAdminStatistic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        const statistic = await service.getAdminStatistic(getUuidParam(request));
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ statistic });
      } catch (error) {
        next(error);
      }
    },

    async createStatistic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = createStatisticSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const statistic = await service.createStatistic(
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(201).json({ statistic });
      } catch (error) {
        next(error);
      }
    },

    async updateStatistic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const body = updateStatisticSchema.safeParse(request.body);
        if (!body.success) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Please check the entered values.', {
            fieldErrors: toFieldErrors(body.error.issues),
          });
        }
        const statistic = await service.updateStatistic(
          getUuidParam(request),
          body.data,
          request.auth.user.id,
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ statistic });
      } catch (error) {
        next(error);
      }
    },

    async publishStatistic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const statistic = await service.publishStatistic(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ statistic, published: true });
      } catch (error) {
        next(error);
      }
    },

    async hideStatistic(
      request: AuthenticatedRequest,
      response: Response,
      next: NextFunction,
    ) {
      try {
        if (!request.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
        }
        const statistic = await service.hideStatistic(
          getUuidParam(request),
          request.auth.user.id,
          expectedVersion(request.body),
        );
        response.setHeader('Cache-Control', 'no-store');
        response.status(200).json({ statistic, hidden: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
