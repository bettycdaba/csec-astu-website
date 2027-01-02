import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateProjectInput,
  PublishProjectInput,
  UpdateProjectInput,
} from '../../validators/project.validators.js';
import type {
  ProjectDivisionView,
  ProjectMediaView,
} from '../../types/projects.js';

export type ProjectRecord = {
  id: string;
  divisionId: string | null;
  division: ProjectDivisionView | null;
  title: string;
  slug: string;
  summary: string;
  problem: string | null;
  solution: string | null;
  process: string | null;
  outcomes: string | null;
  technologies: string[];
  demoUrl: string | null;
  repoUrl: string | null;
  coverId: string | null;
  cover: ProjectMediaView | null;
  mediaIds: string[];
  screenshots: ProjectMediaView[];
  isFeatured: boolean;
  displayOrder: number;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectCreateResult =
  | { kind: 'created'; project: ProjectRecord }
  | { kind: 'duplicate_slug' }
  | { kind: 'invalid_division' }
  | { kind: 'invalid_media' };

export type ProjectUpdateResult =
  | { kind: 'updated'; project: ProjectRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'duplicate_slug' }
  | { kind: 'invalid_division' }
  | { kind: 'invalid_media' };

export type ProjectPublishResult =
  | { kind: 'updated'; project: ProjectRecord }
  | { kind: 'not_found' }
  | { kind: 'duplicate_slug' };

export type ProjectLifecycleResult =
  | { kind: 'updated'; project: ProjectRecord }
  | { kind: 'not_found' }
  | { kind: 'cannot_delete' };

export type ProjectDeleteResult =
  | { kind: 'deleted' }
  | { kind: 'not_found' }
  | { kind: 'cannot_delete' };

export interface ProjectStore {
  listPublic(): Promise<ProjectRecord[]>;
  getPublicBySlug(slug: string): Promise<ProjectRecord | null>;
  listAdmin(): Promise<ProjectRecord[]>;
  getAdminById(id: string): Promise<ProjectRecord | null>;
  create(input: CreateProjectInput, actorId: string, now: Date): Promise<ProjectCreateResult>;
  update(
    id: string,
    input: UpdateProjectInput,
    actorId: string,
    now: Date,
  ): Promise<ProjectUpdateResult>;
  publish(
    id: string,
    input: PublishProjectInput,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<ProjectPublishResult>;
  hide(id: string, actorId: string, now: Date, version: number): Promise<ProjectLifecycleResult>;
  delete(id: string, actorId: string, version: number): Promise<ProjectDeleteResult>;
}

const mediaSelect = {
  id: true,
  url: true,
  altText: true,
  width: true,
  height: true,
} as const;

const projectInclude = {
  cover: { select: mediaSelect },
  projectMedia: {
    include: { media: { select: mediaSelect } },
    orderBy: { displayOrder: 'asc' },
  },
  division: { select: { id: true, name: true, slug: true } },
} as const;

type PrismaProjectRecord = Prisma.ProjectGetPayload<{ include: typeof projectInclude }>;

function jsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mapRecord(row: PrismaProjectRecord): ProjectRecord {
  return {
    id: row.id,
    divisionId: row.divisionId,
    division: row.division,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    problem: row.problem,
    solution: row.solution,
    process: row.process,
    outcomes: row.outcomes,
    technologies: row.technologies,
    demoUrl: row.demoUrl,
    repoUrl: row.repoUrl,
    coverId: row.coverId,
    cover: row.cover,
    mediaIds: row.projectMedia.map((item) => item.mediaId),
    screenshots: row.projectMedia.map((item) => item.media),
    isFeatured: row.isFeatured,
    displayOrder: row.displayOrder,
    status: row.status,
    publishedData: jsonObject(row.publishedData),
    publishedAt: row.publishedAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

class InvalidProjectDivisionError extends Error {}
class InvalidProjectMediaError extends Error {}

async function hasPublishedSlugConflict(
  tx: Prisma.TransactionClient,
  slug: string,
  excludedId?: string,
): Promise<boolean> {
  const published = await tx.project.findMany({
    where: { status: 'published' },
    select: { id: true, slug: true, publishedData: true },
  });
  return published.some((project) => {
    if (project.id === excludedId) {
      return false;
    }
    const snapshot = jsonObject(project.publishedData);
    return project.slug === slug || snapshot?.slug === slug;
  });
}

async function validateDivision(
  tx: Prisma.TransactionClient,
  divisionId: string | null | undefined,
): Promise<void> {
  if (divisionId && !(await tx.division.findUnique({ where: { id: divisionId } }))) {
    throw new InvalidProjectDivisionError();
  }
}

async function validateCover(
  tx: Prisma.TransactionClient,
  coverId: string | null | undefined,
): Promise<void> {
  if (coverId && !(await tx.mediaAsset.findUnique({ where: { id: coverId } }))) {
    throw new InvalidProjectMediaError();
  }
}

async function replaceScreenshots(
  tx: Prisma.TransactionClient,
  projectId: string,
  mediaIds: string[],
): Promise<void> {
  const existingCount = mediaIds.length
    ? await tx.mediaAsset.count({ where: { id: { in: mediaIds } } })
    : 0;
  if (existingCount !== mediaIds.length) {
    throw new InvalidProjectMediaError();
  }
  await tx.projectMedia.deleteMany({ where: { projectId } });
  if (mediaIds.length > 0) {
    await tx.projectMedia.createMany({
      data: mediaIds.map((mediaId, displayOrder) => ({
        projectId,
        mediaId,
        displayOrder,
      })),
    });
  }
}

async function preservePublishedMedia(
  prisma: PrismaClient,
  projects: ProjectRecord[],
): Promise<ProjectRecord[]> {
  const idsByProject = new Map(
    projects.map((project) => {
      const snapshot = project.publishedData;
      const coverId =
        typeof snapshot?.coverId === 'string' ? snapshot.coverId : null;
      const screenshots = snapshot?.mediaIds;
      const mediaIds =
        Array.isArray(screenshots) && screenshots.every((id) => typeof id === 'string')
          ? (screenshots as string[])
          : project.mediaIds;
      return [project.id, { coverId, mediaIds }] as const;
    }),
  );
  const mediaIds = Array.from(
    new Set(
      Array.from(idsByProject.values()).flatMap(({ coverId, mediaIds: screenshotIds }) => [
        ...(coverId ? [coverId] : []),
        ...screenshotIds,
      ]),
    ),
  );
  const media = mediaIds.length
    ? await prisma.mediaAsset.findMany({
        where: { id: { in: mediaIds } },
        select: mediaSelect,
      })
    : [];
  const mediaById = new Map(media.map((item) => [item.id, item]));

  return projects.map((project) => {
    const snapshot = idsByProject.get(project.id);
    const coverId = snapshot?.coverId ?? null;
    const screenshotIds = snapshot?.mediaIds ?? [];
    return {
      ...project,
      coverId,
      cover: coverId ? mediaById.get(coverId) ?? null : null,
      mediaIds: screenshotIds,
      screenshots: screenshotIds.flatMap((id) => {
        const item = mediaById.get(id);
        return item ? [item] : [];
      }),
    };
  });
}

async function attachPublishedDivisions(
  prisma: PrismaClient,
  projects: ProjectRecord[],
): Promise<ProjectRecord[]> {
  const divisionIds = Array.from(
    new Set(
      projects.flatMap((project) => {
        const snapshotDivisionId = project.publishedData?.divisionId;
        const id =
          typeof snapshotDivisionId === 'string'
            ? snapshotDivisionId
            : snapshotDivisionId === null
              ? null
              : project.divisionId;
        return id ? [id] : [];
      }),
    ),
  );
  const rows = divisionIds.length
    ? await prisma.division.findMany({
        where: { id: { in: divisionIds }, status: 'published' },
        select: {
          id: true,
          name: true,
          slug: true,
          publishedData: true,
        },
      })
    : [];
  const divisionsById = new Map<string, ProjectDivisionView>();
  for (const row of rows) {
    const snapshot = jsonObject(row.publishedData);
    divisionsById.set(row.id, {
      id: row.id,
      name: typeof snapshot?.name === 'string' ? snapshot.name : row.name,
      slug: typeof snapshot?.slug === 'string' ? snapshot.slug : row.slug,
    });
  }
  return projects.map((project) => {
    const snapshotDivisionId = project.publishedData?.divisionId;
    const divisionId =
      typeof snapshotDivisionId === 'string'
        ? snapshotDivisionId
        : snapshotDivisionId === null
          ? null
          : project.divisionId;
    const division = divisionId ? divisionsById.get(divisionId) ?? null : null;
    return {
      ...project,
      divisionId: division?.id ?? null,
      division,
    };
  });
}

export function createPrismaProjectStore(prisma: PrismaClient): ProjectStore {
  return {
    async listPublic() {
      const rows = await prisma.project.findMany({
        where: { status: 'published' },
        include: projectInclude,
      });
      const projectsWithMedia = await preservePublishedMedia(prisma, rows.map(mapRecord));
      return attachPublishedDivisions(prisma, projectsWithMedia);
    },

    async getPublicBySlug(slug) {
      const projects = await this.listPublic();
      return (
        projects.find((project) => {
          const publishedSlug = project.publishedData?.slug;
          return (typeof publishedSlug === 'string' ? publishedSlug : project.slug) === slug;
        }) ?? null
      );
    },

    async listAdmin() {
      const rows = await prisma.project.findMany({
        include: projectInclude,
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      });
      return rows.map(mapRecord);
    },

    async getAdminById(id) {
      const row = await prisma.project.findUnique({
        where: { id },
        include: projectInclude,
      });
      return row ? mapRecord(row) : null;
    },

    async create(input, actorId, now) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          if (await hasPublishedSlugConflict(tx, input.slug)) {
            return { kind: 'duplicate_slug' as const };
          }
          await validateDivision(tx, input.divisionId);
          await validateCover(tx, input.coverId);
          const row = await tx.project.create({
            data: {
              divisionId: input.divisionId,
              title: input.title,
              slug: input.slug,
              summary: input.summary,
              problem: input.problem,
              solution: input.solution,
              process: input.process,
              outcomes: input.outcomes,
              technologies: input.technologies,
              demoUrl: input.demoUrl,
              repoUrl: input.repoUrl,
              coverId: input.coverId,
              isFeatured: input.isFeatured,
              displayOrder: input.displayOrder,
              status: 'draft',
              createdBy: actorId,
              updatedBy: actorId,
              createdAt: now,
              updatedAt: now,
            },
          });
          await replaceScreenshots(tx, row.id, input.mediaIds);
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'project.created',
              entityType: 'project',
              entityId: row.id,
            },
          });
          const complete = await tx.project.findUniqueOrThrow({
            where: { id: row.id },
            include: projectInclude,
          });
          return { kind: 'created' as const, project: mapRecord(complete) };
        });
        return result;
      } catch (error) {
        if (error instanceof InvalidProjectDivisionError) {
          return { kind: 'invalid_division' };
        }
        if (error instanceof InvalidProjectMediaError) {
          return { kind: 'invalid_media' };
        }
        if (isUniqueConflict(error)) {
          return { kind: 'duplicate_slug' };
        }
        throw error;
      }
    },

    async update(id, input, actorId, now) {
      try {
        const result = await prisma.$transaction(async (tx) => {
          const current = await tx.project.findUnique({
            where: { id },
            include: projectInclude,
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
            return { kind: 'duplicate_slug' as const };
          }
          if (input.divisionId !== undefined) {
            await validateDivision(tx, input.divisionId);
          }
          if (input.coverId !== undefined) {
            await validateCover(tx, input.coverId);
          }

          await tx.project.update({
            where: { id, version: input.version },
            data: {
              divisionId: input.divisionId,
              title: input.title,
              slug: input.slug,
              summary: input.summary,
              problem: input.problem,
              solution: input.solution,
              process: input.process,
              outcomes: input.outcomes,
              technologies: input.technologies,
              demoUrl: input.demoUrl,
              repoUrl: input.repoUrl,
              coverId: input.coverId,
              isFeatured: input.isFeatured,
              displayOrder: input.displayOrder,
              updatedBy: actorId,
              updatedAt: now,
              version: { increment: 1 },
            },
          }).catch(conditionalWriteFailure);
          if (input.mediaIds !== undefined) {
            await replaceScreenshots(tx, id, input.mediaIds);
          }
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'project.updated',
              entityType: 'project',
              entityId: id,
            },
          });
          const row = await tx.project.findUniqueOrThrow({
            where: { id },
            include: projectInclude,
          });
          return { kind: 'updated' as const, project: mapRecord(row) };
        });
        return result;
      } catch (error) {
        if (error instanceof InvalidProjectDivisionError) {
          return { kind: 'invalid_division' };
        }
        if (error instanceof InvalidProjectMediaError) {
          return { kind: 'invalid_media' };
        }
        if (isUniqueConflict(error)) {
          return { kind: 'duplicate_slug' };
        }
        throw error;
      }
    },

    async publish(id, input, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.project.findUnique({
          where: { id },
          include: projectInclude,
        });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        if (await hasPublishedSlugConflict(tx, current.slug, id)) {
          return { kind: 'duplicate_slug' as const };
        }
        const outcomesVerified =
          input.outcomesVerified && Boolean(current.outcomes?.trim());
        const snapshot = {
          divisionId: current.divisionId,
          title: current.title,
          slug: current.slug,
          summary: current.summary,
          problem: current.problem,
          solution: current.solution,
          process: current.process,
          outcomes: outcomesVerified ? current.outcomes : null,
          outcomesVerified,
          technologies: current.technologies,
          demoUrl: current.demoUrl,
          repoUrl: current.repoUrl,
          coverId: current.coverId,
          mediaIds: current.projectMedia.map((item) => item.mediaId),
          isFeatured: current.isFeatured,
          displayOrder: current.displayOrder,
        };
        await tx.project.update({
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
            action: 'project.published',
            entityType: 'project',
            entityId: id,
          },
        });
        const row = await tx.project.findUniqueOrThrow({
          where: { id },
          include: projectInclude,
        });
        return { kind: 'updated', project: mapRecord(row) };
      });
    },

    async hide(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.project.findUnique({ where: { id } });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        await tx.project.update({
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
            action: 'project.hidden',
            entityType: 'project',
            entityId: id,
          },
        });
        const row = await tx.project.findUniqueOrThrow({
          where: { id },
          include: projectInclude,
        });
        return { kind: 'updated', project: mapRecord(row) };
      });
    },

    async delete(id, actorId, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.project.findUnique({ where: { id } });
        if (!current) {
          return { kind: 'not_found' as const };
        }
        checkVersion(current.version, version);
        if (current.status === 'published') {
          return { kind: 'cannot_delete' as const };
        }
        await tx.project.delete({ where: { id, version, status: { in: ['draft', 'hidden'] } } }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'project.deleted',
            entityType: 'project',
            entityId: id,
          },
        });
        return { kind: 'deleted' as const };
      });
    },
  };
}
