import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import type { AppConfig } from '../src/config/env.js';
import { LoginRateLimiter } from '../src/middleware/rateLimit.js';
import {
  toPublicAdminUser,
  type AdminUserRecord,
  type AuditLogInput,
  type AuthStore,
  type SessionRecord,
} from '../src/services/auth/auth.store.js';
import { assertPasswordPolicy, hashPassword, verifyPassword } from '../src/utils/crypto.js';

const TEST_ORIGIN = 'https://csec-astu.org';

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

/**
 * In-memory AuthStore mirroring Prisma constraints and PostgreSQL row locking
 * so authorization, CSRF, expiry, revocation, and concurrent last-Super-Admin
 * tests run deterministically without mutating or deleting live database rows.
 */
class InMemoryAuthStore implements AuthStore {
  public users = new Map<string, AdminUserRecord>();
  public sessions = new Map<string, SessionRecord>();
  public auditLogs: AuditLogInput[] = [];
  private txQueue: Promise<void> = Promise.resolve();

  seedUser(user: AdminUserRecord): void {
    this.users.set(user.id, { ...user });
  }

  private async withRowLock<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.txQueue;
    let release!: () => void;
    this.txQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }

  async findUserByEmail(email: string): Promise<AdminUserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return { ...user };
      }
    }
    return null;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<SessionRecord> {
    const session: SessionRecord = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      createdAt: input.now,
      lastSeenAt: input.now,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.sessions.set(session.id, session);
    return { ...session };
  }

  async findSessionWithUserByTokenHash(tokenHash: string) {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) {
        const user = this.users.get(session.userId);
        if (!user) {
          return null;
        }
        return { session: { ...session }, user: { ...user } };
      }
    }
    return null;
  }

  async touchSession(sessionId: string, now: Date): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastSeenAt = now;
    }
  }

  async revokeSession(sessionId: string, now: Date): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = now;
    }
  }

  async revokeAllUserSessions(userId: string, now: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.userId === userId && session.revokedAt === null) {
        session.revokedAt = now;
      }
    }
  }

  async listUsers() {
    return Array.from(this.users.values()).map(toPublicAdminUser);
  }

  async updateUserWithSuperAdminGuard(input: {
    actorId: string;
    targetId: string;
    role?: AdminUserRecord['role'];
    isActive?: boolean;
    now: Date;
  }) {
    return this.withRowLock(async () => {
      // Simulate database async boundary so simultaneous requests genuinely overlap
      // before lock acquisition.
      await new Promise((resolve) => setTimeout(resolve, 10));

      const target = this.users.get(input.targetId);
      if (!target) {
        return { kind: 'not_found' as const };
      }

      const activeSupers = Array.from(this.users.values()).filter(
        (user) => user.role === 'super_admin' && user.isActive,
      );

      const nextRole = input.role ?? target.role;
      const nextIsActive = input.isActive ?? target.isActive;
      const removesSuperAdminAccess =
        target.role === 'super_admin' &&
        target.isActive &&
        (nextRole !== 'super_admin' || !nextIsActive);

      if (removesSuperAdminAccess && activeSupers.length <= 1) {
        return { kind: 'last_super_admin' as const };
      }

      const roleChanged = nextRole !== target.role;
      const statusChanged = nextIsActive !== target.isActive;
      const shouldRevokeSessions =
        (roleChanged || !nextIsActive) && (roleChanged || statusChanged);

      const updated: AdminUserRecord = {
        ...target,
        role: nextRole,
        isActive: nextIsActive,
        updatedAt: input.now,
      };
      this.users.set(target.id, updated);

      if (shouldRevokeSessions) {
        await this.revokeAllUserSessions(target.id, input.now);
      }

      this.auditLogs.push({
        actorId: input.actorId,
        action: 'admin_user.updated',
        entityType: 'admin_user',
        entityId: target.id,
      });

      return {
        kind: 'updated' as const,
        user: toPublicAdminUser(updated),
        sessionsRevoked: shouldRevokeSessions,
      };
    });
  }

  async writeAuditLog(entry: AuditLogInput): Promise<void> {
    this.auditLogs.push(entry);
  }
}

async function startTestServer(options?: {
  config?: AppConfig;
  clock?: () => Date;
}) {
  const store = new InMemoryAuthStore();
  const config = options?.config ?? createTestConfig();
  const clock = options?.clock ?? (() => new Date('2026-12-30T10:00:00.000Z'));
  const rateLimiter = new LoginRateLimiter(config, () => clock().getTime());
  const app = createApp({ config, authStore: store, rateLimiter, clock });

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    store,
    baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

function cookiePairFromResponse(response: Response): string {
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie, 'Expected Set-Cookie header');
  return setCookie.split(';')[0] ?? '';
}

async function seedAdmin(
  store: InMemoryAuthStore,
  input: {
    email: string;
    password: string;
    role: AdminUserRecord['role'];
    isActive?: boolean;
    name?: string;
  },
): Promise<AdminUserRecord> {
  const now = new Date('2026-12-30T09:00:00.000Z');
  const user: AdminUserRecord = {
    id: randomUUID(),
    name: input.name ?? 'Test Admin',
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: input.role,
    isActive: input.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
  store.seedUser(user);
  return user;
}

describe('Phase 2 authentication, authorization, and session security', () => {
  it('enforces password policy and Argon2id hashing (NFR-013)', async () => {
    assert.ok(assertPasswordPolicy('short123'));
    assert.ok(assertPasswordPolicy('a'.repeat(129)));
    assert.equal(assertPasswordPolicy('valid-password-123'), null);

    const password = 'strong-test-password-42';
    const hashed = await hashPassword(password);
    assert.notEqual(hashed, password);
    assert.match(hashed, /^\$argon2id\$/);
    assert.equal(await verifyPassword(hashed, password), true);
    assert.equal(await verifyPassword(hashed, 'wrong-password-42'), false);
  });

  it('keeps /health public, sends security headers, and exposes no public registration (FR-035, NFR-028)', async () => {
    const ctx = await startTestServer();
    try {
      const health = await fetch(`${ctx.baseUrl}/api/v1/health`);
      assert.equal(health.status, 200);
      assert.deepEqual(await health.json(), { status: 'ok' });
      assert.ok(health.headers.get('content-security-policy'));
      assert.equal(health.headers.get('x-powered-by'), null);

      const register = await fetch(`${ctx.baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          name: 'Intruder',
          email: 'intruder@example.com',
          password: 'long-enough-password',
        }),
      });
      assert.equal(register.status, 404);
    } finally {
      await ctx.close();
    }
  });

  it('sets HttpOnly, Secure, SameSite=Lax cookie and returns CSRF token in JSON only (FR-034, NFR-014)', async () => {
    const ctx = await startTestServer();
    try {
      await seedAdmin(ctx.store, {
        email: 'super@csec.test',
        password: 'correct-horse-battery',
        role: 'super_admin',
      });

      const login = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: 'super@csec.test',
          password: 'correct-horse-battery',
        }),
      });
      assert.equal(login.status, 200);

      const setCookie = login.headers.get('set-cookie') ?? '';
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /Secure/i);
      assert.match(setCookie, /SameSite=Lax/i);
      assert.doesNotMatch(setCookie, /csrf/i);

      const body = (await login.json()) as {
        user: Record<string, unknown>;
        csrfToken: string;
      };
      assert.equal(typeof body.csrfToken, 'string');
      assert.ok(body.csrfToken.length >= 20);
      assert.equal('passwordHash' in body.user, false);

      // Token stored in DB must be hashed, never the raw cookie token
      const rawCookieValue = cookiePairFromResponse(login).split('=')[1];
      const storedSession = Array.from(ctx.store.sessions.values())[0];
      assert.ok(storedSession);
      assert.notEqual(storedSession.tokenHash, rawCookieValue);
    } finally {
      await ctx.close();
    }
  });

  it('returns one generic failure for wrong password, unknown email, and deactivated account (FR-034)', async () => {
    const ctx = await startTestServer();
    try {
      await seedAdmin(ctx.store, {
        email: 'active@csec.test',
        password: 'valid-password-1234',
        role: 'content_admin',
        isActive: true,
      });
      await seedAdmin(ctx.store, {
        email: 'inactive@csec.test',
        password: 'valid-password-1234',
        role: 'content_admin',
        isActive: false,
      });

      const attempts = [
        { email: 'active@csec.test', password: 'wrong-password-1234' },
        { email: 'missing@csec.test', password: 'valid-password-1234' },
        { email: 'inactive@csec.test', password: 'valid-password-1234' },
      ];

      const messages: string[] = [];
      for (const payload of attempts) {
        const response = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
          body: JSON.stringify(payload),
        });
        assert.equal(response.status, 401);
        const body = (await response.json()) as { message: string };
        messages.push(body.message);
      }

      assert.equal(new Set(messages).size, 1);
      assert.equal(messages[0], 'Invalid email or password.');
    } finally {
      await ctx.close();
    }
  });

  it('returns 401 without session, 403 for Content Admin on /admin/users, and enforces CSRF + Origin (FR-038, NFR-014)', async () => {
    const ctx = await startTestServer();
    try {
      const superAdmin = await seedAdmin(ctx.store, {
        email: 'super@csec.test',
        password: 'super-password-1234',
        role: 'super_admin',
      });
      await seedAdmin(ctx.store, {
        email: 'content@csec.test',
        password: 'content-password-1234',
        role: 'content_admin',
      });

      // Unauthenticated -> 401
      const noAuthList = await fetch(`${ctx.baseUrl}/api/v1/admin/users`);
      assert.equal(noAuthList.status, 401);
      const noAuthMe = await fetch(`${ctx.baseUrl}/api/v1/auth/me`);
      assert.equal(noAuthMe.status, 401);

      // Disallowed Origin on login -> 403
      const badOriginLogin = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
        body: JSON.stringify({
          email: 'super@csec.test',
          password: 'super-password-1234',
        }),
      });
      assert.equal(badOriginLogin.status, 403);

      // Content Admin -> 403 on Super Admin endpoint
      const contentLogin = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: 'content@csec.test',
          password: 'content-password-1234',
        }),
      });
      const contentCookie = cookiePairFromResponse(contentLogin);
      const contentBody = (await contentLogin.json()) as { csrfToken: string };

      const contentList = await fetch(`${ctx.baseUrl}/api/v1/admin/users`, {
        headers: { Cookie: contentCookie },
      });
      assert.equal(contentList.status, 403);

      // Missing CSRF token on logout -> 403
      const logoutNoCsrf = await fetch(`${ctx.baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Cookie: contentCookie, Origin: TEST_ORIGIN },
      });
      assert.equal(logoutNoCsrf.status, 403);

      // Disallowed Origin on state-changing request -> 403
      const logoutBadOrigin = await fetch(`${ctx.baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: contentCookie,
          Origin: 'https://evil.example',
          'X-CSRF-Token': contentBody.csrfToken,
        },
      });
      assert.equal(logoutBadOrigin.status, 403);

      // Valid logout revokes cookie
      const logoutOk = await fetch(`${ctx.baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Cookie: contentCookie,
          Origin: TEST_ORIGIN,
          'X-CSRF-Token': contentBody.csrfToken,
        },
      });
      assert.equal(logoutOk.status, 200);
      const meAfterLogout = await fetch(`${ctx.baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: contentCookie },
      });
      assert.equal(meAfterLogout.status, 401);

      // Super Admin can list users without password hashes
      const superLogin = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: superAdmin.email,
          password: 'super-password-1234',
        }),
      });
      const superCookie = cookiePairFromResponse(superLogin);
      const superList = await fetch(`${ctx.baseUrl}/api/v1/admin/users`, {
        headers: { Cookie: superCookie },
      });
      assert.equal(superList.status, 200);
      const listBody = (await superList.json()) as { users: Array<Record<string, unknown>> };
      assert.equal(listBody.users.length, 2);
      assert.ok(listBody.users.every((user) => !('passwordHash' in user)));
    } finally {
      await ctx.close();
    }
  });

  it('expires sessions after idle timeout (30 min) and absolute timeout (8 hr) (FR-051)', async () => {
    let now = new Date('2026-12-30T10:00:00.000Z');
    const ctx = await startTestServer({ clock: () => now });
    try {
      await seedAdmin(ctx.store, {
        email: 'admin@csec.test',
        password: 'valid-password-1234',
        role: 'content_admin',
      });

      // Idle expiry
      const login1 = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({ email: 'admin@csec.test', password: 'valid-password-1234' }),
      });
      const cookie1 = cookiePairFromResponse(login1);
      now = new Date(now.getTime() + 31 * 60 * 1000);
      const expiredIdle = await fetch(`${ctx.baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: cookie1 },
      });
      assert.equal(expiredIdle.status, 401);

      // Absolute expiry even with frequent activity
      const login2 = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({ email: 'admin@csec.test', password: 'valid-password-1234' }),
      });
      const cookie2 = cookiePairFromResponse(login2);
      for (let i = 0; i < 31; i++) {
        now = new Date(now.getTime() + 15 * 60 * 1000);
        await fetch(`${ctx.baseUrl}/api/v1/auth/me`, { headers: { Cookie: cookie2 } });
      }
      now = new Date(now.getTime() + 20 * 60 * 1000);
      const expiredAbsolute = await fetch(`${ctx.baseUrl}/api/v1/auth/me`, {
        headers: { Cookie: cookie2 },
      });
      assert.equal(expiredAbsolute.status, 401);
    } finally {
      await ctx.close();
    }
  });

  it('revokes sessions on role change and deactivation, and protects the last active Super Admin even concurrently (FR-037, FR-051)', async () => {
    const ctx = await startTestServer();
    try {
      const super1 = await seedAdmin(ctx.store, {
        email: 'super1@csec.test',
        password: 'super1-password-1234',
        role: 'super_admin',
      });
      const super2 = await seedAdmin(ctx.store, {
        email: 'super2@csec.test',
        password: 'super2-password-1234',
        role: 'super_admin',
      });
      const member = await seedAdmin(ctx.store, {
        email: 'member@csec.test',
        password: 'member-password-1234',
        role: 'content_admin',
      });

      const loginUser = async (email: string, password: string) => {
        const res = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
          body: JSON.stringify({ email, password }),
        });
        assert.equal(res.status, 200);
        const body = (await res.json()) as { csrfToken: string };
        return { cookie: cookiePairFromResponse(res), csrf: body.csrfToken };
      };

      const s1 = await loginUser(super1.email, 'super1-password-1234');
      const s2 = await loginUser(super2.email, 'super2-password-1234');
      const m = await loginUser(member.email, 'member-password-1234');

      // Role change revokes member's active session
      const promote = await fetch(`${ctx.baseUrl}/api/v1/admin/users/${member.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: s1.cookie,
          Origin: TEST_ORIGIN,
          'X-CSRF-Token': s1.csrf,
        },
        body: JSON.stringify({ role: 'super_admin' }),
      });
      assert.equal(promote.status, 200);
      assert.equal(
        (await fetch(`${ctx.baseUrl}/api/v1/auth/me`, { headers: { Cookie: m.cookie } })).status,
        401,
      );

      // Deactivation revokes member's new session
      const m2 = await loginUser(member.email, 'member-password-1234');
      const deactivateMember = await fetch(`${ctx.baseUrl}/api/v1/admin/users/${member.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: s1.cookie,
          Origin: TEST_ORIGIN,
          'X-CSRF-Token': s1.csrf,
        },
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(deactivateMember.status, 200);
      assert.equal(
        (await fetch(`${ctx.baseUrl}/api/v1/auth/me`, { headers: { Cookie: m2.cookie } })).status,
        401,
      );

      // Simultaneous attempts to remove the remaining two active Super Admins:
      // exactly one must succeed (200) and one must fail (409 LAST_SUPER_ADMIN).
      const [r1, r2] = await Promise.all([
        fetch(`${ctx.baseUrl}/api/v1/admin/users/${super2.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Cookie: s1.cookie,
            Origin: TEST_ORIGIN,
            'X-CSRF-Token': s1.csrf,
          },
          body: JSON.stringify({ role: 'content_admin' }),
        }),
        fetch(`${ctx.baseUrl}/api/v1/admin/users/${super1.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Cookie: s2.cookie,
            Origin: TEST_ORIGIN,
            'X-CSRF-Token': s2.csrf,
          },
          body: JSON.stringify({ isActive: false }),
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [200, 409]);

      const activeSuperCount = Array.from(ctx.store.users.values()).filter(
        (user) => user.role === 'super_admin' && user.isActive,
      ).length;
      assert.equal(activeSuperCount, 1);
    } finally {
      await ctx.close();
    }
  });

  it('delays further sign-ins after 5 failures within 15 minutes (NFR-015)', async () => {
    let now = new Date('2026-12-30T10:00:00.000Z');
    const ctx = await startTestServer({ clock: () => now });
    try {
      await seedAdmin(ctx.store, {
        email: 'target@csec.test',
        password: 'valid-password-1234',
        role: 'content_admin',
      });

      for (let i = 0; i < 5; i++) {
        const failed = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
          body: JSON.stringify({
            email: 'target@csec.test',
            password: 'wrong-password-1234',
          }),
        });
        assert.equal(failed.status, 401);
      }

      // 6th attempt is delayed even with the right password
      const blocked = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: 'target@csec.test',
          password: 'valid-password-1234',
        }),
      });
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get('retry-after')) > 0);

      // After lock window expires, valid sign-in succeeds
      now = new Date(now.getTime() + 16 * 60 * 1000);
      const recovered = await fetch(`${ctx.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: TEST_ORIGIN },
        body: JSON.stringify({
          email: 'target@csec.test',
          password: 'valid-password-1234',
        }),
      });
      assert.equal(recovered.status, 200);
    } finally {
      await ctx.close();
    }
  });
});
