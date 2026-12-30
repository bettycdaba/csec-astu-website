import type { AppConfig } from '../../config/env.js';
import {
  deriveCsrfToken,
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import {
  toPublicAdminUser,
  type AuthStore,
  type PublicAdminUser,
  type SessionRecord,
} from './auth.store.js';

export type AuthSessionContext = {
  session: SessionRecord;
  user: PublicAdminUser;
  csrfToken: string;
};

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

// Dummy hash used to keep login timing consistent when email does not exist.
let dummyHashPromise: Promise<string> | null = null;
function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('csec-astu-timing-dummy-value');
  }
  return dummyHashPromise;
}

export class AuthService {
  constructor(
    private readonly store: AuthStore,
    private readonly config: AppConfig,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async login(
    email: string,
    password: string,
  ): Promise<{ rawToken: string; user: PublicAdminUser; csrfToken: string; expiresAt: Date }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.store.findUserByEmail(normalizedEmail);

    const passwordHash = user?.passwordHash ?? (await getDummyPasswordHash());
    const passwordValid = await verifyPassword(passwordHash, password);

    if (!user || !user.isActive || !user.passwordHash || !passwordValid) {
      await this.store.writeAuditLog({
        actorId: user?.id ?? null,
        action: 'auth.login_failed',
        entityType: 'admin_user',
        entityId: user?.id ?? null,
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', GENERIC_LOGIN_ERROR);
    }

    const now = this.clock();
    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(now.getTime() + this.config.sessionAbsoluteMs);

    await this.store.createSession({
      userId: user.id,
      tokenHash,
      expiresAt,
      now,
    });

    await this.store.writeAuditLog({
      actorId: user.id,
      action: 'auth.login_succeeded',
      entityType: 'admin_user',
      entityId: user.id,
    });

    return {
      rawToken,
      user: toPublicAdminUser(user),
      csrfToken: deriveCsrfToken(tokenHash),
      expiresAt,
    };
  }

  async resolveSession(rawToken: string | undefined): Promise<AuthSessionContext | null> {
    if (!rawToken || rawToken.length < 16) {
      return null;
    }

    const tokenHash = hashToken(rawToken);
    const found = await this.store.findSessionWithUserByTokenHash(tokenHash);
    if (!found) {
      return null;
    }

    const { session, user } = found;
    const now = this.clock();

    if (session.revokedAt !== null) {
      return null;
    }
    if (!user.isActive) {
      await this.store.revokeSession(session.id, now);
      return null;
    }
    if (now.getTime() >= session.expiresAt.getTime()) {
      await this.store.revokeSession(session.id, now);
      return null;
    }
    if (now.getTime() - session.lastSeenAt.getTime() >= this.config.sessionIdleMs) {
      await this.store.revokeSession(session.id, now);
      return null;
    }

    await this.store.touchSession(session.id, now);

    return {
      session: { ...session, lastSeenAt: now },
      user: toPublicAdminUser(user),
      csrfToken: deriveCsrfToken(session.tokenHash),
    };
  }

  async logout(context: AuthSessionContext): Promise<void> {
    const now = this.clock();
    await this.store.revokeSession(context.session.id, now);
    await this.store.writeAuditLog({
      actorId: context.user.id,
      action: 'auth.logout',
      entityType: 'admin_user',
      entityId: context.user.id,
    });
  }
}
