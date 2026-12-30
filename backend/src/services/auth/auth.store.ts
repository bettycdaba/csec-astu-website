import type { AdminRole, PrismaClient } from '@prisma/client';

export type AdminUserRecord = {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  role: AdminRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicAdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

export type SessionWithUser = {
  session: SessionRecord;
  user: AdminUserRecord;
};

export type AuditLogInput = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
};

export type UpdateUserTxResult =
  | { kind: 'not_found' }
  | { kind: 'last_super_admin' }
  | { kind: 'updated'; user: PublicAdminUser; sessionsRevoked: boolean };

export interface AuthStore {
  findUserByEmail(email: string): Promise<AdminUserRecord | null>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<SessionRecord>;
  findSessionWithUserByTokenHash(tokenHash: string): Promise<SessionWithUser | null>;
  touchSession(sessionId: string, now: Date): Promise<void>;
  revokeSession(sessionId: string, now: Date): Promise<void>;
  revokeAllUserSessions(userId: string, now: Date): Promise<void>;
  listUsers(): Promise<PublicAdminUser[]>;
  updateUserWithSuperAdminGuard(input: {
    actorId: string;
    targetId: string;
    role?: AdminRole;
    isActive?: boolean;
    now: Date;
  }): Promise<UpdateUserTxResult>;
  writeAuditLog(entry: AuditLogInput): Promise<void>;
}

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function toPublicAdminUser(user: AdminUserRecord): PublicAdminUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function createPrismaAuthStore(prisma: PrismaClient): AuthStore {
  return {
    async findUserByEmail(email) {
      return prisma.adminUser.findUnique({ where: { email } });
    },

    async createSession({ userId, tokenHash, expiresAt, now }) {
      return prisma.session.create({
        data: {
          userId,
          tokenHash,
          createdAt: now,
          lastSeenAt: now,
          expiresAt,
        },
      });
    },

    async findSessionWithUserByTokenHash(tokenHash) {
      const row = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (!row) {
        return null;
      }
      const { user, ...session } = row;
      return { session, user };
    },

    async touchSession(sessionId, now) {
      await prisma.session.update({
        where: { id: sessionId },
        data: { lastSeenAt: now },
      });
    },

    async revokeSession(sessionId, now) {
      await prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    },

    async revokeAllUserSessions(userId, now) {
      await prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    },

    async listUsers() {
      return prisma.adminUser.findMany({
        select: publicUserSelect,
        orderBy: [{ createdAt: 'asc' }, { email: 'asc' }],
      });
    },

    async updateUserWithSuperAdminGuard({ actorId, targetId, role, isActive, now }) {
      return prisma.$transaction(async (tx) => {
        // Lock all active super_admin rows so concurrent requests serialize
        // before deciding whether the last active Super Administrator remains.
        const activeSupers = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "admin_user"
          WHERE "role" = 'super_admin' AND "is_active" = true
          FOR UPDATE
        `;

        const target = await tx.adminUser.findUnique({ where: { id: targetId } });
        if (!target) {
          return { kind: 'not_found' };
        }

        const nextRole = role ?? target.role;
        const nextIsActive = isActive ?? target.isActive;
        const removesSuperAdminAccess =
          target.role === 'super_admin' &&
          target.isActive &&
          (nextRole !== 'super_admin' || !nextIsActive);

        if (removesSuperAdminAccess && activeSupers.length <= 1) {
          return { kind: 'last_super_admin' };
        }

        const roleChanged = nextRole !== target.role;
        const statusChanged = nextIsActive !== target.isActive;
        const shouldRevokeSessions =
          (roleChanged || !nextIsActive) && (roleChanged || statusChanged);

        const updated = await tx.adminUser.update({
          where: { id: targetId },
          data: {
            role: nextRole,
            isActive: nextIsActive,
          },
          select: publicUserSelect,
        });

        if (shouldRevokeSessions) {
          await tx.session.updateMany({
            where: { userId: targetId, revokedAt: null },
            data: { revokedAt: now },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId,
            action: 'admin_user.updated',
            entityType: 'admin_user',
            entityId: targetId,
          },
        });

        return {
          kind: 'updated',
          user: updated,
          sessionsRevoked: shouldRevokeSessions,
        };
      });
    },

    async writeAuditLog(entry) {
      await prisma.auditLog.create({
        data: {
          actorId: entry.actorId,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
        },
      });
    },
  };
}
