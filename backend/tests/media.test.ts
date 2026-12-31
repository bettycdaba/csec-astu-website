import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type RequestHandler } from 'express';
import { describe, it } from 'node:test';
import { loadConfig, type AppConfig } from '../src/config/env.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import { createMediaRoutes } from '../src/routes/media.routes.js';
import {
  CloudinaryService,
  MAX_IMAGE_BYTES,
  validateImageUpload,
  type ImageUploadInput,
} from '../src/services/media/cloudinary.service.js';
import { MediaService } from '../src/services/media/media.service.js';
import type {
  MediaAssetRecord,
  MediaStore,
} from '../src/services/media/media.store.js';
import { AppError } from '../src/utils/errors.js';

const TEST_ORIGIN = 'https://csec-astu.org';
const USER_ID = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const IMAGE_INPUT: ImageUploadInput = {
  bytes: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]),
  contentType: 'image/png',
  altText: 'A placeholder workshop image',
};

const cloudinaryConfig = {
  cloudName: 'test-cloud',
  apiKey: 'test-key',
  apiSecret: 'test-secret',
};

function createTestConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'production',
    isProduction: true,
    port: 0,
    corsAllowedOrigins: [TEST_ORIGIN],
    sessionCookieName: 'csec_session',
    sessionCookieSecure: true,
    sessionIdleMs: 30 * 60 * 1000,
    sessionAbsoluteMs: 8 * 60 * 60 * 1000,
    trustProxy: 0,
    loginMaxAttempts: 5,
    loginWindowMs: 15 * 60 * 1000,
    loginLockMs: 15 * 60 * 1000,
    ...overrides,
  };
}

function cloudinaryResponse(overrides: Record<string, unknown> = {}): Response {
  return new Response(
    JSON.stringify({
      public_id: 'csec-astu/events/test-image',
      secure_url:
        'https://res.cloudinary.com/test-cloud/image/upload/v1/csec-astu/events/test-image.png',
      width: 1200,
      height: 800,
      bytes: IMAGE_INPUT.bytes.length,
      format: 'png',
      eager: [
        {
          secure_url:
            'https://res.cloudinary.com/test-cloud/image/upload/c_limit,w_640/test-image.png',
        },
        {
          secure_url:
            'https://res.cloudinary.com/test-cloud/image/upload/c_limit,w_1280/test-image.png',
        },
      ],
      ...overrides,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

class InMemoryMediaStore implements MediaStore {
  public records: MediaAssetRecord[] = [];

  async create(input: {
    providerId: string;
    url: string;
    width: number;
    height: number;
    bytes: number;
    altText: string;
    uploadedBy: string;
  }): Promise<MediaAssetRecord> {
    const record = {
      id: '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      ...input,
    };
    this.records.push(record);
    return record;
  }
}

const testAuth: NonNullable<AuthenticatedRequest['auth']> = {
  session: {
    id: '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
    userId: USER_ID,
    tokenHash: 'session-token-hash',
    createdAt: new Date('2026-12-31T00:00:00.000Z'),
    lastSeenAt: new Date('2026-12-31T00:00:00.000Z'),
    expiresAt: new Date('2027-01-01T00:00:00.000Z'),
    revokedAt: null,
  },
  user: {
    id: USER_ID,
    name: 'Test Content Admin',
    email: 'content-admin@example.org',
    role: 'content_admin',
    isActive: true,
    createdAt: new Date('2026-12-31T00:00:00.000Z'),
    updatedAt: new Date('2026-12-31T00:00:00.000Z'),
  },
  csrfToken: 'valid-csrf-token',
};

async function startRouteServer(authenticated: boolean) {
  const store = new InMemoryMediaStore();
  const cloudinary = new CloudinaryService(cloudinaryConfig, async () =>
    cloudinaryResponse(),
  );
  const mediaService = new MediaService(cloudinary, store);
  const app = express();
  const requireAuth: RequestHandler = (request, _response, next) => {
    if (!authenticated) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }
    (request as AuthenticatedRequest).auth = testAuth;
    next();
  };
  app.use(
    '/api/v1/media',
    createMediaRoutes({
      mediaService,
      requireAuth,
      config: createTestConfig(),
    }),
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
        response.status(error.statusCode).json({ code: error.code });
        return;
      }
      response.status(500).json({ code: 'INTERNAL_ERROR' });
    },
  );
  const server: Server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, '127.0.0.1', () =>
      resolve(listeningServer),
    );
  });
  const port = (server.address() as AddressInfo).port;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    store,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

describe('Phase 3 media upload validation and persistence', () => {
  it('accepts matching JPEG, PNG, and WebP signatures', () => {
    assert.equal(
      validateImageUpload({
        ...IMAGE_INPUT,
        contentType: 'image/jpeg',
        bytes: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      }),
      'image/jpeg',
    );
    assert.equal(validateImageUpload(IMAGE_INPUT), 'image/png');
    assert.equal(
      validateImageUpload({
        ...IMAGE_INPUT,
        contentType: 'image/webp',
        bytes: Buffer.from('RIFF0000WEBP'),
      }),
      'image/webp',
    );
  });

  it('rejects unsupported, spoofed, empty, oversized, and missing-alt-text uploads', () => {
    assert.throws(
      () =>
        validateImageUpload({ ...IMAGE_INPUT, contentType: 'image/svg+xml' }),
      (error: unknown) => error instanceof AppError && error.statusCode === 415,
    );
    assert.throws(
      () =>
        validateImageUpload({
          ...IMAGE_INPUT,
          bytes: Buffer.from('not an image'),
        }),
      (error: unknown) =>
        error instanceof AppError && error.code === 'INVALID_IMAGE_CONTENT',
    );
    assert.throws(
      () => validateImageUpload({ ...IMAGE_INPUT, bytes: Buffer.alloc(0) }),
      (error: unknown) =>
        error instanceof AppError && error.code === 'EMPTY_IMAGE',
    );
    assert.throws(
      () =>
        validateImageUpload({
          ...IMAGE_INPUT,
          bytes: Buffer.alloc(MAX_IMAGE_BYTES + 1),
        }),
      (error: unknown) => error instanceof AppError && error.statusCode === 413,
    );
    assert.throws(
      () => validateImageUpload({ ...IMAGE_INPUT, altText: '  ' }),
      (error: unknown) =>
        error instanceof AppError && error.code === 'INVALID_ALT_TEXT',
    );
  });

  it('uploads with signed provider parameters and persists a metadata-stripped URL', async () => {
    let observedForm: FormData | undefined;
    const cloudinary = new CloudinaryService(
      cloudinaryConfig,
      async (input, init) => {
        assert.equal(
          String(input),
          'https://api.cloudinary.com/v1_1/test-cloud/image/upload',
        );
        assert.equal(init?.method, 'POST');
        observedForm = init?.body as FormData;
        return cloudinaryResponse();
      },
      () => 1_800_000_000_000,
    );
    const store = new InMemoryMediaStore();
    const service = new MediaService(cloudinary, store);

    const media = await service.upload(IMAGE_INPUT, USER_ID);

    assert.equal(media.providerId, 'csec-astu/events/test-image');
    assert.equal(
      media.url,
      'https://res.cloudinary.com/test-cloud/image/upload/fl_strip,f_auto,q_auto/v1/csec-astu/events/test-image.png',
    );
    assert.equal(media.altText, IMAGE_INPUT.altText);
    assert.equal(media.uploadedBy, USER_ID);
    assert.equal(store.records.length, 1);
    assert.equal(observedForm?.get('api_key'), 'test-key');
    assert.equal(
      observedForm?.get('eager')?.toString().includes('w_640'),
      true,
    );
    assert.equal(
      observedForm?.get('eager')?.toString().includes('w_1280'),
      true,
    );
    assert.equal(typeof observedForm?.get('signature'), 'string');
  });

  it('does not persist an asset when Cloudinary rejects the upload', async () => {
    const cloudinary = new CloudinaryService(
      cloudinaryConfig,
      async () => new Response('provider error', { status: 400 }),
    );
    const store = new InMemoryMediaStore();
    const service = new MediaService(cloudinary, store);

    await assert.rejects(
      service.upload(IMAGE_INPUT, USER_ID),
      (error: unknown) =>
        error instanceof AppError && error.code === 'IMAGE_PROVIDER_ERROR',
    );
    assert.equal(store.records.length, 0);
  });

  it('rejects uploads when Cloudinary is not configured', async () => {
    const cloudinary = new CloudinaryService(undefined);
    await assert.rejects(
      cloudinary.upload(IMAGE_INPUT),
      (error: unknown) => error instanceof AppError && error.statusCode === 503,
    );
  });

  it('requires Cloudinary settings to be configured together', () => {
    assert.throws(
      () =>
        loadConfig({ NODE_ENV: 'test', CLOUDINARY_CLOUD_NAME: 'test-cloud' }),
      /CLOUDINARY_CLOUD_NAME/,
    );
    const config = loadConfig({
      NODE_ENV: 'test',
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
    });
    assert.deepEqual(config.cloudinary, cloudinaryConfig);
  });

  it('requires an authenticated administrator and a CSRF token', async () => {
    const anonymous = await startRouteServer(false);
    try {
      const response = await fetch(`${anonymous.baseUrl}/api/v1/media/images`, {
        method: 'POST',
        headers: {
          Origin: TEST_ORIGIN,
          'Content-Type': IMAGE_INPUT.contentType,
          'X-Image-Alt-Text': encodeURIComponent(IMAGE_INPUT.altText),
        },
        body: IMAGE_INPUT.bytes,
      });
      assert.equal(response.status, 401);
      assert.equal(anonymous.store.records.length, 0);
    } finally {
      await anonymous.close();
    }

    const signedIn = await startRouteServer(true);
    try {
      const response = await fetch(`${signedIn.baseUrl}/api/v1/media/images`, {
        method: 'POST',
        headers: {
          Origin: TEST_ORIGIN,
          'Content-Type': IMAGE_INPUT.contentType,
          'X-Image-Alt-Text': encodeURIComponent(IMAGE_INPUT.altText),
        },
        body: IMAGE_INPUT.bytes,
      });
      assert.equal(response.status, 403);
      assert.equal(signedIn.store.records.length, 0);
    } finally {
      await signedIn.close();
    }

    const validRequest = await startRouteServer(true);
    try {
      const response = await fetch(
        `${validRequest.baseUrl}/api/v1/media/images`,
        {
          method: 'POST',
          headers: {
            Origin: TEST_ORIGIN,
            'Content-Type': IMAGE_INPUT.contentType,
            'X-Image-Alt-Text': encodeURIComponent(IMAGE_INPUT.altText),
            'X-CSRF-Token': 'valid-csrf-token',
          },
          body: IMAGE_INPUT.bytes,
        },
      );
      assert.equal(response.status, 201);
      assert.equal(validRequest.store.records.length, 1);
    } finally {
      await validRequest.close();
    }
  });
});
