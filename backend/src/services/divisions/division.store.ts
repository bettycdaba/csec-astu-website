import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateDivisionInput,
  UpdateDivisionInput,
} from '../../validators/division.validators.js';
import type {
  DivisionMediaView,
  DivisionProjectView,
} from '../../types/divisions.js';

export type DivisionRecord = {
  id: string;
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  activities: string | null;
  displayOrder: number;
  mediaIds: string[];
  media: DivisionMediaView[];
  projects: DivisionProjectView[];
  projectCount: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type DivisionCreateResult =
  | { kind: 'created'; division: DivisionRecord }
  | { kind: 'duplicate_identity' }
  | { kind: 'invalid_media' };

export type DivisionUpdateResult =
  | { kind: 'updated'; division: DivisionRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'duplicate_identity' }
  | { kind: 'invalid_media' };

export type DivisionLifecycleResult =
  | { kind: 'updated'; division: DivisionRecord }
  | { kind: 'not_found' }
  | { kind: 'cannot_delete' };

export type DivisionPublishResult =
  DivisionLifecycleResult | { kind: 'duplicate_identity' };

export type DivisionDeleteResult =
  { kind: 'deleted' } | { kind: 'published' } | { kind: 'not_found' } | { kind: 'cannot_delete' };

export interface DivisionStore {
  listPublic(): Promise<DivisionRecord[]>;
  getPublicBySlug(slug: string): Promise<DivisionRecord | null>;
  listAdmin(): Promise<DivisionRecord[]>;
  getAdminById(id: string): Promise<DivisionRecord | null>;
  create(
    input: CreateDivisionInput,
    actorId: string,
    now: Date,
  ): Promise<DivisionCreateResult>;
  update(
    id: string,
    input: UpdateDivisionInput,
    actorId: string,
    now: Date,
  ): Promise<DivisionUpdateResult>;
  publish(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<DivisionPublishResult>;
  hide(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<DivisionLifecycleResult>;
  delete(id: string, actorId: string, version: number): Promise<DivisionDeleteResult>;
}

const divisionInclude = {
  divisionMedia: {
    include: {
      media: {
        select: {
          id: true,
          url: true,
          altText: true,
          width: true,
          height: true,
        },
      },
    },
    orderBy: { displayOrder: 'asc' },
  },
  projects: {
    where: { status: 'published' },
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      publishedData: true,
    },
  },
  _count: { select: { projects: true } },
} as const;

type PrismaDivisionRecord = Prisma.DivisionGetPayload<{
  include: typeof divisionInclude;
}>;

function jsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mapProject(
  project: PrismaDivisionRecord['projects'][number],
): DivisionProjectView {
  const snapshot = jsonObject(project.publishedData);
  return {
    id: project.id,
    title: typeof snapshot?.title === 'string' ? snapshot.title : project.title,
    slug: typeof snapshot?.slug === 'string' ? snapshot.slug : project.slug,
    summary:
      typeof snapshot?.summary === 'string'
        ? snapshot.summary
        : project.summary,
  };
}

function mapRecord(row: PrismaDivisionRecord): DivisionRecord {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    capabilities: row.capabilities,
    technologies: row.technologies,
    activities: row.activities,
    displayOrder: row.displayOrder,
    mediaIds: row.divisionMedia.map((item) => item.mediaId),
    media: row.divisionMedia.map((item) => item.media),
    projects: row.projects.map(mapProject),
    projectCount: row._count.projects,
    status: row.status,
    publishedData: jsonObject(row.publishedData),
    publishedAt: row.publishedAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function preservePublishedMedia(
  prisma: PrismaClient,
  divisions: DivisionRecord[],
): Promise<DivisionRecord[]> {
  const idsByDivision = new Map(
    divisions.map((division) => {
      const ids = division.publishedData?.mediaIds;
      return [
        division.id,
        Array.isArray(ids) && ids.every((id) => typeof id === 'string')
          ? (ids as string[])
          : division.mediaIds,
      ] as const;
    }),
  );
  const mediaIds = Array.from(
    new Set(Array.from(idsByDivision.values()).flat()),
  );
  const media = mediaIds.length
    ? await prisma.mediaAsset.findMany({
        where: { id: { in: mediaIds } },
        select: {
          id: true,
          url: true,
          altText: true,
          width: true,
          height: true,
        },
      })
    : [];
  const mediaById = new Map(media.map((item) => [item.id, item]));

  return divisions.map((division) => {
    const publishedIds = idsByDivision.get(division.id) ?? [];
    return {
      ...division,
      mediaIds: publishedIds,
      media: publishedIds.flatMap((id) => {
        const item = mediaById.get(id);
        return item ? [item] : [];
      }),
    };
  });
}

function isDuplicateIdentity(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

class InvalidDivisionMediaError extends Error {}

async function replaceMedia(
  tx: Prisma.TransactionClient,
  divisionId: string,
  mediaIds: string[],
): Promise<void> {
  const existingCount = mediaIds.length
    ? await tx.mediaAsset.count({ where: { id: { in: mediaIds } } })
    : 0;
  if (existingCount !== mediaIds.length) {
    throw new InvalidDivisionMediaError();
  }
  await tx.divisionMedia.deleteMany({ where: { divisionId } });
  if (mediaIds.length > 0) {
    await tx.divisionMedia.createMany({
      data: mediaIds.map((mediaId, displayOrder) => ({
        divisionId,
        mediaId,
        displayOrder,
      })),
    });
  }
}

async function hasPublishedSlugConflict(
  tx: Prisma.TransactionClient,
  slug: string,
  excludedId?: string,
): Promise<boolean> {
  const published = await tx.division.findMany({
    where: { status: 'published' },
    select: { id: true, slug: true, publishedData: true },
  });
  return published.some((division) => {
    if (division.id === excludedId) {
      return false;
    }
    const snapshot = jsonObject(division.publishedData);
    return division.slug === slug || snapshot?.slug === slug;
  });
}

async function attachPublishedProjects(
  prisma: PrismaClient,
  divisions: DivisionRecord[],
): Promise<DivisionRecord[]> {
  const rows = await prisma.project.findMany({
    where: { status: 'published' },
    select: {
      id: true,
      divisionId: true,
      title: true,
      slug: true,
      summary: true,
      publishedData: true,
    },
  });
  const projectsByDivision = new Map<string, DivisionProjectView[]>();
  for (const row of rows) {
    const snapshot = jsonObject(row.publishedData);
    const divisionId =
      typeof snapshot?.divisionId === 'string'
        ? snapshot.divisionId
        : snapshot?.divisionId === null
          ? null
          : row.divisionId;
    if (!divisionId) {
      continue;
    }
    const projects = projectsByDivision.get(divisionId) ?? [];
    projects.push({
      id: row.id,
      title: typeof snapshot?.title === 'string' ? snapshot.title : row.title,
      slug: typeof snapshot?.slug === 'string' ? snapshot.slug : row.slug,
      summary:
        typeof snapshot?.summary === 'string' ? snapshot.summary : row.summary,
    });
    projectsByDivision.set(divisionId, projects);
  }
  return divisions.map((division) => ({
    ...division,
    projects: projectsByDivision.get(division.id) ?? [],
  }));
}

export function createPrismaDivisionStore(prisma: PrismaClient): DivisionStore {
  return {
    async listPublic() {
      const rows = await prisma.division.findMany({
        where: { status: 'published' },
        include: divisionInclude,
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      });
      const divisionsWithMedia = await preservePublishedMedia(
        prisma,
        rows.map(mapRecord),
      );
      return attachPublishedProjects(prisma, divisionsWithMedia);
    },

    async getPublicBySlug(slug) {
      const divisions = await this.listPublic();
      return (
        divisions.find((division) => {
          const publishedSlug = division.publishedData?.slug;
          return (
            (typeof publishedSlug === 'string'
              ? publishedSlug
              : division.slug) === slug
          );
        }) ?? null
      );
    },

    async listAdmin() {
      const rows = await prisma.division.findMany({
        include: divisionInclude,
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      });
      return rows.map(mapRecord);
    },

    async getAdminById(id) {
      const row = await prisma.division.findUnique({
        where: { id },
        include: divisionInclude,
      });
      return row ? mapRecord(row) : null;
    },

    async create(input, actorId, now) {
      try {
        const division = await prisma.$transaction(async (tx) => {
          if (await hasPublishedSlugConflict(tx, input.slug)) {
            return { kind: 'duplicate_identity' as const };
          }
          const row = await tx.division.create({
            data: {
              name: input.name,
              slug: input.slug,
              description: input.description,
              capabilities: input.capabilities,
              technologies: input.technologies,
              activities: input.activities ?? null,
              displayOrder: input.displayOrder,
              status: 'draft',
              createdBy: actorId,
              updatedBy: actorId,
              createdAt: now,
              updatedAt: now,
            },
          });
          if (input.mediaIds.length > 0) {
            await replaceMedia(tx, row.id, input.mediaIds);
          }
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'division.created',
              entityType: 'division',
              entityId: row.id,
            },
          });
          const complete = await tx.division.findUniqueOrThrow({
            where: { id: row.id },
            include: divisionInclude,
          });
          return { kind: 'created' as const, division: mapRecord(complete) };
        });
        return division;
      } catch (error) {
        if (error instanceof InvalidDivisionMediaError) {
          return { kind: 'invalid_media' };
        }
        if (isDuplicateIdentity(error)) {
          return { kind: 'duplicate_identity' };
        }
        throw error;
      }
    },

    async update(id, input, actorId, now) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          const current = await tx.division.findUnique({
            where: { id },
            include: divisionInclude,
          });
          if (!current) {
            return { kind: 'not_found' as const };
          }
          if (current.version !== input.version) {
            return { kind: 'stale' as const };
          }
          if (
            input.slug !== undefined &&
            (await hasPublishedSlugConflict(tx, input.slug, id))
          ) {
            return { kind: 'duplicate_identity' as const };
          }

          await tx.division.update({
            where: { id, version: input.version },
            data: {
              name: input.name,
              slug: input.slug,
              description: input.description,
              capabilities: input.capabilities,
              technologies: input.technologies,
              activities: input.activities,
              displayOrder: input.displayOrder,
              updatedBy: actorId,
              updatedAt: now,
              version: { increment: 1 },
            },
          }).catch(conditionalWriteFailure);
          if (input.mediaIds !== undefined) {
            await replaceMedia(tx, id, input.mediaIds);
          }
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'division.updated',
              entityType: 'division',
              entityId: id,
            },
          });
          const row = await tx.division.findUniqueOrThrow({
            where: { id },
            include: divisionInclude,
          });
          return { kind: 'updated' as const, division: mapRecord(row) };
        });
        return result;
      } catch (error) {
        if (error instanceof InvalidDivisionMediaError) {
          return { kind: 'invalid_media' };
        }
        if (isDuplicateIdentity(error)) {
          return { kind: 'duplicate_identity' };
        }
        throw error;
      }
    },

    async publish(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.division.findUnique({
          where: { id },
          include: divisionInclude,
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        if (await hasPublishedSlugConflict(tx, current.slug, id)) {
          return { kind: 'duplicate_identity' as const };
        }
        const snapshot = {
          name: current.name,
          slug: current.slug,
          description: current.description,
          capabilities: current.capabilities,
          technologies: current.technologies,
          activities: current.activities,
          displayOrder: current.displayOrder,
          mediaIds: current.divisionMedia.map((item) => item.mediaId),
        };
        await tx.division.update({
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
            action: 'division.published',
            entityType: 'division',
            entityId: id,
          },
        });
        const row = await tx.division.findUniqueOrThrow({
          where: { id },
          include: divisionInclude,
        });
        return { kind: 'updated', division: mapRecord(row) };
      });
    },

    async hide(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.division.findUnique({ where: { id } });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        await tx.division.update({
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
            action: 'division.hidden',
            entityType: 'division',
            entityId: id,
          },
        });
        const row = await tx.division.findUniqueOrThrow({
          where: { id },
          include: divisionInclude,
        });
        return { kind: 'updated', division: mapRecord(row) };
      });
    },

    async delete(id, actorId, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.division.findUnique({
          where: { id },
          include: { _count: { select: { projects: true } } },
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        if (current.status === 'published') return { kind: 'published' as const };
        if (current._count.projects > 0) {
          return { kind: 'cannot_delete' as const };
        }
        const publishedProjects = await tx.project.findMany({
          where: { status: 'published' },
          select: { divisionId: true, publishedData: true },
        });
        const hasPublishedProjectSnapshot = publishedProjects.some(
          (project) => {
            const snapshot = jsonObject(project.publishedData);
            const publishedDivisionId =
              typeof snapshot?.divisionId === 'string'
                ? snapshot.divisionId
                : snapshot?.divisionId === null
                  ? null
                  : project.divisionId;
            return publishedDivisionId === id;
          },
        );
        if (hasPublishedProjectSnapshot) {
          return { kind: 'cannot_delete' as const };
        }
        await tx.division.delete({ where: { id, version, status: { in: ['draft', 'hidden'] } } }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'division.deleted',
            entityType: 'division',
            entityId: id,
          },
        });
        return { kind: 'deleted' as const };
      });
    },
  };
}
