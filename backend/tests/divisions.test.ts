import { checkVersion } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import type { AppConfig } from '../src/config/env.js';
import { createDivisionRoutes } from '../src/routes/divisions.routes.js';
import { AppError, errorPayload } from '../src/utils/errors.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import {
  createDivisionSchema,
  divisionParamSchema,
  updateDivisionSchema,
} from '../src/validators/division.validators.js';
import { DivisionService } from '../src/services/divisions/division.service.js';
import type {
  DivisionCreateResult,
  DivisionDeleteResult,
  DivisionLifecycleResult,
  DivisionRecord,
  DivisionStore,
  DivisionUpdateResult,
} from '../src/services/divisions/division.store.js';

const actorId = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const divisionId = '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';

const validDivision = {
  name: 'Robotics Division',
  slug: 'Robotics-Division',
  description: 'A division profile with enough detail to describe its work.',
  capabilities: ['Embedded systems'],
  technologies: ['C'],
  activities: 'Approved workshop information.',
  displayOrder: 0,
  mediaIds: [],
};

describe('Phase 4 division request validation', () => {
  it('normalizes the slug and applies defaults', () => {
    const result = createDivisionSchema.safeParse(validDivision);
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.slug, 'robotics-division');
      assert.deepEqual(result.data.mediaIds, []);
    }
  });

  it('rejects invalid slugs, duplicate media, and empty updates', () => {
    assert.equal(
      createDivisionSchema.safeParse({ ...validDivision, slug: 'not a slug!' })
        .success,
      false,
    );
    const duplicateMediaId = '68490e41-0da9-48f3-9b49-e0e509b54ed7';
    assert.equal(
      createDivisionSchema.safeParse({
        ...validDivision,
        mediaIds: [duplicateMediaId, duplicateMediaId],
      }).success,
      false,
    );
    assert.equal(updateDivisionSchema.safeParse({ version: 1 }).success, false);
    assert.equal(
      updateDivisionSchema.safeParse({ version: 0, name: 'Updated name' })
        .success,
      false,
    );
    assert.equal(
      divisionParamSchema.safeParse({ id: 'not-a-uuid' }).success,
      false,
    );
    assert.equal(
      divisionParamSchema.safeParse({ slug: 'robotics-division' }).success,
      true,
    );
  });
});

class InMemoryDivisionStore implements DivisionStore {
  public divisions = new Map<string, DivisionRecord>();

  seed(division: DivisionRecord): void {
    this.divisions.set(division.id, division);
  }

  async listPublic(): Promise<DivisionRecord[]> {
    return [...this.divisions.values()]
      .filter((division) => division.status === 'published')
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
      );
  }

  async getPublicBySlug(slug: string): Promise<DivisionRecord | null> {
    return (
      [...this.divisions.values()].find(
        (division) => division.slug === slug && division.status === 'published',
      ) ?? null
    );
  }

  async listAdmin(): Promise<DivisionRecord[]> {
    return [...this.divisions.values()];
  }

  async getAdminById(id: string): Promise<DivisionRecord | null> {
    return this.divisions.get(id) ?? null;
  }

  async create(input, createdBy, now): Promise<DivisionCreateResult> {
    if (
      [...this.divisions.values()].some(
        (item) => item.slug === input.slug || item.name === input.name,
      )
    ) {
      return { kind: 'duplicate_identity' };
    }
    const division = divisionRecord({
      name: input.name,
      slug: input.slug,
      description: input.description,
      capabilities: input.capabilities,
      technologies: input.technologies,
      activities: input.activities ?? null,
      displayOrder: input.displayOrder,
      mediaIds: input.mediaIds,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    });
    void createdBy;
    this.divisions.set(division.id, division);
    return { kind: 'created', division };
  }

  async update(id, input, _actorId, now): Promise<DivisionUpdateResult> {
    const current = this.divisions.get(id);
    if (!current) return { kind: 'not_found' };
    if (current.version !== input.version) return { kind: 'stale' };
    if (
      [...this.divisions.values()].some(
        (item) =>
          item.id !== id &&
          ((input.slug !== undefined && item.slug === input.slug) ||
            (input.name !== undefined && item.name === input.name)),
      )
    ) {
      return { kind: 'duplicate_identity' };
    }
    const updated: DivisionRecord = {
      ...current,
      name: input.name ?? current.name,
      slug: input.slug ?? current.slug,
      description: input.description ?? current.description,
      capabilities: input.capabilities ?? current.capabilities,
      technologies: input.technologies ?? current.technologies,
      activities:
        input.activities !== undefined ? input.activities : current.activities,
      displayOrder: input.displayOrder ?? current.displayOrder,
      mediaIds: input.mediaIds ?? current.mediaIds,
      media:
        input.mediaIds === undefined
          ? current.media
          : input.mediaIds.flatMap((mediaId) => {
              const media = current.media.find((item) => item.id === mediaId);
              return media ? [media] : [];
            }),
      updatedAt: now,
      version: current.version + 1,
    };
    this.divisions.set(id, updated);
    return { kind: 'updated', division: updated };
  }

  async publish(id, _actorId, now, version: number): Promise<DivisionLifecycleResult> {
    const current = this.divisions.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const updated: DivisionRecord = {
      ...current,
      status: 'published',
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
      publishedData: {
        name: current.name,
        slug: current.slug,
        description: current.description,
        capabilities: current.capabilities,
        technologies: current.technologies,
        activities: current.activities,
        displayOrder: current.displayOrder,
        mediaIds: current.mediaIds,
      },
    };
    this.divisions.set(id, updated);
    return { kind: 'updated', division: updated };
  }

  async hide(id, _actorId, now, version: number): Promise<DivisionLifecycleResult> {
    const current = this.divisions.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const updated = {
      ...current,
      status: 'hidden' as const,
      updatedAt: now,
      version: current.version + 1,
    };
    this.divisions.set(id, updated);
    return { kind: 'updated', division: updated };
  }

  async delete(id, actorId, version: number): Promise<DivisionDeleteResult> {
    void actorId;
    const current = this.divisions.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    if (current.status === 'published') return { kind: 'published' };
    if (current.projectCount > 0) return { kind: 'cannot_delete' };
    this.divisions.delete(id);
    return { kind: 'deleted' };
  }
}

function divisionRecord(
  overrides: Partial<DivisionRecord> = {},
): DivisionRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: divisionId,
    name: 'Placeholder division',
    slug: 'placeholder-division',
    description: 'A placeholder division description for testing.',
    capabilities: ['Placeholder capability'],
    technologies: ['Placeholder technology'],
    activities: null,
    displayOrder: 0,
    mediaIds: [],
    media: [],
    projects: [],
    projectCount: 0,
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Phase 4 division publishing service', () => {
  it('exposes only published divisions and retains the published snapshot after editing', async () => {
    const store = new InMemoryDivisionStore();
    const published = divisionRecord({ status: 'published' });
    store.seed(published);
    store.seed(
      divisionRecord({
        id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        slug: 'draft-division',
      }),
    );
    store.seed(
      divisionRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        slug: 'hidden-division',
        status: 'hidden',
      }),
    );
    const service = new DivisionService(store);
    await service.publish(published.id, actorId, 1);
    await service.update(
      published.id,
      { version: 2, name: 'Updated current name' },
      actorId,
    );

    const publicDivisions = await service.listPublic();
    assert.deepEqual(
      publicDivisions.map((item) => item.name),
      ['Placeholder division'],
    );
    assert.equal(await service.getPublicBySlug('draft-division'), null);
    assert.equal(await service.getPublicBySlug('hidden-division'), null);
    assert.equal('version' in (publicDivisions[0] ?? {}), false);
    assert.equal(
      (await service.getAdminById(published.id)).name,
      'Updated current name',
    );
  });

  it('publishes reordered divisions and blocks deletion while projects remain assigned', async () => {
    const store = new InMemoryDivisionStore();
    const division = divisionRecord({ projectCount: 1 });
    store.seed(division);
    const service = new DivisionService(
      store,
      () => new Date('2027-02-01T00:00:00.000Z'),
    );

    await assert.rejects(
      service.delete(division.id, actorId, 1),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes('projects before deleting'),
    );
    assert.equal(
      (
        await service.update(
          division.id,
          { version: 1, displayOrder: 4 },
          actorId,
        )
      ).displayOrder,
      4,
    );
    assert.equal(
      (await service.publish(division.id, actorId, 2)).status,
      'published',
    );
    const published = await service.getPublicBySlug(division.slug);
    assert.equal(published?.displayOrder, 4);

    const current = store.divisions.get(division.id);
    assert.ok(current);
    store.divisions.set(division.id, { ...current, projectCount: 0 });
    await assert.rejects(service.delete(division.id, actorId, 3), { statusCode: 409, code: 'PUBLISHED_DIVISION_DELETE' });
    await service.hide(division.id, actorId, 3);
    await service.delete(division.id, actorId, 4);
    assert.equal(await service.getPublicBySlug(division.slug), null);
  });

  it('rejects stale edits and duplicate identities', async () => {
    const store = new InMemoryDivisionStore();
    store.seed(
      divisionRecord({ name: 'Existing division', slug: 'existing-division' }),
    );
    store.seed(
      divisionRecord({
        id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        name: 'Another division',
        slug: 'another-division',
      }),
    );
    const service = new DivisionService(store);

    await assert.rejects(
      service.update(divisionId, { version: 99, name: 'Stale name' }, actorId),
      (error: unknown) => error instanceof Error && error.name === 'AppError',
    );
    await assert.rejects(
      service.update(
        '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        { version: 1, name: 'Existing division' },
        actorId,
      ),
      (error: unknown) =>
        error instanceof Error && error.message.includes('already exists'),
    );
  });
});

describe('Phase 4 division API routes', () => {
  it('publishes public division data and protects all admin mutations', async () => {
    const store = new InMemoryDivisionStore();
    const service = new DivisionService(
      store,
      () => new Date('2027-03-01T00:00:00.000Z'),
    );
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
        csrfToken: 'division-csrf-token',
      };
      next();
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/divisions',
      createDivisionRoutes({ divisionService: service, requireAuth, config }),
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
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1/divisions`;
    try {
      const publicBefore = await fetch(baseUrl);
      assert.equal(publicBefore.status, 200);

      const unauthorized = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validDivision),
      });
      assert.equal(unauthorized.status, 401);

      const missingCsrf = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
        },
        body: JSON.stringify(validDivision),
      });
      assert.equal(missingCsrf.status, 403);

      const createdResponse = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'division-csrf-token',
        },
        body: JSON.stringify(validDivision),
      });
      assert.equal(createdResponse.status, 201);
      const created = (await createdResponse.json()) as {
        division: { id: string; slug: string };
      };

      const publishResponse = await fetch(
        `${baseUrl}/admin/${created.division.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ version: 1 }),
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'division-csrf-token',
          },
        },
      );
      assert.equal(publishResponse.status, 200);
      for (const [version, status] of [[undefined, 400], [0, 400], ['1', 400], [1.5, 400], [1, 409]]) {
        const response = await fetch(`${baseUrl}/admin/${created.division.id}/hide`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'division-csrf-token',
          },
          body: JSON.stringify({ version }),
        });
        assert.equal(response.status, status);
      }

      const publicDivision = await fetch(`${baseUrl}/${created.division.slug}`);
      assert.equal(publicDivision.status, 200);
      const publicBody = (await publicDivision.json()) as {
        division: { name: string; status?: string };
      };
      assert.equal(publicBody.division.name, validDivision.name);
      assert.equal('status' in publicBody.division, false);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
