import {AppError} from '../../utils/errors.js';
import {keys} from '../../validators/partnership.validators.js';
import { validateStatisticPublication } from '../../validators/siteContent.validators.js';
import { checkVersion, conditionalWriteFailure } from '../../validators/contentLifecycle.validators.js';
import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  CreateAboutSectionInput,
  CreateHomeContentInput,
  CreateStatisticInput,
  UpdateAboutSectionInput,
  UpdateHomeContentInput,
  UpdateStatisticInput,
} from '../../validators/siteContent.validators.js';
import {
  aboutSectionKeys,
  homeContentKeys,
} from '../../validators/siteContent.validators.js';

export type SiteContentRecord = {
  id: string;
  key: string;
  value: Record<string, unknown>;
  isStatistic: boolean;
  isVerified: boolean;
  asOf: Date | null;
  status: 'draft' | 'published' | 'hidden';
  publishedData: Record<string, unknown> | null;
  publishedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type StatisticCreateResult =
  | { kind: 'created'; statistic: SiteContentRecord }
  | { kind: 'duplicate_key' };

export type StatisticUpdateResult =
  | { kind: 'updated'; statistic: SiteContentRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'cannot_unverify_published' };

export type StatisticLifecycleResult =
  | { kind: 'updated'; statistic: SiteContentRecord }
  | { kind: 'not_found' }
  | { kind: 'unverified' };

export type StatisticHideResult =
  | { kind: 'updated'; statistic: SiteContentRecord }
  | { kind: 'not_found' };

export type AboutSectionCreateResult =
  | { kind: 'created'; section: SiteContentRecord }
  | { kind: 'duplicate_key' };

export type AboutSectionUpdateResult =
  | { kind: 'updated'; section: SiteContentRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' };

export type AboutSectionLifecycleResult =
  | { kind: 'updated'; section: SiteContentRecord }
  | { kind: 'not_found' };

export type HomeContentCreateResult =
  | { kind: 'created'; content: SiteContentRecord }
  | { kind: 'duplicate_key' };

export type HomeContentUpdateResult =
  | { kind: 'updated'; content: SiteContentRecord }
  | { kind: 'not_found' }
  | { kind: 'stale' }
  | { kind: 'key_mismatch' };

export type HomeContentLifecycleResult =
  | { kind: 'updated'; content: SiteContentRecord }
  | { kind: 'not_found' };

export type ContactWrite = {
  action: 'created' | 'updated' | 'published' | 'hidden';
  actorId: string;
  now: Date;
  target?: { id: string; version: number };
  changes: (current: SiteContentRecord | null) => {
    value?: Prisma.InputJsonObject;
    isVerified?: boolean;
    status?: 'published' | 'hidden';
    publishedData?: Prisma.InputJsonObject;
  };
};

export type PartnerPatch = {
  key: string;
  id?: string;
  version?: number;
  data: {
    value?: Prisma.InputJsonObject;
    isVerified?: boolean;
    status?: 'published' | 'hidden';
    publishedData?: Prisma.InputJsonObject;
  };
};
export type PartnerWrite = {
  actorId: string;
  now: Date;
  action: string;
  plan: (rows: SiteContentRecord[]) => PartnerPatch[];
};

export interface SiteContentStore {
 listPartners(publicOnly:boolean):Promise<SiteContentRecord[]>;
 writePartners(write:PartnerWrite):Promise<SiteContentRecord[]>;
  getContact(publicOnly: boolean): Promise<SiteContentRecord | null>;
  writeContact(write: ContactWrite): Promise<SiteContentRecord | null>;
  listPublicStatistics(): Promise<SiteContentRecord[]>;
  listAdminStatistics(): Promise<SiteContentRecord[]>;
  getAdminStatistic(id: string): Promise<SiteContentRecord | null>;
  createStatistic(
    input: CreateStatisticInput,
    actorId: string,
    now: Date,
  ): Promise<StatisticCreateResult>;
  updateStatistic(
    id: string,
    input: UpdateStatisticInput,
    actorId: string,
    now: Date,
  ): Promise<StatisticUpdateResult>;
  publishStatistic(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<StatisticLifecycleResult>;
  hideStatistic(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<StatisticHideResult>;
  listPublicAboutSections(): Promise<SiteContentRecord[]>;
  listAdminAboutSections(): Promise<SiteContentRecord[]>;
  getAdminAboutSection(id: string): Promise<SiteContentRecord | null>;
  createAboutSection(
    input: CreateAboutSectionInput,
    actorId: string,
    now: Date,
  ): Promise<AboutSectionCreateResult>;
  updateAboutSection(
    id: string,
    input: UpdateAboutSectionInput,
    actorId: string,
    now: Date,
  ): Promise<AboutSectionUpdateResult>;
  publishAboutSection(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<AboutSectionLifecycleResult>;
  hideAboutSection(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<AboutSectionLifecycleResult>;
  listPublicHomeContent(): Promise<SiteContentRecord[]>;
  listAdminHomeContent(): Promise<SiteContentRecord[]>;
  getAdminHomeContent(id: string): Promise<SiteContentRecord | null>;
  createHomeContent(
    input: CreateHomeContentInput,
    actorId: string,
    now: Date,
  ): Promise<HomeContentCreateResult>;
  updateHomeContent(
    id: string,
    input: UpdateHomeContentInput,
    actorId: string,
    now: Date,
  ): Promise<HomeContentUpdateResult>;
  publishHomeContent(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<HomeContentLifecycleResult>;
  hideHomeContent(
    id: string,
    actorId: string,
    now: Date,
    version: number,
  ): Promise<HomeContentLifecycleResult>;
}

type PrismaSiteContentRecord = Prisma.SiteContentGetPayload<Record<string, never>>;

function jsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function mapRecord(row: PrismaSiteContentRecord): SiteContentRecord {
  return {
    id: row.id,
    key: row.key,
    value: jsonObject(row.value) ?? {},
    isStatistic: row.isStatistic,
    isVerified: row.isVerified,
    asOf: row.asOf,
    status: row.status,
    publishedData: jsonObject(row.publishedData),
    publishedAt: row.publishedAt,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function dateOnly(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function parseDateOnly(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(`${value}T00:00:00.000Z`);
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

function storedText(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Stored site content ${field} is invalid.`);
  }
  return value;
}

function displayOrder(value: Record<string, unknown>): number {
  return typeof value.display_order === 'number' &&
    Number.isInteger(value.display_order) &&
    value.display_order >= 0
    ? value.display_order
    : 0;
}

function statisticSnapshot(record: SiteContentRecord): Prisma.InputJsonObject {
  return {
    label: storedText(record.value.label, 'label'),
    figure: storedText(record.value.figure, 'figure'),
    asOf: dateOnly(record.asOf),
    isVerified: record.isVerified,
    displayOrder: displayOrder(record.value),
  };
}

function aboutSectionSnapshot(record: SiteContentRecord): Prisma.InputJsonObject {
  return {
    text: storedText(record.value.text, 'text'),
    displayOrder: displayOrder(record.value),
  };
}

function homeContentSnapshot(record: SiteContentRecord): Prisma.InputJsonObject {
  if (record.key === 'home.hero') {
    return {
      heading: storedText(record.value.heading, 'heading'),
      introduction: storedText(record.value.introduction, 'introduction'),
    };
  }
  return { summary: storedText(record.value.summary, 'summary') };
}

export function createPrismaSiteContentStore(
  prisma: PrismaClient,
): SiteContentStore {
  return {
    async listPartners(publicOnly) {
      const rows = await prisma.siteContent.findMany({
        where: {
          key: { in: [...keys] },
          isStatistic: false,
          ...(publicOnly ? { status: 'published' } : {}),
        },
      });
      return rows.map(mapRecord);
    },
    async writePartners({ actorId, now, action, plan }) {
      try {
        return await prisma.$transaction(
          async (tx) => {
            const where = { key: { in: [...keys] }, isStatistic: false };
            const rows = await tx.siteContent.findMany({ where });
            const patches = plan(rows.map(mapRecord)).sort((a, b) =>
              a.key.localeCompare(b.key),
            );
            const results: SiteContentRecord[] = [];
            for (const { id, version, key, data } of patches) {
              const meta = { updatedBy: actorId, updatedAt: now };
              const row = id
                ? await tx.siteContent
                    .update({
                      where: { id, key, isStatistic: false, version },
                      data: {
                        ...data,
                        ...meta,
                        version: { increment: 1 },
                        ...(action === 'published'
                          ? { publishedAt: now, publishedBy: actorId }
                          : {}),
                      },
                    })
                    .catch(conditionalWriteFailure)
                : await tx.siteContent.create({
                    data: {
                      key,
                      isStatistic: false,
                      status: 'draft',
                      value: data.value!,
                      isVerified: data.isVerified!,
                      createdBy: actorId,
                      createdAt: now,
                      ...meta,
                    },
                  });
              await tx.auditLog.create({
                data: {
                  actorId,
                  action: 'site_content.partner.' + action,
                  entityType: 'site_content',
                  entityId: row.id,
                  createdAt: now,
                },
              });
              results.push(mapRecord(row));
            }
            return results;
          },
          { isolationLevel: 'Serializable' },
        );
      } catch (error) {
        if (
          isDuplicateKey(error) ||
          (error instanceof Error && 'code' in error && error.code === 'P2034')
        )
          throw new AppError(
            409,
            'STALE_CONTENT',
            'Partnership content changed. Reload before retrying.',
          );
        throw error;
      }
    },

    async getContact(publicOnly) {
      const row = await prisma.siteContent.findUnique({
        where: {
          key: 'contact.details',
          isStatistic: false,
          ...(publicOnly ? { status: 'published' as const } : {}),
        },
      });
      return row ? mapRecord(row) : null;
    },

    async writeContact({ action, actorId, now, target, changes }) {
      try {
        return await prisma.$transaction(async (tx) => {
          const identity = { key: 'contact.details', isStatistic: false };
          let row: PrismaSiteContentRecord;
          if (target) {
            const current = await tx.siteContent.findUnique({
              where: { id: target.id, ...identity },
            });
            if (!current) return null;
            checkVersion(current.version, target.version);
            row = await tx.siteContent
              .update({
                where: { ...target, ...identity },
                data: {
                  ...changes(mapRecord(current)),
                  ...(action === 'published'
                    ? { publishedAt: now, publishedBy: actorId }
                    : {}),
                  updatedAt: now,
                  updatedBy: actorId,
                  version: { increment: 1 },
                },
              })
              .catch(conditionalWriteFailure);
          } else {
            const draft = changes(null);
            if (!draft.value) throw new Error('Missing contact draft.');
            row = await tx.siteContent.create({
              data: {
                ...identity,
                value: draft.value,
                isVerified: draft.isVerified,
                status: 'draft',
                createdBy: actorId,
                updatedBy: actorId,
                createdAt: now,
                updatedAt: now,
              },
            });
          }
          await tx.auditLog.create({
            data: {
              actorId,
              action: 'site_content.contact.' + action,
              entityType: 'site_content',
              entityId: row.id,
              createdAt: now,
            },
          });
          return mapRecord(row);
        });
      } catch (error) {
        if (!target && isDuplicateKey(error)) return null;
        throw error;
      }
    },

    async listPublicStatistics() {
      const rows = await prisma.siteContent.findMany({
        where: { isStatistic: true, isVerified: true, status: 'published' },
      });
      return rows.map(mapRecord);
    },

    async listAdminStatistics() {
      const rows = await prisma.siteContent.findMany({
        where: { isStatistic: true },
      });
      return rows.map(mapRecord);
    },

    async getAdminStatistic(id) {
      const row = await prisma.siteContent.findFirst({
        where: { id, isStatistic: true },
      });
      return row ? mapRecord(row) : null;
    },

    async createStatistic(input, actorId, now) {
      try {
        const statistic = await prisma.$transaction(async (tx) => {
          const row = await tx.siteContent.create({
            data: {
              key: input.key,
              value: {
                label: input.label,
                figure: input.figure,
                display_order: input.displayOrder,
              },
              isStatistic: true,
              isVerified: input.isVerified,
              asOf: parseDateOnly(input.asOf),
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
              action: 'site_content.statistic.created',
              entityType: 'site_content',
              entityId: row.id,
            },
          });
          return mapRecord(row);
        });
        return { kind: 'created', statistic };
      } catch (error) {
        if (isDuplicateKey(error)) return { kind: 'duplicate_key' };
        throw error;
      }
    },

    async updateStatistic(id, input, actorId, now) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: { id, isStatistic: true },
        });
        if (!current) return { kind: 'not_found' as const };
        if (current.version !== input.version) return { kind: 'stale' as const };
        if (current.status === 'published' && input.isVerified === false) {
          return { kind: 'cannot_unverify_published' as const };
        }
        const currentValue = jsonObject(current.value) ?? {};
        const value: Prisma.InputJsonObject = {
          label:
            input.label ?? storedText(currentValue.label, 'label'),
          figure:
            input.figure ?? storedText(currentValue.figure, 'figure'),
          display_order:
            input.displayOrder ?? displayOrder(currentValue),
        };
        const row = await tx.siteContent.update({
          where: { id, version: input.version },
          data: {
            value,
            isVerified: input.isVerified,
            asOf: parseDateOnly(input.asOf),
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'site_content.statistic.updated',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, statistic: mapRecord(row) };
      });
    },

    async publishStatistic(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: { id, isStatistic: true },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        validateStatisticPublication(current);
        const record = mapRecord(current);
        const row = await tx.siteContent.update({
          where: { id, version },
          data: {
            status: 'published',
            publishedData: statisticSnapshot(record),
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
            action: 'site_content.statistic.published',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, statistic: mapRecord(row) };
      });
    },

    async hideStatistic(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: { id, isStatistic: true },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const row = await tx.siteContent.update({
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
            action: 'site_content.statistic.hidden',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, statistic: mapRecord(row) };
      });
    },

    async listPublicAboutSections() {
      const rows = await prisma.siteContent.findMany({
        where: {
          key: { in: [...aboutSectionKeys] },
          isStatistic: false,
          status: 'published',
        },
      });
      return rows.map(mapRecord);
    },

    async listAdminAboutSections() {
      const rows = await prisma.siteContent.findMany({
        where: { key: { in: [...aboutSectionKeys] }, isStatistic: false },
      });
      return rows.map(mapRecord);
    },

    async getAdminAboutSection(id) {
      const row = await prisma.siteContent.findFirst({
        where: {
          id,
          key: { in: [...aboutSectionKeys] },
          isStatistic: false,
        },
      });
      return row ? mapRecord(row) : null;
    },

    async createAboutSection(input, actorId, now) {
      try {
        const section = await prisma.$transaction(async (tx) => {
          const row = await tx.siteContent.create({
            data: {
              key: input.key,
              value: {
                text: input.text,
                display_order: input.displayOrder,
              },
              isStatistic: false,
              isVerified: false,
              asOf: null,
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
              action: 'site_content.about.created',
              entityType: 'site_content',
              entityId: row.id,
            },
          });
          return mapRecord(row);
        });
        return { kind: 'created', section };
      } catch (error) {
        if (isDuplicateKey(error)) return { kind: 'duplicate_key' };
        throw error;
      }
    },

    async updateAboutSection(id, input, actorId, now) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...aboutSectionKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        if (current.version !== input.version) return { kind: 'stale' as const };
        const currentValue = jsonObject(current.value) ?? {};
        const value: Prisma.InputJsonObject = {
          text: input.text ?? storedText(currentValue.text, 'text'),
          display_order: input.displayOrder ?? displayOrder(currentValue),
        };
        const row = await tx.siteContent.update({
          where: { id, version: input.version },
          data: {
            value,
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'site_content.about.updated',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, section: mapRecord(row) };
      });
    },

    async publishAboutSection(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...aboutSectionKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const section = mapRecord(current);
        const row = await tx.siteContent.update({
          where: { id, version },
          data: {
            status: 'published',
            publishedData: aboutSectionSnapshot(section),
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
            action: 'site_content.about.published',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, section: mapRecord(row) };
      });
    },

    async hideAboutSection(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...aboutSectionKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const row = await tx.siteContent.update({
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
            action: 'site_content.about.hidden',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, section: mapRecord(row) };
      });
    },

    async listPublicHomeContent() {
      const rows = await prisma.siteContent.findMany({
        where: {
          key: { in: [...homeContentKeys] },
          isStatistic: false,
          status: 'published',
        },
      });
      return rows.map(mapRecord);
    },

    async listAdminHomeContent() {
      const rows = await prisma.siteContent.findMany({
        where: { key: { in: [...homeContentKeys] }, isStatistic: false },
      });
      return rows.map(mapRecord);
    },

    async getAdminHomeContent(id) {
      const row = await prisma.siteContent.findFirst({
        where: {
          id,
          key: { in: [...homeContentKeys] },
          isStatistic: false,
        },
      });
      return row ? mapRecord(row) : null;
    },

    async createHomeContent(input, actorId, now) {
      const value: Prisma.InputJsonObject =
        input.key === 'home.hero'
          ? {
              heading: input.heading,
              introduction: input.introduction,
            }
          : { summary: input.summary };
      try {
        const content = await prisma.$transaction(async (tx) => {
          const row = await tx.siteContent.create({
            data: {
              key: input.key,
              value,
              isStatistic: false,
              isVerified: false,
              asOf: null,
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
              action: 'site_content.home.created',
              entityType: 'site_content',
              entityId: row.id,
            },
          });
          return mapRecord(row);
        });
        return { kind: 'created', content };
      } catch (error) {
        if (isDuplicateKey(error)) return { kind: 'duplicate_key' };
        throw error;
      }
    },

    async updateHomeContent(id, input, actorId, now) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...homeContentKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        if (current.key !== input.key) return { kind: 'key_mismatch' as const };
        if (current.version !== input.version) return { kind: 'stale' as const };
        const currentValue = jsonObject(current.value) ?? {};
        let value: Prisma.InputJsonObject;
        if (input.key === 'home.hero') {
          value = {
            heading:
              input.heading ?? storedText(currentValue.heading, 'heading'),
            introduction:
              input.introduction ??
              storedText(currentValue.introduction, 'introduction'),
          };
        } else {
          value = {
            summary:
              input.summary ?? storedText(currentValue.summary, 'summary'),
          };
        }
        const row = await tx.siteContent.update({
          where: { id, version: input.version },
          data: {
            value,
            updatedBy: actorId,
            updatedAt: now,
            version: { increment: 1 },
          },
        }).catch(conditionalWriteFailure);
        await tx.auditLog.create({
          data: {
            actorId,
            action: 'site_content.home.updated',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, content: mapRecord(row) };
      });
    },

    async publishHomeContent(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...homeContentKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const content = mapRecord(current);
        const row = await tx.siteContent.update({
          where: { id, version },
          data: {
            status: 'published',
            publishedData: homeContentSnapshot(content),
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
            action: 'site_content.home.published',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, content: mapRecord(row) };
      });
    },

    async hideHomeContent(id, actorId, now, version) {
      return prisma.$transaction(async (tx) => {
        const current = await tx.siteContent.findFirst({
          where: {
            id,
            key: { in: [...homeContentKeys] },
            isStatistic: false,
          },
        });
        if (!current) return { kind: 'not_found' as const };
        checkVersion(current.version, version);
        const row = await tx.siteContent.update({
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
            action: 'site_content.home.hidden',
            entityType: 'site_content',
            entityId: id,
          },
        });
        return { kind: 'updated' as const, content: mapRecord(row) };
      });
    },
  };
}
