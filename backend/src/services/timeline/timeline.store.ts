import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateTimelineInput,
  UpdateTimelineInput,
} from '../../validators/timeline.validators.js';
import type { TimelineMediaView } from '../../types/timeline.js';

export type TimelineRecord = {
  id: string;
  year: number;
  exactDate: Date | null;
  title: string;
  description: string;
  imageId: string | null;
  image: TimelineMediaView | null;
  displayOrder: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type TimelineCreateResult =
  | { kind: 'created'; entry: TimelineRecord }
  | { kind: 'invalid_image' };

export type TimelineUpdateResult =
  | { kind: 'updated'; entry: TimelineRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'invalid_image' };

export type TimelineLifecycleResult =
  | { kind: 'updated'; entry: TimelineRecord }
  | { kind: 'not_found' };

export interface TimelineStore {
  listPublic(): Promise<TimelineRecord[]>;
  listAdmin(): Promise<TimelineRecord[]>;
  getAdminById(id: string): Promise<TimelineRecord | null>;
  create(input: CreateTimelineInput, actorId: string, now: Date): Promise<TimelineCreateResult>;
  update(
    id: string,
    input: UpdateTimelineInput,
    actorId: string,
    now: Date,
  ): Promise<TimelineUpdateResult>;
  publish(id: string, actorId: string, now: Date, version: number): Promise<TimelineLifecycleResult>;
  hide(id: string, actorId: string, now: Date, version: number): Promise<TimelineLifecycleResult>;
}

const mediaSelect = {
  id: true,
  url: true,
  altText: true,
  width: true,
  height: true,
} as const;

const timelineInclude = {
  image: { select: mediaSelect },
} as const;

type PrismaTimelineRecord = Prisma.TimelineEntryGetPayload<{
  include: typeof timelineInclude;
}>;

class InvalidTimelineImageError extends Error {}

function jsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function dateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function parseDateOnly(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(`${value}T00:00:00.000Z`);
}

function mapRecord(row: PrismaTimelineRecord): TimelineRecord {
  return {
    id: row.id,
    year: row.year,
    exactDate: row.exactDate,
    title: row.title,
    description: row.description,
    imageId: row.imageId,
    image: row.image,
    displayOrder: row.displayOrder,
    status: row.status,
    publishedData: jsonObject(row.publishedData),
    publishedAt: row.publishedAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function validateImage(
  tx: Prisma.TransactionClient,
  imageId: string | null | undefined,
): Promise<void> {
  if (imageId && !(await tx.mediaAsset.findUnique({ where: { id: imageId } }))) {
    throw new InvalidTimelineImageError();
  }
}

async function preservePublishedImages(
  prisma: PrismaClient,
  entries: TimelineRecord[],
): Promise<TimelineRecord[]> {
  const imageIds = Array.from(
    new Set(
      entries.flatMap((entry) => {
        const imageId = entry.publishedData?.imageId;
        return typeof imageId === 'string' ? [imageId] : [];
      }),
    ),
  );
  const images = imageIds.length
    ? await prisma.mediaAsset.findMany({
        where: { id: { in: imageIds } },
        select: mediaSelect,
      })
    : [];
  const imagesById = new Map(images.map((image) => [image.id, image]));
  return entries.map((entry) => {
    const imageId = entry.publishedData?.imageId;
    const snapshotImageId = typeof imageId === 'string' ? imageId : null;
    return {
      ...entry,
      imageId: snapshotImageId,
      image: snapshotImageId ? imagesById.get(snapshotImageId) ?? null : null,
    };
  });
}

export function createPrismaTimelineStore(prisma: PrismaClient): TimelineStore {
  return {
    async listPublic() {
      const rows = await prisma.timelineEntry.findMany({
        where: { status: 'published' },
        include: timelineInclude,
        orderBy: [{ displayOrder: 'asc' }, { year: 'asc' }],
      });
      return preservePublishedImages(prisma, rows.map(mapRecord));
    },

    async listAdmin() {
      const rows = await prisma.timelineEntry.findMany({
        include: timelineInclude,
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapRecord);
    },

    async getAdminById(id) {
      const row = await prisma.timelineEntry.findUnique({
        where: { id },
        include: timelineInclude,
      });
      return row ? mapRecord(row) : null;
    },

    async create(input, actorId, now) {
      try {
        const entry = await prisma.$transaction(async (tx) => {
          await validateImage(tx, input.imageId);
          const row = await tx.timelineEntry.create({
            data: {
              year: input.year,
              exactDate: parseDateOnly(input.exactDate),
              title: input.title,
              description: input.description,
              imageId: input.imageId,
              displayOrder: input.displayOrder,
              status: 'draft',
              createdBy: actorId,
              updatedBy: actorId,
              createdAt: now,
              updatedAt: now,
            },
            include: timelineInclude,
          });
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'timeline_entry.created',
              entityType: 'timeline_entry',
              entityId: row.id,
            },
          });
          return mapRecord(row);
        });
        return { kind: 'created', entry };
      } catch (error) {
        if (error instanceof InvalidTimelineImageError) {
          return { kind: 'invalid_image' };
        }
        throw error;
      }
    },

    async update(id, input, actorId, now) {
      try {
        return await prisma.$transaction(async (tx) => {
          const current = await tx.timelineEntry.findUnique({
            where: { id },
            include: timelineInclude,
          });
          if (!current) return { kind: 'not_found' as const };
          if (current.version !== input.version) return { kind: 'stale' as const };
          await validateImage(tx, input.imageId);
          const row = await tx.timelineEntry.update({
            where: { id, version: input.version },
            data: {
              year: input.year,
              exactDate: parseDateOnly(input.exactDate),
              title: input.title,
              description: input.description,
              imageId: input.imageId,
              displayOrder: input.displayOrder,
              updatedBy: actorId,
              updatedAt: now,
              version: { increment: 1 },
            },
            include: timelineInclude,
          }).catch(conditionalWriteFailure);
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'timeline_entry.updated',
              entityType: 'timeline_entry',
              entityId: id,
            },
          });
          return { kind: 'updated', entry: mapRecord(row) };
        });
      } catch (error) {
        if (error instanceof InvalidTimelineImageError) {
          return { kind: 'invalid_image' };
        }
        throw error;
      }
    },

    async publish(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.timelineEntry.findUnique({
          where: { id },
          include: timelineInclude,
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const snapshot = {
          year: current.year,
          exactDate: dateOnly(current.exactDate),
          title: current.title,
          description: current.description,
          imageId: current.imageId,
          displayOrder: current.displayOrder,
        };
        const row = await tx.timelineEntry.update({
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
          include: timelineInclude,
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'timeline_entry.published',
            entityType: 'timeline_entry',
            entityId: id,
          },
        });
        return { kind: 'updated', entry: mapRecord(row) };
      });
    },

    async hide(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.timelineEntry.findUnique({ where: { id } });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const row = await tx.timelineEntry.update({
          where: { id, version },
          data: {
            status: 'hidden',
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
          include: timelineInclude,
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'timeline_entry.hidden',
            entityType: 'timeline_entry',
            entityId: id,
          },
        });
        return { kind: 'updated', entry: mapRecord(row) };
      });
    },
  };
}
