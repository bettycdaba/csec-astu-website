import { checkVersion } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import type { AppConfig } from '../src/config/env.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import { createAchievementRoutes } from '../src/routes/achievements.routes.js';
import { AchievementService } from '../src/services/achievements/achievement.service.js';
import type {
  AchievementCreateResult,
  AchievementLifecycleResult,
  AchievementRecord,
  AchievementStore,
  AchievementUpdateResult,
} from '../src/services/achievements/achievement.store.js';
import { AppError, errorPayload } from '../src/utils/errors.js';
import {
  achievementParamSchema,
  createAchievementSchema,
  updateAchievementSchema,
} from '../src/validators/achievement.validators.js';

const actorId = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const achievementId = '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';

const validAchievement = {
  title: 'Verified achievement',
  description: 'A verified achievement description supplied by CSEC.',
  year: 2025,
  evidence: 'https://example.org/evidence',
  isVerified: true,
  displayOrder: 0,
};

describe('Phase 4 achievement request validation', () => {
  it('allows unknown years and applies safe defaults', () => {
    const result = createAchievementSchema.safeParse({
      title: validAchievement.title,
      description: validAchievement.description,
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.year, null);
      assert.equal(result.data.evidence, null);
      assert.equal(result.data.isVerified, false);
      assert.equal(result.data.displayOrder, 0);
    }
  });

  it('rejects unsafe evidence links, out-of-range years, and empty updates', () => {
    assert.equal(
      createAchievementSchema.safeParse({
        ...validAchievement,
        evidence: 'http://example.org/evidence',
      }).success,
      false,
    );
    assert.equal(
      createAchievementSchema.safeParse({ ...validAchievement, year: 1999 }).success,
      false,
    );
    assert.equal(updateAchievementSchema.safeParse({ version: 1 }).success, false);
    assert.equal(achievementParamSchema.safeParse({ id: 'not-a-uuid' }).success, false);
  });
});

class InMemoryAchievementStore implements AchievementStore {
  public achievements = new Map<string, AchievementRecord>();
  private nextId = 0;

  async listPublic(): Promise<AchievementRecord[]> {
    return [...this.achievements.values()].filter(
      (achievement) =>
        achievement.status === 'published' && achievement.isVerified,
    );
  }

  async listAdmin(): Promise<AchievementRecord[]> {
    return [...this.achievements.values()];
  }

  async getAdminById(id: string): Promise<AchievementRecord | null> {
    return this.achievements.get(id) ?? null;
  }

  async create(input, _actorId, now): Promise<AchievementCreateResult> {
    const id =
      this.nextId++ === 0
        ? achievementId
        : '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';
    const achievement = achievementRecord({
      ...input,
      id,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.achievements.set(id, achievement);
    return { kind: 'created', achievement };
  }

  async update(id, input, _actorId, now): Promise<AchievementUpdateResult> {
    const current = this.achievements.get(id);
    if (!current) return { kind: 'not_found' };
    if (current.version !== input.version) return { kind: 'stale' };
    if (current.status === 'published' && input.isVerified === false) {
      return { kind: 'cannot_unverify_published' };
    }
    const achievement: AchievementRecord = {
      ...current,
      title: input.title ?? current.title,
      description: input.description ?? current.description,
      year: input.year === undefined ? current.year : input.year,
      evidence: input.evidence === undefined ? current.evidence : input.evidence,
      isVerified: input.isVerified ?? current.isVerified,
      displayOrder: input.displayOrder ?? current.displayOrder,
      updatedAt: now,
      version: current.version + 1,
    };
    this.achievements.set(id, achievement);
    return { kind: 'updated', achievement };
  }

  async publish(id, _actorId, now, version: number): Promise<AchievementLifecycleResult | { kind: 'unverified' }> {
    const current = this.achievements.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    if (!current.isVerified) return { kind: 'unverified' };
    const achievement: AchievementRecord = {
      ...current,
      status: 'published',
      publishedData: {
        title: current.title,
        description: current.description,
        year: current.year,
        evidence: current.evidence,
        isVerified: true,
        displayOrder: current.displayOrder,
      },
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.achievements.set(id, achievement);
    return { kind: 'updated', achievement };
  }

  async hide(id, _actorId, now, version: number): Promise<AchievementLifecycleResult> {
    const current = this.achievements.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const achievement: AchievementRecord = {
      ...current,
      status: 'hidden',
      updatedAt: now,
      version: current.version + 1,
    };
    this.achievements.set(id, achievement);
    return { kind: 'updated', achievement };
  }
}

function achievementRecord(
  overrides: Partial<AchievementRecord> = {},
): AchievementRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: achievementId,
    title: 'Verified achievement',
    description: 'A verified achievement description supplied by CSEC.',
    year: 2025,
    evidence: 'https://example.org/evidence',
    isVerified: true,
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

describe('Phase 4 achievement publishing service', () => {
  it('exposes verified published snapshots only and preserves them through draft edits', async () => {
    const store = new InMemoryAchievementStore();
    store.achievements.set(achievementId, achievementRecord({ displayOrder: 2 }));
    store.achievements.set(
      '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      achievementRecord({
        id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        title: 'Year unknown achievement',
        year: null,
        displayOrder: 1,
        isVerified: true,
      }),
    );
    store.achievements.set(
      '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      achievementRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        status: 'hidden',
      }),
    );
    const service = new AchievementService(store);
    await service.publish('1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', actorId, 1);
    await service.publish(achievementId, actorId, 1);
    await service.update(
      achievementId,
      { version: 2, title: 'Unpublished achievement edit' },
      actorId,
    );

    const publicAchievements = await service.listPublic();
    assert.deepEqual(publicAchievements.map((item) => item.title), [
      'Year unknown achievement',
      'Verified achievement',
    ]);
    assert.equal(publicAchievements[0]?.year, null);
    assert.equal(publicAchievements[1]?.year, 2025);
    assert.equal('status' in (publicAchievements[1] ?? {}), false);
    assert.equal((await service.getAdminById(achievementId)).title, 'Unpublished achievement edit');
    assert.equal(await service.listAdmin().then((items) => items.length), 3);
  });

  it('blocks unverified publishing and requires hiding before removing verification', async () => {
    const store = new InMemoryAchievementStore();
    store.achievements.set(
      achievementId,
      achievementRecord({ isVerified: false }),
    );
    const service = new AchievementService(store);

    await assert.rejects(
      service.update(achievementId, { version: 0, title: 'Stale edit' }, actorId),
      (error: unknown) =>
        error instanceof AppError && error.code === 'STALE_ACHIEVEMENT',
    );
    await assert.rejects(
      service.publish(achievementId, actorId, 1),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'UNVERIFIED_ACHIEVEMENT' &&
        Boolean(error.fieldErrors?.isVerified),
    );
    await service.update(
      achievementId,
      { version: 1, isVerified: true },
      actorId,
    );
    await service.publish(achievementId, actorId, 2);
    await assert.rejects(
      service.update(achievementId, { version: 3, isVerified: false }, actorId),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'PUBLISHED_ACHIEVEMENT_REQUIRES_VERIFICATION',
    );
    await service.hide(achievementId, actorId, 3);
    const updated = await service.update(
      achievementId,
      { version: 4, isVerified: false },
      actorId,
    );
    assert.equal(updated.isVerified, false);
    assert.deepEqual(await service.listPublic(), []);
  });
});

describe('Phase 4 achievement API route protection', () => {
  it('protects admin requests and returns a field error when publishing unverified content', async () => {
    const store = new InMemoryAchievementStore();
    const service = new AchievementService(store);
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
        csrfToken: 'achievement-csrf-token',
      };
      next();
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/achievements',
      createAchievementRoutes({ achievementService: service, requireAuth, config }),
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
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1/achievements`;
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
        body: JSON.stringify(validAchievement),
      });
      assert.equal(missingCsrf.status, 403);

      const createResponse = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'achievement-csrf-token',
        },
        body: JSON.stringify({
          ...validAchievement,
          isVerified: false,
        }),
      });
      assert.equal(createResponse.status, 201);
      const created = (await createResponse.json()) as {
        achievement: { id: string };
      };

      const publishResponse = await fetch(
        `${baseUrl}/admin/${created.achievement.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ version: 1 }),
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'achievement-csrf-token',
          },
        },
      );
      assert.equal(publishResponse.status, 400);
      const body = (await publishResponse.json()) as {
        fieldErrors: Record<string, string[]>;
      };
      assert.ok(body.fieldErrors.isVerified);
      const publicResponse = await fetch(baseUrl);
      assert.equal(publicResponse.status, 200);
      assert.deepEqual(await publicResponse.json(), { achievements: [] });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
