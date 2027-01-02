import { checkVersion } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import type { AppConfig } from '../src/config/env.js';
import { createProjectRoutes } from '../src/routes/projects.routes.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import { AppError, errorPayload } from '../src/utils/errors.js';
import { ProjectService } from '../src/services/projects/project.service.js';
import type {
  ProjectCreateResult,
  ProjectDeleteResult,
  ProjectLifecycleResult,
  ProjectRecord,
  ProjectStore,
  ProjectUpdateResult,
} from '../src/services/projects/project.store.js';
import {
  createProjectSchema,
  projectParamSchema,
  publishProjectSchema,
  updateProjectSchema,
} from '../src/validators/project.validators.js';

const actorId = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const projectId = '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';

const validProject = {
  divisionId: null,
  title: 'Verified project',
  slug: 'Verified-Project',
  summary: 'A sufficiently detailed summary of the project work.',
  problem: 'A team-supplied problem statement.',
  solution: 'A team-supplied solution statement.',
  process: 'A team-supplied engineering approach.',
  outcomes: 'A result supported by evidence.',
  technologies: ['TypeScript'],
  demoUrl: 'https://example.org/demo',
  repoUrl: null,
  coverId: null,
  mediaIds: [],
  isFeatured: false,
  displayOrder: 0,
};

describe('Phase 4 project request validation', () => {
  it('normalizes slugs and defaults optional project fields', () => {
    const result = createProjectSchema.safeParse({
      title: validProject.title,
      slug: validProject.slug,
      summary: validProject.summary,
      problem: null,
      solution: null,
      process: null,
      outcomes: null,
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.slug, 'verified-project');
      assert.deepEqual(result.data.technologies, []);
      assert.equal(result.data.divisionId, null);
    }
  });

  it('rejects unsafe links, repeated screenshots, and incomplete updates', () => {
    assert.equal(
      createProjectSchema.safeParse({
        ...validProject,
        demoUrl: 'http://example.org/demo',
      }).success,
      false,
    );
    const duplicateMediaId = '68490e41-0da9-48f3-9b49-e0e509b54ed7';
    assert.equal(
      createProjectSchema.safeParse({
        ...validProject,
        mediaIds: [duplicateMediaId, duplicateMediaId],
      }).success,
      false,
    );
    assert.equal(updateProjectSchema.safeParse({ version: 1 }).success, false);
    assert.equal(
      updateProjectSchema.safeParse({ version: 0, title: 'Changed title' }).success,
      false,
    );
    assert.equal(projectParamSchema.safeParse({ id: 'not-a-uuid' }).success, false);
    assert.equal(projectParamSchema.safeParse({ slug: 'valid-project' }).success, true);
    assert.equal(publishProjectSchema.safeParse({ outcomesVerified: 'yes' }).success, false);
  });
});

class InMemoryProjectStore implements ProjectStore {
  public projects = new Map<string, ProjectRecord>();

  async listPublic(): Promise<ProjectRecord[]> {
    return [...this.projects.values()].filter((project) => project.status === 'published');
  }

  async getPublicBySlug(slug: string): Promise<ProjectRecord | null> {
    return (
      [...this.projects.values()].find(
        (project) =>
          project.status === 'published' &&
          (typeof project.publishedData?.slug === 'string'
            ? project.publishedData.slug
            : project.slug) === slug,
      ) ?? null
    );
  }

  async listAdmin(): Promise<ProjectRecord[]> {
    return [...this.projects.values()];
  }

  async getAdminById(id: string): Promise<ProjectRecord | null> {
    return this.projects.get(id) ?? null;
  }

  async create(input, _actorId, now): Promise<ProjectCreateResult> {
    if ([...this.projects.values()].some((item) => item.slug === input.slug)) {
      return { kind: 'duplicate_slug' };
    }
    const project = projectRecord({
      ...input,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.projects.set(project.id, project);
    return { kind: 'created', project };
  }

  async update(id, input, _actorId, now): Promise<ProjectUpdateResult> {
    const current = this.projects.get(id);
    if (!current) return { kind: 'not_found' };
    if (current.version !== input.version) return { kind: 'stale' };
    if (
      input.slug !== undefined &&
      [...this.projects.values()].some(
        (item) =>
          item.id !== id &&
          (item.slug === input.slug || item.publishedData?.slug === input.slug),
      )
    ) {
      return { kind: 'duplicate_slug' };
    }
    const updated: ProjectRecord = {
      ...current,
      ...input,
      mediaIds: input.mediaIds ?? current.mediaIds,
      screenshots: input.mediaIds
        ? current.screenshots.filter((media) => input.mediaIds?.includes(media.id))
        : current.screenshots,
      updatedAt: now,
      version: current.version + 1,
    };
    this.projects.set(id, updated);
    return { kind: 'updated', project: updated };
  }

  async publish(id, input, _actorId, now, version: number): Promise<ProjectLifecycleResult> {
    const current = this.projects.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const outcomesVerified = input.outcomesVerified && Boolean(current.outcomes?.trim());
    const publishedData = {
      divisionId: current.divisionId,
      title: current.title,
      slug: current.slug,
      summary: current.summary,
      problem: current.problem,
      solution: current.solution,
      process: current.process,
      outcomes: outcomesVerified ? current.outcomes : null,
      outcomesVerified,
      technologies: current.technologies,
      demoUrl: current.demoUrl,
      repoUrl: current.repoUrl,
      coverId: current.coverId,
      mediaIds: current.mediaIds,
      isFeatured: current.isFeatured,
      displayOrder: current.displayOrder,
    };
    const updated: ProjectRecord = {
      ...current,
      status: 'published',
      publishedData,
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.projects.set(id, updated);
    return { kind: 'updated', project: updated };
  }

  async hide(id, _actorId, now, version: number): Promise<ProjectLifecycleResult> {
    const current = this.projects.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const updated = {
      ...current,
      status: 'hidden' as const,
      updatedAt: now,
      version: current.version + 1,
    };
    this.projects.set(id, updated);
    return { kind: 'updated', project: updated };
  }

  async delete(id, _actorId, version: number): Promise<ProjectDeleteResult> {
    const current = this.projects.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    if (current.status === 'published') return { kind: 'cannot_delete' };
    this.projects.delete(id);
    return { kind: 'deleted' };
  }
}

function projectRecord(overrides: Partial<ProjectRecord> = {}): ProjectRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: projectId,
    divisionId: null,
    division: null,
    title: 'Verified project',
    slug: 'verified-project',
    summary: 'A sufficiently detailed summary of the project work.',
    problem: 'A team-supplied problem statement.',
    solution: 'A team-supplied solution statement.',
    process: 'A team-supplied engineering approach.',
    outcomes: 'A result supported by evidence.',
    technologies: ['TypeScript'],
    demoUrl: 'https://example.org/demo',
    repoUrl: null,
    coverId: null,
    cover: null,
    mediaIds: [],
    screenshots: [],
    isFeatured: false,
    displayOrder: 0,
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Phase 4 project publishing service', () => {
  it('exposes published snapshots only and never exposes unverified outcomes', async () => {
    const store = new InMemoryProjectStore();
    store.projects.set(projectId, projectRecord());
    store.projects.set(
      '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      projectRecord({ id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', status: 'hidden' }),
    );
    const service = new ProjectService(store);
    const draft = await service.getAdminById(projectId);
    assert.equal(draft.status, 'draft');

    await service.publish(projectId, { outcomesVerified: false }, actorId, 1);
    const publicProject = await service.getPublicBySlug('verified-project');
    assert.equal(publicProject?.outcomes, null);
    assert.equal(publicProject?.problem, validProject.problem);
    assert.equal('status' in (publicProject ?? {}), false);
    assert.equal('version' in (publicProject ?? {}), false);
    assert.equal(await service.getPublicBySlug('hidden-project'), null);

    await service.update(
      projectId,
      { version: 2, title: 'Unpublished draft edit' },
      actorId,
    );
    assert.equal((await service.getPublicBySlug('verified-project'))?.title, 'Verified project');
    assert.equal((await service.getAdminById(projectId)).title, 'Unpublished draft edit');
  });

  it('publishes outcomes only with explicit verification and prevents stale updates/deletion', async () => {
    const store = new InMemoryProjectStore();
    store.projects.set(projectId, projectRecord());
    const service = new ProjectService(store, () => new Date('2027-02-01T00:00:00.000Z'));

    await assert.rejects(
      service.update(projectId, { version: 4, title: 'Stale edit' }, actorId),
      (error: unknown) => error instanceof AppError && error.code === 'STALE_PROJECT',
    );
    await service.publish(projectId, { outcomesVerified: true }, actorId, 1);
    const publicProject = await service.getPublicBySlug('verified-project');
    assert.equal(publicProject?.outcomes, validProject.outcomes);
    assert.equal((await service.getAdminById(projectId)).outcomesVerified, true);

    await assert.rejects(
      service.delete(projectId, actorId, 2),
      (error: unknown) => error instanceof AppError && error.code === 'PUBLISHED_PROJECT_DELETE',
    );
    await service.hide(projectId, actorId, 2);
    assert.equal(await service.getPublicBySlug('verified-project'), null);
    await service.delete(projectId, actorId, 3);
    assert.equal(await service.getAdminById(projectId).catch(() => null), null);
  });
});

describe('Phase 4 project API route protection', () => {
  it('protects admin reads and CSRF/origin-sensitive mutations', async () => {
    const store = new InMemoryProjectStore();
    const service = new ProjectService(store);
    const config: AppConfig = {
      nodeEnv: 'test',
      isProduction: false,
      port: 3000,
      corsAllowedOrigins: ['http://localhost:5173'],
      sessionCookieName: 'csec_session',
      sessionCookieSecure: false,
      sessionIdleMs: 30 * 60 * 1000,
      sessionAbsoluteMs: 8 * 60 * 60 * 1000,
      trustProxy: 0,
      loginMaxAttempts: 5,
      loginWindowMs: 15 * 60 * 1000,
      loginLockMs: 15 * 60 * 1000,
    };
    const requireAuth: RequestHandler = (request, _response, next) => {
      const role = request.get('X-Test-Role');
      if (role !== 'content_admin' && role !== 'super_admin') {
        next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
        return;
      }
      const now = new Date('2027-03-01T00:00:00.000Z');
      (request as AuthenticatedRequest).auth = {
        session: {
          id: '4e045c82-24b2-4f78-9a08-24fe29d019a6',
          userId: actorId,
          tokenHash: 'test-token-hash',
          createdAt: now,
          lastSeenAt: now,
          expiresAt: new Date('2027-03-01T08:00:00.000Z'),
          revokedAt: null,
        },
        user: {
          id: actorId,
          name: 'Test Content Admin',
          email: 'content@example.test',
          role,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
        csrfToken: 'project-csrf-token',
      };
      next();
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/projects',
      createProjectRoutes({ projectService: service, requireAuth, config }),
    );
    app.use(
      (
        error: unknown,
        _request: express.Request,
        response: express.Response,
        _next: express.NextFunction,
      ) => {
        void _next;
        if (error instanceof AppError) {
          response.status(error.statusCode).json(errorPayload(error));
          return;
        }
        response.status(500).json({ code: 'INTERNAL_ERROR' });
      },
    );

    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1/projects`;
    try {
      const unauthorized = await fetch(`${baseUrl}/admin/list`);
      assert.equal(unauthorized.status, 401);

      const missingCsrf = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
        },
        body: JSON.stringify(validProject),
      });
      assert.equal(missingCsrf.status, 403);

      const wrongOrigin = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://attacker.example',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'project-csrf-token',
        },
        body: JSON.stringify(validProject),
      });
      assert.equal(wrongOrigin.status, 403);

      const createdResponse = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'project-csrf-token',
        },
        body: JSON.stringify(validProject),
      });
      assert.equal(createdResponse.status, 201);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
