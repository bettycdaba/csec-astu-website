import { checkVersion } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import type { AppConfig } from '../src/config/env.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import { createTimelineRoutes } from '../src/routes/timeline.routes.js';
import { TimelineService } from '../src/services/timeline/timeline.service.js';
import type {
  TimelineCreateResult,
  TimelineLifecycleResult,
  TimelineRecord,
  TimelineStore,
  TimelineUpdateResult,
} from '../src/services/timeline/timeline.store.js';
import { AppError, errorPayload } from '../src/utils/errors.js';
import {
  createTimelineSchema,
  timelineParamSchema,
  updateTimelineSchema,
} from '../src/validators/timeline.validators.js';

const actorId = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const entryId = '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';

const validEntry = {
  year: 2025,
  exactDate: '2025-06-08',
  title: 'Verified milestone',
  description: 'A historical entry supplied by the club.',
  imageId: null,
  displayOrder: 0,
};

describe('Phase 4 timeline request validation', () => {
  it('accepts matching date and year and applies optional defaults', () => {
    const result = createTimelineSchema.safeParse({
      year: 2025,
      exactDate: validEntry.exactDate,
      title: validEntry.title,
      description: validEntry.description,
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.imageId, null);
      assert.equal(result.data.displayOrder, 0);
    }
  });

  it('rejects missing required values, invalid dates, date-year mismatches and empty edits', () => {
    const missing = createTimelineSchema.safeParse({
      year: 2025,
      exactDate: null,
      title: '',
      description: '',
    });
    assert.equal(missing.success, false);
    if (!missing.success) {
      assert.deepEqual(
        new Set(missing.error.issues.map((issue) => issue.path[0])),
        new Set(['title', 'description']),
      );
    }
    assert.equal(
      createTimelineSchema.safeParse({ ...validEntry, exactDate: '2024-02-30' }).success,
      false,
    );
    const mismatch = createTimelineSchema.safeParse({
      ...validEntry,
      year: 2024,
    });
    assert.equal(mismatch.success, false);
    if (!mismatch.success) {
      assert.equal(mismatch.error.issues.some((issue) => issue.path[0] === 'exactDate'), true);
    }
    assert.equal(updateTimelineSchema.safeParse({ version: 1 }).success, false);
    assert.equal(
      updateTimelineSchema.safeParse({ year: 2024, exactDate: '2025-06-08', version: 1 })
        .success,
      false,
    );
    assert.equal(timelineParamSchema.safeParse({ id: 'not-a-uuid' }).success, false);
  });
});

class InMemoryTimelineStore implements TimelineStore {
  public entries = new Map<string, TimelineRecord>();

  async listPublic(): Promise<TimelineRecord[]> {
    return [...this.entries.values()].filter((entry) => entry.status === 'published');
  }

  async listAdmin(): Promise<TimelineRecord[]> {
    return [...this.entries.values()];
  }

  async getAdminById(id: string): Promise<TimelineRecord | null> {
    return this.entries.get(id) ?? null;
  }

  async create(input, _actorId, now): Promise<TimelineCreateResult> {
    const entry = timelineRecord({
      ...input,
      exactDate: input.exactDate ? new Date(`${input.exactDate}T00:00:00.000Z`) : null,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.entries.set(entry.id, entry);
    return { kind: 'created', entry };
  }

  async update(id, input, _actorId, now): Promise<TimelineUpdateResult> {
    const current = this.entries.get(id);
    if (!current) return { kind: 'not_found' };
    if (input.version !== current.version) return { kind: 'stale' };
    const entry: TimelineRecord = {
      ...current,
      year: input.year ?? current.year,
      exactDate:
        input.exactDate === undefined
          ? current.exactDate
          : input.exactDate === null
            ? null
            : new Date(`${input.exactDate}T00:00:00.000Z`),
      title: input.title ?? current.title,
      description: input.description ?? current.description,
      imageId: input.imageId === undefined ? current.imageId : input.imageId,
      displayOrder: input.displayOrder ?? current.displayOrder,
      updatedAt: now,
      version: current.version + 1,
    };
    this.entries.set(id, entry);
    return { kind: 'updated', entry };
  }

  async publish(id, _actorId, now, version: number): Promise<TimelineLifecycleResult> {
    const current = this.entries.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const entry: TimelineRecord = {
      ...current,
      status: 'published',
      publishedData: {
        year: current.year,
        exactDate: current.exactDate?.toISOString().slice(0, 10) ?? null,
        title: current.title,
        description: current.description,
        imageId: current.imageId,
        displayOrder: current.displayOrder,
      },
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.entries.set(id, entry);
    return { kind: 'updated', entry };
  }

  async hide(id, _actorId, now, version: number): Promise<TimelineLifecycleResult> {
    const current = this.entries.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const entry = {
      ...current,
      status: 'hidden' as const,
      updatedAt: now,
      version: current.version + 1,
    };
    this.entries.set(id, entry);
    return { kind: 'updated', entry };
  }
}

function timelineRecord(overrides: Partial<TimelineRecord> = {}): TimelineRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: entryId,
    year: 2025,
    exactDate: new Date('2025-06-08T00:00:00.000Z'),
    title: 'Verified milestone',
    description: 'A historical entry supplied by the club.',
    imageId: null,
    image: null,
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

describe('Phase 4 timeline publishing service', () => {
  it('returns published entries only, preserves snapshots and sorts by display order', async () => {
    const store = new InMemoryTimelineStore();
    store.entries.set(
      entryId,
      timelineRecord({ displayOrder: 2, title: 'Later milestone' }),
    );
    store.entries.set(
      '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      timelineRecord({
        id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        displayOrder: 1,
        exactDate: null,
        title: 'Year-only milestone',
      }),
    );
    store.entries.set(
      '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      timelineRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        status: 'hidden',
      }),
    );
    const service = new TimelineService(store);
    await service.publish(entryId, actorId, 1);
    await service.publish('1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf', actorId, 1);
    await service.update(
      entryId,
      { version: 2, title: 'Unpublished title edit', displayOrder: 0 },
      actorId,
    );

    const snapshotEntries = await service.listPublic();
    assert.deepEqual(snapshotEntries.map((entry) => entry.title), [
      'Year-only milestone',
      'Later milestone',
    ]);
    assert.equal(snapshotEntries[0]?.exactDate, null);
    assert.equal('status' in (snapshotEntries[0] ?? {}), false);
    assert.equal('version' in (snapshotEntries[0] ?? {}), false);
    assert.equal((await service.getAdminById(entryId)).title, 'Unpublished title edit');

    await service.publish(entryId, actorId, 3);
    const republishedEntries = await service.listPublic();
    assert.deepEqual(republishedEntries.map((entry) => entry.title), [
      'Unpublished title edit',
      'Year-only milestone',
    ]);
  });

  it('blocks publishing incomplete or inconsistent history with field-level errors', async () => {
    const store = new InMemoryTimelineStore();
    store.entries.set(
      entryId,
      timelineRecord({
        year: 1999,
        exactDate: new Date('2025-06-08T00:00:00.000Z'),
        title: ' ',
        description: ' ',
      }),
    );
    const service = new TimelineService(store);
    await assert.rejects(
      service.update(entryId, { version: 1, year: 2024 }, actorId),
      (error: unknown) =>
        error instanceof AppError &&
        error.fieldErrors?.exactDate?.[0] ===
          'The exact date must fall within the selected year.',
    );
    await assert.rejects(
      service.publish(entryId, actorId, 1),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'VALIDATION_ERROR' &&
        Object.keys(error.fieldErrors ?? {}).sort().join(',') ===
          'description,exactDate,title,year',
    );
    assert.equal(store.entries.get(entryId)?.status, 'draft');
  });
});

describe('Phase 4 timeline API route protection', () => {
  it('protects admin requests and returns field-level errors for invalid entries', async () => {
    const store = new InMemoryTimelineStore();
    const service = new TimelineService(store);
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
        csrfToken: 'timeline-csrf-token',
      };
      next();
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/timeline',
      createTimelineRoutes({ timelineService: service, requireAuth, config }),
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
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1/timeline`;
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
        body: JSON.stringify(validEntry),
      });
      assert.equal(missingCsrf.status, 403);

      const invalidEntry = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'timeline-csrf-token',
        },
        body: JSON.stringify({
          exactDate: null,
          title: '',
          description: '',
        }),
      });
      assert.equal(invalidEntry.status, 400);
      const body = (await invalidEntry.json()) as {
        fieldErrors: Record<string, string[]>;
      };
      assert.ok(body.fieldErrors.year);
      assert.ok(body.fieldErrors.title);
      assert.ok(body.fieldErrors.description);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
