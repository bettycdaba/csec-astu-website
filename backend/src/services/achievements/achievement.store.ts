import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateAchievementInput,
  UpdateAchievementInput,
} from '../../validators/achievement.validators.js';

export type AchievementRecord = {
  id: string;
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  isVerified: boolean;
  displayOrder: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type AchievementCreateResult = { kind: 'created'; achievement: AchievementRecord };

export type AchievementUpdateResult =
  | { kind: 'updated'; achievement: AchievementRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'cannot_unverify_published' };

export type AchievementPublishResult =
  | { kind: 'updated'; achievement: AchievementRecord }
  | { kind: 'not_found' }
  | { kind: 'unverified' };

export type AchievementLifecycleResult =
  | { kind: 'updated'; achievement: AchievementRecord }
  | { kind: 'not_found' };

export interface AchievementStore {
  listPublic(): Promise<AchievementRecord[]>;
  listAdmin(): Promise<AchievementRecord[]>;
  getAdminById(id: string): Promise<AchievementRecord | null>;
  create(
    input: CreateAchievementInput,
    actorId: string,
    now: Date,
  ): Promise<AchievementCreateResult>;
  update(
    id: string,
    input: UpdateAchievementInput,
    actorId: string,
    now: Date,
  ): Promise<AchievementUpdateResult>;
  publish(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<AchievementPublishResult>;
  hide(id: string, actorId: string, now: Date, version: number): Promise<AchievementLifecycleResult>;
}

type PrismaAchievementRecord = Prisma.AchievementGetPayload<Record<string, never>>;

function jsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mapRecord(row: PrismaAchievementRecord): AchievementRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    year: row.year,
    evidence: row.evidence,
    isVerified: row.isVerified,
    displayOrder: row.displayOrder,
    status: row.status,
    publishedData: jsonObject(row.publishedData),
    publishedAt: row.publishedAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createPrismaAchievementStore(prisma: PrismaClient): AchievementStore {
  return {
    async listPublic() {
      const rows = await prisma.achievement.findMany({
        where: { status: 'published', isVerified: true },
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapRecord);
    },

    async listAdmin() {
      const rows = await prisma.achievement.findMany({
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapRecord);
    },

    async getAdminById(id) {
      const row = await prisma.achievement.findUnique({ where: { id } });
      return row ? mapRecord(row) : null;
    },

    async create(input, actorId, now) {
      const row = await prisma.$transaction(async (tx) => {
        const achievement = await tx.achievement.create({
          data: {
            title: input.title,
            description: input.description,
            year: input.year,
            evidence: input.evidence,
            isVerified: input.isVerified,
            displayOrder: input.displayOrder,
            status: 'draft',
            createdBy: actorId,
            updatedBy: actorId,
            createdAt: now,
            updatedAt: now,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'achievement.created',
            entityType: 'achievement',
            entityId: achievement.id,
          },
        });
        return achievement;
      });
      return { kind: 'created', achievement: mapRecord(row) };
    },

    async update(id, input, actorId, now) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.achievement.findUnique({ where: { id } });
        if (!current) return { kind: 'not_found' as const };
        if (current.version !== input.version) return { kind: 'stale' as const };
        if (current.status === 'published' && input.isVerified === false) {
          return { kind: 'cannot_unverify_published' as const };
        }
        const achievement = await tx.achievement.update({
          where: { id, version: input.version },
          data: {
            title: input.title,
            description: input.description,
            year: input.year,
            evidence: input.evidence,
            isVerified: input.isVerified,
            displayOrder: input.displayOrder,
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'achievement.updated',
            entityType: 'achievement',
            entityId: id,
          },
        });
        return { kind: 'updated', achievement: mapRecord(achievement) };
      });
    },

    async publish(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.achievement.findUnique({ where: { id } });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        if (!current.isVerified) return { kind: 'unverified' as const };
        const snapshot = {
          title: current.title,
          description: current.description,
          year: current.year,
          evidence: current.evidence,
          isVerified: current.isVerified,
          displayOrder: current.displayOrder,
        };
        const achievement = await tx.achievement.update({
          where: { id, version },
          data: {
            status: 'published',
            publishedData: snapshot,
            publishedAt: now,
            publishedBy: actorId,
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'achievement.published',
            entityType: 'achievement',
            entityId: id,
          },
        });
        return { kind: 'updated', achievement: mapRecord(achievement) };
      });
    },

    async hide(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.achievement.findUnique({ where: { id } });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const achievement = await tx.achievement.update({
          where: { id, version },
          data: {
            status: 'hidden',
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'achievement.hidden',
            entityType: 'achievement',
            entityId: id,
          },
        });
        return { kind: 'updated', achievement: mapRecord(achievement) };
      });
    },
  };
}
