import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import { AppError } from '../../utils/errors.js';
import { publishedEventSchema } from '../../validators/event.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { CreateEventInput, UpdateEventInput } from '../../validators/event.validators.js';

export type EventMediaRecord = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type EventRecord = {
  id: string;
  title: string;
  slug: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  location: string;
  eventStatus: 'scheduled' | 'postponed' | 'cancelled' | 'completed';
  externalUrl: string | null;
  imageId: string | null;
  image: EventMediaRecord | null;
  isFeatured: boolean;
  displayOrder: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  publishedBy: string | null;
  createdBy: string;
  updatedBy: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type EventCreateResult =
  | { kind: 'created'; event: EventRecord }
  | { kind: 'duplicate_slug' };

export type EventUpdateResult =
  | { kind: 'updated'; event: EventRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'duplicate_slug' };

export type EventLifecycleResult =
  | { kind: 'updated'; event: EventRecord }
  | { kind: 'not_found' }
  | { kind: 'cannot_delete' };

export interface EventStore {
  listPublic(): Promise<EventRecord[]>;
  getPublicBySlug(slug: string): Promise<EventRecord | null>;
  listAdmin(): Promise<EventRecord[]>;
  getAdminById(id: string): Promise<EventRecord | null>;
  create(input: CreateEventInput, actorId: string, now: Date): Promise<EventCreateResult>;
  update(
    id: string,
    input: UpdateEventInput,
    actorId: string,
    now: Date,
  ): Promise<EventUpdateResult>;
  publish(id: string, actorId: string, now: Date, version: number): Promise<EventLifecycleResult>;
  hide(id: string, actorId: string, now: Date, version: number): Promise<EventLifecycleResult>;
  delete(id: string, actorId: string, version: number): Promise<EventLifecycleResult>;
}

const eventInclude = {
  image: {
    select: {
      id: true,
      url: true,
      altText: true,
      width: true,
      height: true,
    },
  },
} as const;

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

function mapRecord(row: {
  id: string;
  title: string;
  slug: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  location: string;
  eventStatus: 'scheduled' | 'postponed' | 'cancelled' | 'completed';
  externalUrl: string | null;
  imageId: string | null;
  image: {
    id: string;
    url: string;
    altText: string;
    width: number;
    height: number;
  } | null;
  isFeatured: boolean;
  displayOrder: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: unknown;
  publishedAt: Date | null;
  publishedBy: string | null;
  createdBy: string;
  updatedBy: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): EventRecord {
  return {
    ...row,
    publishedData:
      row.publishedData &&
      typeof row.publishedData === 'object' &&
      !Array.isArray(row.publishedData)
        ? (row.publishedData as Record<string, unknown>)
        : null,
  };
}

async function preservePublishedImages(
  prisma: PrismaClient,
  events: EventRecord[],
): Promise<EventRecord[]> {
  events = events.filter((event) => publishedEventSchema.safeParse(event.publishedData).success);
  const imageIds = Array.from(
    new Set(
      events.flatMap((event) => {
        const imageId = event.publishedData?.imageId;
        return typeof imageId === 'string' ? [imageId] : [];
      }),
    ),
  );
  const images = imageIds.length
    ? await prisma.mediaAsset.findMany({
        where: { id: { in: imageIds } },
        select: eventInclude.image.select,
      })
    : [];
  const imagesById = new Map(images.map((image) => [image.id, image]));

  return events.map((event) => {
    const snapshotImageId = event.publishedData?.imageId;
    const imageId = typeof snapshotImageId === 'string' ? snapshotImageId : null;
    return {
      ...event,
      imageId,
      image: imageId ? imagesById.get(imageId) ?? null : null,
    };
  });
}

// Serialize reservations across the editable unique column and active JSON snapshot.
async function lockEventSlugs(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(4516, 23)`;
}

async function slugTaken(tx: Prisma.TransactionClient, slug: string, owner?: string) {
  return tx.event.findFirst({
    where: {
      ...(owner ? { id: { not: owner } } : {}),
      OR: [{ slug }, { status: 'published', publishedData: { path: ['slug'], equals: slug } }],
    },
    select: { id: true },
  });
}

export function createPrismaEventStore(prisma: PrismaClient): EventStore {
  return {
    async listPublic() {
      const rows = await prisma.event.findMany({
        where: { status: 'published' },
        include: eventInclude,
        orderBy: [{ startsAt: 'asc' }, { displayOrder: 'asc' }],
      });
      return preservePublishedImages(prisma, rows.map(mapRecord));
    },

    async getPublicBySlug(slug) {
      const row = await prisma.event.findFirst({
        where: { status: 'published', publishedData: { path: ['slug'], equals: slug } },
        include: eventInclude,
      });
      if (!row) {
        return null;
      }
      const [event] = await preservePublishedImages(prisma, [mapRecord(row)]);
      return event ?? null;
    },

    async listAdmin() {
      const rows = await prisma.event.findMany({
        include: eventInclude,
        orderBy: [{ startsAt: 'desc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapRecord);
    },

    async getAdminById(id) {
      const row = await prisma.event.findUnique({
        where: { id },
        include: eventInclude,
      });
      return row ? mapRecord(row) : null;
    },

    async create(input, actorId, now) {
      try {
        return await prisma.$transaction(async (tx) => {
          await lockEventSlugs(tx);
          if (await slugTaken(tx, input.slug)) return { kind: 'duplicate_slug' as const };
          const row = await tx.event.create({
            data: {
              title: input.title,
              slug: input.slug,
              description: input.description,
              startsAt: new Date(input.startsAt),
              endsAt: new Date(input.endsAt),
              location: input.location,
              eventStatus: input.eventStatus,
              externalUrl: input.externalUrl ?? null,
              imageId: input.imageId ?? null,
              isFeatured: input.isFeatured,
              displayOrder: input.displayOrder,
              status: 'draft',
              createdBy: actorId,
              updatedBy: actorId,
              createdAt: now,
              updatedAt: now,
            },
            include: eventInclude,
          });
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'event.created',
              entityType: 'event',
              entityId: row.id,
            },
          });
          return { kind: 'created' as const, event: mapRecord(row) };
        });
      } catch (error) {
        if (isDuplicateKey(error)) {
          return { kind: 'duplicate_slug' };
        }
        throw error;
      }
    },

    async update(id, input, actorId, now) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          if (input.slug) await lockEventSlugs(tx);
          const current = await tx.event.findUnique({
            where: { id },
            include: eventInclude,
          });
          if (!current) {
            return { kind: 'not_found' as const };
          }
          if (current.version !== input.version) {
            return { kind: 'stale' as const };
          }

          if (input.slug && await slugTaken(tx, input.slug, id)) {
            return { kind: 'duplicate_slug' as const };
          }
          const row = await tx.event.update({
            where: { id, version: input.version },
            data: {
              title: input.title,
              slug: input.slug,
              description: input.description,
              startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
              endsAt: input.endsAt ? new Date(input.endsAt) : undefined,
              location: input.location,
              eventStatus: input.eventStatus,
              externalUrl: input.externalUrl,
              imageId: input.imageId,
              isFeatured: input.isFeatured,
              displayOrder: input.displayOrder,
              updatedBy: actorId,
              updatedAt: now,
              version: { increment: 1 },
            },
            include: eventInclude,
          }).catch(conditionalWriteFailure);
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'event.updated',
              entityType: 'event',
              entityId: id,
            },
          });
          return { kind: 'updated' as const, event: mapRecord(row) };
        });
        return result;
      } catch (error) {
        if (isDuplicateKey(error)) {
          return { kind: 'duplicate_slug' };
        }
        throw error;
      }
    },

    async publish(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        await lockEventSlugs(tx);
        const current = await tx.event.findUnique({
          where: { id },
          include: eventInclude,
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);

        if (await slugTaken(tx, current.slug, id)) {
          throw new AppError(409, 'EVENT_SLUG_EXISTS', 'This URL is reserved.', {
            fieldErrors: { slug: ['Choose a unique event slug.'] },
          });
        }
        const snapshot = {
          title: current.title,
          slug: current.slug,
          description: current.description,
          startsAt: current.startsAt.toISOString(),
          endsAt: current.endsAt.toISOString(),
          location: current.location,
          eventStatus: current.eventStatus,
          externalUrl: current.externalUrl,
          imageId: current.imageId,
          isFeatured: current.isFeatured,
          displayOrder: current.displayOrder,
        };

        const row = await tx.event.update({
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
          include: eventInclude,
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'event.published',
            entityType: 'event',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, event: mapRecord(row) };
      });
    },

    async hide(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        await lockEventSlugs(tx);
        const current = await tx.event.findUnique({
          where: { id },
          include: eventInclude,
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        const row = await tx.event.update({
          where: { id, version },
          data: {
            status: 'hidden',
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
          include: eventInclude,
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'event.hidden',
            entityType: 'event',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, event: mapRecord(row) };
      });
    },

    async delete(id, actorId, version) {
      return prisma.$transaction(async (tx) => {
        await lockEventSlugs(tx);
        const current = await tx.event.findUnique({
          where: { id },
          include: eventInclude,
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        if (current.status === 'published') {
          return { kind: 'cannot_delete' as const };
        }
        await tx.event.delete({ where: { id, version, status: { in: ['draft', 'hidden'] } } }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'event.deleted',
            entityType: 'event',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, event: mapRecord(current) };
      });
    },
  };
}
