import type { PartnerWrite } from '../src/services/site-content/siteContent.store.js';
import { checkVersion } from '../src/validators/contentLifecycle.validators.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import express, { type RequestHandler } from 'express';
import type { AppConfig } from '../src/config/env.js';
import type { AuthenticatedRequest } from '../src/middleware/auth.js';
import { createSiteContentRoutes } from '../src/routes/siteContent.routes.js';
import { SiteContentService } from '../src/services/site-content/siteContent.service.js';
import type {
  AboutSectionCreateResult,
  AboutSectionLifecycleResult,
  AboutSectionUpdateResult,
  HomeContentCreateResult,
  HomeContentLifecycleResult,
  HomeContentUpdateResult,
  ContactWrite,
  SiteContentRecord,
  SiteContentStore,
  StatisticHideResult,
  StatisticCreateResult,
  StatisticUpdateResult,
} from '../src/services/site-content/siteContent.store.js';
import { AppError, errorPayload } from '../src/utils/errors.js';
import {
  aboutSectionKeys,
  createAboutSectionSchema,
  createHomeContentSchema,
  createStatisticSchema,
  homeContentKeys,
  statisticParamSchema,
  updateAboutSectionSchema,
  updateHomeContentSchema,
  updateStatisticSchema,
} from '../src/validators/siteContent.validators.js';

const actorId = '8c9cb2d4-7f58-4ed6-bd9d-b21a22dcae18';
const firstStatisticId = '0d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';
const secondStatisticId = '1d5ef7e5-51df-4f78-ae60-bfd76b0e6baf';

const validStatistic = {
  key: 'statistic.active-members',
  label: 'Active members',
  figure: 'Club-confirmed figure',
  asOf: '2025-12-01',
  isVerified: true,
  displayOrder: 0,
};

const validAboutSection = {
  key: 'about.introduction',
  text: 'Approved About text supplied by CSEC.',
  displayOrder: 0,
};

describe('Phase 4 statistic request validation', () => {
  it('accepts a statistic key and applies optional defaults', () => {
    const result = createStatisticSchema.safeParse({
      key: validStatistic.key,
      label: validStatistic.label,
      figure: validStatistic.figure,
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.asOf, null);
      assert.equal(result.data.isVerified, false);
      assert.equal(result.data.displayOrder, 0);
    }
  });

  it('rejects invalid keys, dates, orders, and empty updates', () => {
    assert.equal(
      createStatisticSchema.safeParse({ ...validStatistic, key: 'members' }).success,
      false,
    );
    assert.equal(
      createStatisticSchema.safeParse({ ...validStatistic, asOf: '2025-02-30' })
        .success,
      false,
    );
    assert.equal(
      createStatisticSchema.safeParse({ ...validStatistic, displayOrder: -1 }).success,
      false,
    );
    assert.equal(updateStatisticSchema.safeParse({ version: 1 }).success, false);
    assert.equal(statisticParamSchema.safeParse({ id: 'not-a-uuid' }).success, false);
  });

  it('accepts only the approved About keys and rejects placeholder copy', () => {
    assert.equal(
      createAboutSectionSchema.safeParse({
        key: aboutSectionKeys[0],
        text: 'Approved About text supplied by CSEC.',
      }).success,
      true,
    );
    assert.equal(
      createAboutSectionSchema.safeParse({
        key: 'about.history',
        text: 'Approved About text supplied by CSEC.',
      }).success,
      false,
    );
    assert.equal(
      createAboutSectionSchema.safeParse({
        key: aboutSectionKeys[0],
        text: '[Placeholder] Text supplied later.',
      }).success,
      false,
    );
    assert.equal(updateAboutSectionSchema.safeParse({ version: 1 }).success, false);
  });

  it('accepts only supported homepage keys and rejects empty or placeholder text', () => {
    assert.equal(
      createHomeContentSchema.safeParse({
        key: 'home.hero',
        heading: 'Approved heading',
        introduction: 'Approved introduction.',
      }).success,
      true,
    );
    assert.equal(
      createHomeContentSchema.safeParse({
        key: 'home.history',
        summary: '[Placeholder] History text.',
      }).success,
      false,
    );
    assert.equal(
      createHomeContentSchema.safeParse({
        key: 'home.unknown',
        summary: 'Text',
      }).success,
      false,
    );
    assert.equal(
      updateHomeContentSchema.safeParse({
        key: 'home.partnership',
        version: 1,
      }).success,
      false,
    );
  });
});

class InMemorySiteContentStore implements SiteContentStore {
  partners: SiteContentRecord[] = [];
  partnerActions: string[] = [];
  async listPartners(publicOnly: boolean) {
    return this.partners.filter((r) => !publicOnly || r.status === 'published');
  }
  async writePartners({ action, now, plan }: PartnerWrite) {
    const patches = plan(this.partners);
    const results = patches.map(({ key, data }) => {
      const old = this.partners.find((r) => r.key === key);
      return {
        id: old?.id ?? crypto.randomUUID(),
        key,
        isStatistic: false,
        asOf: null,
        status: data.status ?? old?.status ?? 'draft',
        value: data.value ?? old?.value ?? {},
        isVerified: data.isVerified ?? old?.isVerified ?? false,
        publishedData: data.publishedData ?? old?.publishedData ?? null,
        publishedAt: action === 'published' ? now : (old?.publishedAt ?? null),
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
        version: (old?.version ?? 0) + 1,
      };
    });
    this.partners = [
      ...this.partners.filter(
        (r) => !results.some((item) => item.key === r.key),
      ),
      ...results,
    ];
    this.partnerActions.push(...results.map(() => action));
    return results;
  }

  contact: SiteContentRecord | null = null;
  contactActions: string[] = [];

  async getContact(publicOnly: boolean) {
    return publicOnly && this.contact?.status !== 'published'
      ? null
      : this.contact;
  }

  async writeContact({ target, action, changes, now }: ContactWrite) {
    const old = this.contact;
    if (target) {
      if (!old || old.id !== target.id || old.key !== 'contact.details')
        return null;
      checkVersion(old.version, target.version);
    } else if (old) return null;
    const patch = changes(old);
    this.contact = {
      id: firstStatisticId,
      key: 'contact.details',
      isStatistic: false,
      value: patch.value ?? old?.value ?? {},
      isVerified: patch.isVerified ?? old?.isVerified ?? false,
      asOf: null,
      status: patch.status ?? old?.status ?? 'draft',
      publishedAt: action === 'published' ? now : (old?.publishedAt ?? null),
      publishedData: patch.publishedData ?? old?.publishedData ?? null,
      version: (old?.version ?? 0) + 1,
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    };
    this.contactActions.push(action);
    return this.contact;
  }

  public statistics = new Map<string, SiteContentRecord>();
  private nextId = 0;
  private nextHomeId = 10;

  async listPublicStatistics(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter(
      (statistic) =>
        statistic.isStatistic &&
        statistic.status === 'published' &&
        statistic.isVerified,
    );
  }

  async listAdminStatistics(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter((statistic) => statistic.isStatistic);
  }

  async getAdminStatistic(id: string): Promise<SiteContentRecord | null> {
    return this.statistics.get(id) ?? null;
  }

  async createStatistic(input, _actorId, now): Promise<StatisticCreateResult> {
    if ([...this.statistics.values()].some((item) => item.key === input.key)) {
      return { kind: 'duplicate_key' };
    }
    const id = this.nextId++ === 0 ? firstStatisticId : secondStatisticId;
    const statistic = statisticRecord({
      id,
      key: input.key,
      value: {
        label: input.label,
        figure: input.figure,
        display_order: input.displayOrder,
      },
      isStatistic: true,
      isVerified: input.isVerified,
      asOf: input.asOf ? new Date(`${input.asOf}T00:00:00.000Z`) : null,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.statistics.set(id, statistic);
    return { kind: 'created', statistic };
  }

  async updateStatistic(id, input, _actorId, now): Promise<StatisticUpdateResult> {
    const current = this.statistics.get(id);
    if (!current) return { kind: 'not_found' };
    if (current.version !== input.version) return { kind: 'stale' };
    if (current.status === 'published' && input.isVerified === false) {
      return { kind: 'cannot_unverify_published' };
    }
    const statistic: SiteContentRecord = {
      ...current,
      value: {
        label:
          input.label ??
          (typeof current.value.label === 'string' ? current.value.label : ''),
        figure:
          input.figure ??
          (typeof current.value.figure === 'string' ? current.value.figure : ''),
        display_order: input.displayOrder ?? current.value.display_order ?? 0,
      },
      isVerified: input.isVerified ?? current.isVerified,
      asOf:
        input.asOf === undefined
          ? current.asOf
          : input.asOf === null
            ? null
            : new Date(`${input.asOf}T00:00:00.000Z`),
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, statistic);
    return { kind: 'updated', statistic };
  }

  async publishStatistic(
    id: string,
    _actorId: string,
    now: Date,
    version: number,
  ): Promise<StatisticLifecycleResult> {
    const current = this.statistics.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    if (!current.isVerified) return { kind: 'unverified' };
    const statistic: SiteContentRecord = {
      ...current,
      status: 'published',
      publishedData: {
        label: current.value.label,
        figure: current.value.figure,
        asOf: current.asOf?.toISOString().slice(0, 10) ?? null,
        isVerified: current.isVerified,
        displayOrder: current.value.display_order,
      },
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, statistic);
    return { kind: 'updated', statistic };
  }

  async hideStatistic(
    id: string,
    _actorId: string,
    now: Date,
    version: number,
  ): Promise<StatisticHideResult> {
    const current = this.statistics.get(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const statistic: SiteContentRecord = {
      ...current,
      status: 'hidden',
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, statistic);
    return { kind: 'updated', statistic };
  }

  async listPublicAboutSections(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter(
      (record) =>
        !record.isStatistic &&
        aboutSectionKeys.some((key) => key === record.key) &&
        record.status === 'published',
    );
  }

  async listAdminAboutSections(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter(
      (record) =>
        !record.isStatistic && aboutSectionKeys.some((key) => key === record.key),
    );
  }

  async getAdminAboutSection(id: string): Promise<SiteContentRecord | null> {
    const record = this.statistics.get(id);
    return record &&
      !record.isStatistic &&
      aboutSectionKeys.some((key) => key === record.key)
      ? record
      : null;
  }

  async createAboutSection(
    input,
    _actorId,
    now,
  ): Promise<AboutSectionCreateResult> {
    if ([...this.statistics.values()].some((item) => item.key === input.key)) {
      return { kind: 'duplicate_key' };
    }
    const statistic = statisticRecord({
      id: '4d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      key: input.key,
      value: { text: input.text, display_order: input.displayOrder },
      isStatistic: false,
      isVerified: false,
      asOf: null,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.statistics.set(statistic.id, statistic);
    return { kind: 'created', section: statistic };
  }

  async updateAboutSection(
    id,
    input,
    _actorId,
    now,
  ): Promise<AboutSectionUpdateResult> {
    const current = await this.getAdminAboutSection(id);
    if (!current) return { kind: 'not_found' };
    if (current.version !== input.version) return { kind: 'stale' };
    const section: SiteContentRecord = {
      ...current,
      value: {
        text: input.text ?? current.value.text,
        display_order: input.displayOrder ?? current.value.display_order ?? 0,
      },
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, section);
    return { kind: 'updated', section };
  }

  async publishAboutSection(
    id,
    _actorId,
    now, version: number): Promise<AboutSectionLifecycleResult> {
    const current = await this.getAdminAboutSection(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const section: SiteContentRecord = {
      ...current,
      status: 'published',
      publishedData: {
        text: current.value.text,
        displayOrder: current.value.display_order,
      },
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, section);
    return { kind: 'updated', section };
  }

  async hideAboutSection(
    id,
    _actorId,
    now, version: number): Promise<AboutSectionLifecycleResult> {
    const current = await this.getAdminAboutSection(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const section: SiteContentRecord = {
      ...current,
      status: 'hidden',
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, section);
    return { kind: 'updated', section };
  }

  async listPublicHomeContent(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter(
      (record) =>
        !record.isStatistic &&
        homeContentKeys.some((key) => key === record.key) &&
        record.status === 'published',
    );
  }

  async listAdminHomeContent(): Promise<SiteContentRecord[]> {
    return [...this.statistics.values()].filter(
      (record) =>
        !record.isStatistic && homeContentKeys.some((key) => key === record.key),
    );
  }

  async getAdminHomeContent(id: string): Promise<SiteContentRecord | null> {
    const record = this.statistics.get(id);
    return record &&
      !record.isStatistic &&
      homeContentKeys.some((key) => key === record.key)
      ? record
      : null;
  }

  async createHomeContent(
    input: Parameters<SiteContentStore['createHomeContent']>[0],
    _actorId: string,
    now: Date,
  ): Promise<HomeContentCreateResult> {
    if ([...this.statistics.values()].some((item) => item.key === input.key)) {
      return { kind: 'duplicate_key' };
    }
    const id = `5d5ef7e5-51df-4f78-ae60-bfd76b0e6b${String(this.nextHomeId++).padStart(2, '0')}`;
    const value =
      input.key === 'home.hero'
        ? { heading: input.heading, introduction: input.introduction }
        : { summary: input.summary };
    const content = statisticRecord({
      id,
      key: input.key,
      value,
      isStatistic: false,
      isVerified: false,
      asOf: null,
      status: 'draft',
      publishedData: null,
      publishedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    this.statistics.set(id, content);
    return { kind: 'created', content };
  }

  async updateHomeContent(
    id: string,
    input: Parameters<SiteContentStore['updateHomeContent']>[1],
    _actorId: string,
    now: Date,
  ): Promise<HomeContentUpdateResult> {
    const current = await this.getAdminHomeContent(id);
    if (!current) return { kind: 'not_found' };
    if (current.key !== input.key) return { kind: 'key_mismatch' };
    if (current.version !== input.version) return { kind: 'stale' };
    const value =
      input.key === 'home.hero'
        ? {
            heading: input.heading ?? current.value.heading,
            introduction: input.introduction ?? current.value.introduction,
          }
        : { summary: input.summary ?? current.value.summary };
    const content: SiteContentRecord = {
      ...current,
      value,
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, content);
    return { kind: 'updated', content };
  }

  async publishHomeContent(
    id: string,
    _actorId: string,
    now: Date,
    version: number,
  ): Promise<HomeContentLifecycleResult> {
    const current = await this.getAdminHomeContent(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const publishedData =
      current.key === 'home.hero'
        ? {
            heading: current.value.heading,
            introduction: current.value.introduction,
          }
        : { summary: current.value.summary };
    const content: SiteContentRecord = {
      ...current,
      status: 'published',
      publishedData,
      publishedAt: now,
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, content);
    return { kind: 'updated', content };
  }

  async hideHomeContent(
    id: string,
    _actorId: string,
    now: Date,
    version: number,
  ): Promise<HomeContentLifecycleResult> {
    const current = await this.getAdminHomeContent(id);
    if (!current) return { kind: 'not_found' };
    checkVersion(current.version, version);
    const content: SiteContentRecord = {
      ...current,
      status: 'hidden',
      updatedAt: now,
      version: current.version + 1,
    };
    this.statistics.set(id, content);
    return { kind: 'updated', content };
  }
}

function statisticRecord(
  overrides: Partial<SiteContentRecord> = {},
): SiteContentRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: firstStatisticId,
    key: 'statistic.confirmed',
    value: {
      label: 'Confirmed statistic',
      figure: 'Club-confirmed figure',
      display_order: 0,
    },
    isStatistic: true,
    isVerified: true,
    asOf: new Date('2025-12-01T00:00:00.000Z'),
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function aboutRecord(
  overrides: Partial<SiteContentRecord> = {},
): SiteContentRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: firstStatisticId,
    key: 'about.introduction',
    value: {
      text: 'Approved About text supplied by CSEC.',
      display_order: 0,
    },
    isStatistic: false,
    isVerified: false,
    asOf: null,
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function homeRecord(
  key: 'home.hero' | 'home.history' | 'home.partnership' = 'home.hero',
  overrides: Partial<SiteContentRecord> = {},
): SiteContentRecord {
  const now = new Date('2027-01-01T00:00:00.000Z');
  return {
    id: firstStatisticId,
    key,
    value:
      key === 'home.hero'
        ? {
            heading: 'Approved CSEC heading',
            introduction: 'Approved introduction supplied by CSEC.',
          }
        : { summary: 'Approved homepage content supplied by CSEC.' },
    isStatistic: false,
    isVerified: false,
    asOf: null,
    status: 'draft',
    publishedData: null,
    publishedAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Phase 4 statistic publishing service', () => {
  it('rejects duplicate statistic keys', async () => {
    const service = new SiteContentService(new InMemorySiteContentStore());
    const input = createStatisticSchema.parse(validStatistic);
    await service.createStatistic(input, actorId);
    await assert.rejects(
      service.createStatistic(input, actorId),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'DUPLICATE_STATISTIC_KEY' &&
        Boolean(error.fieldErrors?.key),
    );
  });

  it('returns verified published snapshots in order and preserves draft edits', async () => {
    const store = new InMemorySiteContentStore();
    store.statistics.set(
      firstStatisticId,
      statisticRecord({ value: { label: 'First', figure: 'Figure 1', display_order: 2 } }),
    );
    store.statistics.set(
      secondStatisticId,
      statisticRecord({
        id: secondStatisticId,
        key: 'statistic.second',
        value: { label: 'Second', figure: 'Figure 2', display_order: 1 },
        asOf: new Date('2025-11-01T00:00:00Z'),
      }),
    );
    store.statistics.set(
      '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      statisticRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        key: 'statistic.unverified',
        isVerified: false,
      }),
    );
    store.statistics.set(
      '3d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      statisticRecord({
        id: '3d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        key: 'statistic.hidden',
        status: 'hidden',
      }),
    );
    const service = new SiteContentService(store);
    await service.publishStatistic(firstStatisticId, actorId, 1);
    await service.publishStatistic(secondStatisticId, actorId, 1);
    await service.updateStatistic(
      firstStatisticId,
      {
        version: 2,
        label: 'Draft edit',
        displayOrder: 0,
      },
      actorId,
    );

    const publicStatistics = await service.listPublicStatistics();
    assert.deepEqual(publicStatistics.map((item) => item.label), ['Second', 'First']);
    assert.equal(publicStatistics[0]?.asOf, '2025-11-01');
    assert.equal(publicStatistics[1]?.asOf, '2025-12-01');
    assert.equal('status' in (publicStatistics[0] ?? {}), false);
    assert.equal((await service.getAdminStatistic(firstStatisticId)).label, 'Draft edit');
    assert.equal(await service.listAdminStatistics().then((items) => items.length), 4);
  });

  it('rejects unverified publishing, stale edits, and unverify until hidden', async () => {
    const store = new InMemorySiteContentStore();
    store.statistics.set(
      firstStatisticId,
      statisticRecord({ isVerified: false }),
    );
    const service = new SiteContentService(store);

    await assert.rejects(
      service.updateStatistic(
        firstStatisticId,
        { version: 0, label: 'Stale value' },
        actorId,
      ),
      (error: unknown) =>
        error instanceof AppError && error.code === 'STALE_STATISTIC',
    );
    await assert.rejects(
      service.publishStatistic(firstStatisticId, actorId, 1),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'UNVERIFIED_STATISTIC' &&
        Boolean(error.fieldErrors?.isVerified),
    );
    await service.updateStatistic(
      firstStatisticId,
      { version: 1, isVerified: true },
      actorId,
    );
    await service.publishStatistic(firstStatisticId, actorId, 2);
    await assert.rejects(
      service.updateStatistic(
        firstStatisticId,
        { version: 3, isVerified: false },
        actorId,
      ),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'PUBLISHED_STATISTIC_REQUIRES_VERIFICATION',
    );
    await service.hideStatistic(firstStatisticId, actorId, 3);
    await service.updateStatistic(
      firstStatisticId,
      { version: 4, isVerified: false },
      actorId,
    );
    assert.deepEqual(await service.listPublicStatistics(), []);
  });
});

describe('Phase 4 About content publishing service', () => {
  it('returns ordered published snapshots and keeps drafts private', async () => {
    const store = new InMemorySiteContentStore();
    store.statistics.set(
      firstStatisticId,
      aboutRecord({
        value: { text: 'Introduction text', display_order: 2 },
      }),
    );
    store.statistics.set(
      secondStatisticId,
      aboutRecord({
        id: secondStatisticId,
        key: 'about.mission',
        value: { text: 'Mission text', display_order: 1 },
      }),
    );
    store.statistics.set(
      '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
      aboutRecord({
        id: '2d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        key: 'about.vision',
        value: { text: '[Placeholder] Vision text', display_order: 0 },
        status: 'published',
        publishedData: {
          text: '[Placeholder] Vision text',
          displayOrder: 0,
        },
      }),
    );
    const service = new SiteContentService(store);
    await service.publishAboutSection(firstStatisticId, actorId, 1);
    await service.publishAboutSection(secondStatisticId, actorId, 1);
    await service.updateAboutSection(
      firstStatisticId,
      { version: 2, text: 'Unpublished introduction edit', displayOrder: 0 },
      actorId,
    );

    const sections = await service.listPublicAboutSections();
    assert.deepEqual(
      sections.map((section) => section.key),
      ['about.mission', 'about.introduction'],
    );
    assert.equal(sections[1]?.text, 'Introduction text');
    assert.equal((await service.getAdminAboutSection(firstStatisticId)).text, 'Unpublished introduction edit');
    assert.equal(await service.listAdminAboutSections().then((items) => items.length), 3);

    await service.hideAboutSection(secondStatisticId, actorId, 2);
    assert.deepEqual(
      (await service.listPublicAboutSections()).map((section) => section.key),
      ['about.introduction'],
    );
  });

  it('rejects stale edits and duplicate About section keys', async () => {
    const service = new SiteContentService(new InMemorySiteContentStore());
    const input = createAboutSectionSchema.parse(validAboutSection);
    await service.createAboutSection(input, actorId);
    await assert.rejects(
      service.createAboutSection(input, actorId),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'DUPLICATE_ABOUT_SECTION' &&
        Boolean(error.fieldErrors?.key),
    );
    await assert.rejects(
      service.updateAboutSection(
        '4d5ef7e5-51df-4f78-ae60-bfd76b0e6baf',
        { version: 0, text: 'Stale About text' },
        actorId,
      ),
      (error: unknown) =>
        error instanceof AppError && error.code === 'STALE_ABOUT_SECTION',
    );
  });

  it('prevents legacy placeholder text from being published', async () => {
    const store = new InMemorySiteContentStore();
    store.statistics.set(
      firstStatisticId,
      aboutRecord({
        value: {
          text: '[Placeholder] Older draft text',
          display_order: 0,
        },
      }),
    );
    const service = new SiteContentService(store);
    await assert.rejects(
      service.publishAboutSection(firstStatisticId, actorId, 1),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'PLACEHOLDER_ABOUT_CONTENT' &&
        Boolean(error.fieldErrors?.text),
    );
  });
});

describe('Phase 4 homepage content publishing service', () => {
  it('publishes approved copy snapshots and keeps later draft edits private', async () => {
    const service = new SiteContentService(new InMemorySiteContentStore());
    const created = await service.createHomeContent(
      createHomeContentSchema.parse({
        key: 'home.hero',
        heading: 'Approved CSEC heading',
        introduction: 'Approved introduction supplied by CSEC.',
      }),
      actorId,
    );
    const published = await service.publishHomeContent(created.id, actorId, 1);
    await service.updateHomeContent(
      created.id,
      {
        key: 'home.hero',
        introduction: 'A later draft introduction.',
        version: published.version,
      },
      actorId,
    );

    assert.deepEqual(await service.listPublicHomeContent(), [
      {
        id: created.id,
        key: 'home.hero',
        heading: 'Approved CSEC heading',
        introduction: 'Approved introduction supplied by CSEC.',
        summary: null,
      },
    ]);
    assert.equal(
      (await service.getAdminHomeContent(created.id)).introduction,
      'A later draft introduction.',
    );
    await service.hideHomeContent(created.id, actorId, 3);
    assert.deepEqual(await service.listPublicHomeContent(), []);
  });

  it('rejects duplicates, stale edits, and legacy placeholder publishing', async () => {
    const store = new InMemorySiteContentStore();
    store.statistics.set(
      firstStatisticId,
      homeRecord('home.hero', {
        value: {
          heading: '[Placeholder] Heading',
          introduction: 'Approved introduction.',
        },
      }),
    );
    const service = new SiteContentService(store);
    const input = createHomeContentSchema.parse({
      key: 'home.history',
      summary: 'Approved history supplied by CSEC.',
    });
    const created = await service.createHomeContent(input, actorId);
    await assert.rejects(
      service.createHomeContent(input, actorId),
      (error: unknown) =>
        error instanceof AppError && error.code === 'DUPLICATE_HOME_CONTENT',
    );
    await assert.rejects(
      service.updateHomeContent(
        created.id,
        { key: 'home.history', version: 0, summary: 'New history text.' },
        actorId,
      ),
      (error: unknown) =>
        error instanceof AppError && error.code === 'STALE_HOME_CONTENT',
    );
    await assert.rejects(
      service.publishHomeContent(firstStatisticId, actorId, 1),
      (error: unknown) =>
        error instanceof AppError &&
        error.code === 'VALIDATION_ERROR' &&
        Boolean(error.fieldErrors?.heading),
    );
  });
});

async function startSiteContentApi() {
    const store = new InMemorySiteContentStore();
    const service = new SiteContentService(store);
    const config: AppConfig = {
      nodeEnv: 'test',
      isProduction: false,
      port: 3000,
      corsAllowedOrigins: ['http://localhost:5173'],
      sessionCookieName: 'csec_session',
      sessionCookieSecure: false,
      sessionIdleMs: 30 * 60 * 1000,
      sessionAbsoluteMs: 8 * 60 * 60 * 1000,
      trustProxy: 0,
      loginMaxAttempts: 5,
      loginWindowMs: 15 * 60 * 1000,
      loginLockMs: 15 * 60 * 1000,
    };
    const requireAuth: RequestHandler = (request, _response, next) => {
      const role = request.get('X-Test-Role');
      if (role !== 'content_admin' && role !== 'super_admin') {
        next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
        return;
      }
      const now = new Date('2027-03-01T00:00:00.000Z');
      (request as AuthenticatedRequest).auth = {
        session: {
          id: '4e045c82-24b2-4f78-9a08-24fe29d019a6',
          userId: actorId,
          tokenHash: 'test-token-hash',
          createdAt: now,
          lastSeenAt: now,
          expiresAt: new Date('2027-03-01T08:00:00.000Z'),
          revokedAt: null,
        },
        user: {
          id: actorId,
          name: 'Test Content Admin',
          email: 'content@example.test',
          role,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
        csrfToken: 'statistic-csrf-token',
      };
      next();
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/site-content',
      createSiteContentRoutes({
        siteContentService: service,
        requireAuth,
        config,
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
          response.status(error.statusCode).json(errorPayload(error));
          return;
        }
        response.status(500).json({ code: 'INTERNAL_ERROR' });
      },
    );

    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const siteContentUrl = `http://127.0.0.1:${address.port}/api/v1/site-content`;
  return { store, server, siteContentUrl };
}

describe('Phase 4 statistic API route protection', () => {
  it('protects admin requests and reports unverified publication attempts', async () => {
    const { server, siteContentUrl } = await startSiteContentApi();
    const baseUrl = `${siteContentUrl}/statistics`;
    try {
      assert.equal((await fetch(`${baseUrl}/admin/list`)).status, 401);
      assert.equal((await fetch(`${siteContentUrl}/about/admin/list`)).status, 401);

      const noCsrf = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
        },
        body: JSON.stringify(validStatistic),
      });
      assert.equal(noCsrf.status, 403);

      const createResponse = await fetch(`${baseUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'statistic-csrf-token',
        },
        body: JSON.stringify({ ...validStatistic, isVerified: false, asOf: null }),
      });
      assert.equal(createResponse.status, 201);
      const created = (await createResponse.json()) as {
        statistic: { id: string };
      };
      const publishResponse = await fetch(
        `${baseUrl}/admin/${created.statistic.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ version: 1 }),
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'statistic-csrf-token',
          },
        },
      );
      assert.equal(publishResponse.status, 400);
      const body = (await publishResponse.json()) as {
        fieldErrors: Record<string, string[]>;
      };
      assert.ok(body.fieldErrors.isVerified);
      assert.ok(body.fieldErrors.asOf);
      assert.deepEqual(await fetch(baseUrl).then((response) => response.json()), {
        statistics: [],
      });

      const aboutWithoutCsrf = await fetch(`${siteContentUrl}/about/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
        },
        body: JSON.stringify(validAboutSection),
      });
      assert.equal(aboutWithoutCsrf.status, 403);

      const createAbout = await fetch(`${siteContentUrl}/about/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'statistic-csrf-token',
        },
        body: JSON.stringify(validAboutSection),
      });
      assert.equal(createAbout.status, 201);
      const aboutBody = (await createAbout.json()) as {
        section: { id: string };
      };
      const publishAbout = await fetch(
        `${siteContentUrl}/about/admin/${aboutBody.section.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ version: 1 }),
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'statistic-csrf-token',
          },
        },
      );
      assert.equal(publishAbout.status, 200);
      const publicAbout = (await fetch(`${siteContentUrl}/about`).then((response) =>
        response.json(),
      )) as { sections: Array<{ key: string; text: string }> };
      assert.deepEqual(publicAbout.sections, [
        {
          id: aboutBody.section.id,
          key: validAboutSection.key,
          title: 'Who we are',
          text: validAboutSection.text,
          displayOrder: validAboutSection.displayOrder,
        },
      ]);

      const homeUrl = `${siteContentUrl}/home`;
      assert.equal((await fetch(`${homeUrl}/admin/list`)).status, 401);
      const homeWithoutCsrf = await fetch(`${homeUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
        },
        body: JSON.stringify({
          key: 'home.hero',
          heading: 'Approved CSEC heading',
          introduction: 'Approved introduction supplied by CSEC.',
        }),
      });
      assert.equal(homeWithoutCsrf.status, 403);

      const createHome = await fetch(`${homeUrl}/admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'X-Test-Role': 'content_admin',
          'X-CSRF-Token': 'statistic-csrf-token',
        },
        body: JSON.stringify({
          key: 'home.hero',
          heading: 'Approved CSEC heading',
          introduction: 'Approved introduction supplied by CSEC.',
        }),
      });
      assert.equal(createHome.status, 201);
      const homeBody = (await createHome.json()) as {
        content: { id: string; version: number };
      };
      const publishHome = await fetch(
        `${homeUrl}/admin/${homeBody.content.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ version: 1 }),
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:5173',
            'X-Test-Role': 'content_admin',
            'X-CSRF-Token': 'statistic-csrf-token',
          },
        },
      );
      assert.equal(publishHome.status, 200);
      const publicHome = (await fetch(homeUrl).then((response) =>
        response.json(),
      )) as { contents: Array<{ key: string; heading: string | null }> };
      assert.deepEqual(publicHome.contents, [
        {
          id: homeBody.content.id,
          key: 'home.hero',
          heading: 'Approved CSEC heading',
          introduction: 'Approved introduction supplied by CSEC.',
          summary: null,
        },
      ]);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});

it('rejects publication of undated edits without replacing a valid public statistic', async () => {
  const store = new InMemorySiteContentStore();
  const service = new SiteContentService(store);
  store.statistics.set(firstStatisticId, statisticRecord({}));
  const live = await service.publishStatistic(firstStatisticId, actorId, 1);
  const before = await service.listPublicStatistics();
  assert.equal(before.length, 1);
  await service.updateStatistic(firstStatisticId, {version: live.version, asOf: null}, actorId);
  await assert.rejects(service.publishStatistic(firstStatisticId, actorId, 3),
    (error: unknown) => error instanceof AppError && Boolean(error.fieldErrors?.asOf));
  assert.deepEqual(await service.listPublicStatistics(), before);
});

it('omits undated or invalid legacy statistic snapshots without changing the records', async () => {
  const store = new InMemorySiteContentStore();
  const service = new SiteContentService(store);
  for (const asOf of [null, '2025-02-30']) {
    const legacy = statisticRecord({status: 'published', publishedData: {
      label: 'Label', figure: 'Test', displayOrder: 0, isVerified: true, asOf,
    }});
    store.statistics.set(firstStatisticId, legacy);
    assert.deepEqual(await service.listPublicStatistics(), []);
    assert.equal(store.statistics.get(firstStatisticId), legacy);
  }
});

async function contactApi(modulePath = '/contact') {
  const { server, siteContentUrl, store } = await startSiteContentApi();
  const call = async (
    path = '',
    method = 'GET',
    body?: unknown,
    role = 'content_admin',
    csrf = true,
    origin = 'http://localhost:5173',
  ) => {
    const response = await fetch(siteContentUrl + modulePath + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'X-Test-Role': role,
        ...(csrf ? { 'X-CSRF-Token': 'statistic-csrf-token' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, ...(await response.json()) };
  };
  return {
    call,
    store,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const contactFixture = {
  email: 'fixture@example.test',
  location: 'Test location',
  isVerified: true,
  evidenceNote: 'Internal only',
  socialLinks: [
    {
      id: firstStatisticId,
      label: 'Alpha',
      url: 'https://alpha.example.edu',
      displayOrder: 0,
      isVisible: true,
    },
    {
      id: secondStatisticId,
      label: 'Beta',
      url: 'https://beta.example.edu',
      displayOrder: 1,
      isVisible: true,
    },
    {
      id: actorId,
      label: 'Private',
      url: 'https://hidden.example.edu',
      displayOrder: 2,
      isVisible: false,
    },
  ],
};

it('AUTH-01 to 11: protect contact mutations, enforce roles, origin, CSRF, module and version', async (t) => {
  const { call, close } = await contactApi();
  t.after(close);
  assert.equal((await call('/admin', 'GET', undefined, '')).status, 401);
  assert.equal((await call('/admin', 'POST', contactFixture, '')).status, 401);
  assert.equal(
    (await call('/admin', 'POST', contactFixture, 'content_admin', false))
      .status,
    403,
  );
  assert.equal(
    (
      await call(
        '/admin',
        'POST',
        contactFixture,
        'super_admin',
        true,
        'https://bad.invalid',
      )
    ).status,
    403,
  );
  assert.equal((await call('/admin')).contact, null);
  const created = await call('/admin', 'POST', contactFixture);
  assert.equal(created.status, 201);
  assert.equal((await call('/admin', 'POST', contactFixture)).status, 409);
  const path = '/admin/' + created.contact.id;
  for (const action of ['/publish', '/hide']) {
    assert.equal(
      (
        await call('/admin/' + secondStatisticId + action, 'POST', {
          version: 1,
        })
      ).status,
      404,
    );
    for (const version of [undefined, 0, -1, '1', 1.1]) {
      assert.equal(
        (await call(path + action, 'POST', { version })).status,
        400,
      );
    }
  }
  assert.equal(
    (
      await call('/admin/' + secondStatisticId, 'PATCH', {
        ...contactFixture,
        version: 1,
      })
    ).status,
    404,
  );
  assert.equal(
    (await call(path + '/publish', 'POST', { version: 1 }, 'super_admin'))
      .status,
    200,
  );
  assert.equal(
    (await call(path + '/hide', 'POST', { version: 1 })).status,
    409,
  );
  assert.equal(
    (await call(path + '/publish', 'POST', { version: 1 })).status,
    409,
  );
  assert.equal((await call()).status, 200);
});

it('CT-01/02/08-18: preserve live contact through edits, renew verification and hide safely', async (t) => {
  const { call, store, close } = await contactApi();
  t.after(close);
  const { contact } = await call('/admin', 'POST', contactFixture);
  const path = '/admin/' + contact.id;
  const publish = (version: number) =>
    call(path + '/publish', 'POST', { version });
  assert.equal((await call()).status, 404);
  assert.equal((await publish(1)).status, 200);
  const live = await call();
  assert.deepEqual(live.contact, {
    email: contactFixture.email,
    location: contactFixture.location,
    socialLinks: contactFixture.socialLinks
      .slice(0, 2)
      .map(({ label, url }) => ({ label, url })),
  });
  const reordered = {
    ...contactFixture,
    socialLinks: contactFixture.socialLinks.map((link, i) => ({
      ...link,
      displayOrder: i < 2 ? 1 - i : i,
    })),
  };
  const saved = await call(path, 'PATCH', { ...reordered, version: 2 });
  assert.equal(saved.contact.isVerified, true);
  assert.equal(saved.contact.hasDraftChanges, true);
  assert.deepEqual(await call(), live);
  assert.equal((await publish(3)).status, 200);
  const sorted = await call();
  assert.equal(sorted.contact.socialLinks[0].label, 'Beta');
  const edited = {
    ...contactFixture,
    socialLinks: [{ ...contactFixture.socialLinks[0], label: 'Changed' }],
  };
  const changed = await call(path, 'PATCH', { ...edited, version: 4 });
  assert.equal(changed.contact.isVerified, false);
  assert.ok((await publish(5)).fieldErrors.isVerified);
  assert.deepEqual(await call(), sorted);
  assert.equal(
    (await call(path, 'PATCH', { ...edited, version: 4 })).status,
    409,
  );
  assert.equal(
    (await call(path, 'PATCH', { ...edited, version: 5 })).contact.isVerified,
    true,
  );
  assert.equal((await publish(6)).contact.hasDraftChanges, false);
  assert.equal((await call()).contact.socialLinks[0].label, 'Changed');
  assert.equal(
    (await call(path + '/hide', 'POST', { version: 7 })).status,
    200,
  );
  assert.equal((await call()).status, 404);
  assert.equal((await call('/admin')).contact.status, 'hidden');
  assert.equal(store.contactActions.length, 8);
  assert.ok(store.contact);
  store.contact.status = 'published';
  store.contact.publishedData = { email: 'broken' };
  assert.equal((await call()).status, 404);
});

it('AUTH-12: one competing contact edit succeeds and one conflicts, without a second audit', async (t) => {
  const { call, store, close } = await contactApi();
  t.after(close);
  const input = { ...contactFixture, socialLinks: [] };
  const { contact } = await call('/admin', 'POST', input);
  const path = '/admin/' + contact.id;
  assert.equal(
    (await call(path + '/publish', 'POST', { version: 1 })).status,
    200,
  );
  assert.deepEqual((await call()).contact.socialLinks, []);
  const results = await Promise.all(
    ['First edit', 'Second edit'].map((location) =>
      call(path, 'PATCH', { ...input, location, version: 2 }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const winner = results.find((r) => r.status === 200).contact;
  assert.equal(winner.isVerified, false);
  assert.equal(winner.version, 3);
  assert.deepEqual((await call('/admin')).contact, winner);
  assert.equal((await call()).contact.location, input.location);
  assert.deepEqual(store.contactActions, ['created', 'published', 'updated']);
});

it('CT-01/04/05: save a blank draft and return publication errors without creating a public copy', async (t) => {
  const { call, close, store } = await contactApi();
  t.after(close);
  const draft = {
    email: null,
    location: null,
    socialLinks: [],
    evidenceNote: null,
    isVerified: false,
  };
  const { contact } = await call('/admin', 'POST', draft);
  assert.equal(contact.status, 'draft');
  const path = '/admin/' + contact.id;
  const result = await call(path + '/publish', 'POST', { version: 1 });
  assert.equal(result.status, 400);
  assert.deepEqual(Object.keys(result.fieldErrors).sort(), ['email', 'isVerified', 'location']);
  const invalid = await call(path, 'PATCH', {
    ...draft, email: 'invalid', version: 1,
  });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.fieldErrors.email);
  assert.equal((await call()).status, 404);
  assert.deepEqual(store.contactActions, ['created']);
});

it('a changed email or visible link requires fresh approval, a private note does not', async (t) => {
  const { call, close } = await contactApi();
  t.after(close);
  const { contact } = await call('/admin', 'POST', contactFixture);
  const path = '/admin/' + contact.id;
  const edit = async (patch: Partial<typeof contactFixture>, version: number) =>
    (await call(path, 'PATCH', { ...contactFixture, ...patch, version })).contact;
  assert.equal((await edit({ evidenceNote: 'Reviewed' }, 1)).isVerified, true);
  assert.equal((await edit({ email: 'another@example.test' }, 2)).isVerified, false);
  assert.equal((await edit({}, 3)).isVerified, true);
  const socialLinks = contactFixture.socialLinks.map((link, i) =>
    i === 0 ? { ...link, isVisible: false } : link,
  );
  assert.equal((await edit({ socialLinks }, 4)).isVerified, false);
});

const partnerSample = {
  key: 'partner.workshop',
  title: 'Test title',
  description: 'Test description',
  isVerified: true,
  evidenceNote: 'Private test note',
};
type PartnerCall = Awaited<ReturnType<typeof contactApi>>['call'];
async function createPartner(call: PartnerCall, input: object = partnerSample) {
  const result = await call('/admin', 'POST', input);
  assert.equal(result.status, 201);
  return result.records[0];
}
it('PT-01?04: empty, private introduction, verification and public allowlist', async (t) => {
  const { call, close } = await contactApi('/partnerships');
  t.after(close);
  assert.deepEqual((await call()).offers, []);
  const input = {
    key: 'partner.introduction',
    text: 'Test intro',
    isVerified: false,
    evidenceNote: 'Private',
  };
  const row = await createPartner(call, input);
  assert.equal((await call()).introduction, null);
  const path = '/admin/' + row.id;
  assert.equal((await call(path)).record.text, input.text);
  assert.equal(
    (await call(path + '/publish', 'POST', { version: 1 })).status,
    400,
  );
  const edit = await call(path, 'PATCH', {
    draft: { ...input, isVerified: true },
    version: 1,
  });
  assert.equal(edit.records[0].version, 2);
  assert.equal(
    (await call(path + '/publish', 'POST', { version: 2 })).status,
    200,
  );
  assert.deepEqual(await call(), {
    status: 200,
    introduction: input.text,
    offers: [],
  });
  const changed = await call(path, 'PATCH', {
    version: 3,
    draft: { ...input, isVerified: true, text: 'Changed' },
  });
  assert.equal(changed.records[0].isVerified, false);
  assert.equal((await call()).introduction, input.text);
});
it('PT-05?09: stable identifiers, private edits, reverify, hide and republish', async (t) => {
  const { call, close } = await contactApi('/partnerships');
  t.after(close);
  const row = await createPartner(call);
  const path = '/admin/' + row.id;
  const publish = (version: number) =>
    call(path + '/publish', 'POST', { version });
  assert.equal((await publish(1)).status, 200);
  const draft = { ...partnerSample, title: 'Edited title' };
  const result = await call(path, 'PATCH', { draft, version: 2 });
  assert.equal(result.records[0].isVerified, false);
  assert.equal(result.records[0].hasDraftChanges, true);
  assert.equal((await publish(3)).status, 400);
  assert.deepEqual((await call()).offers, [
    {
      title: partnerSample.title,
      description: partnerSample.description,
      interest: 'workshop',
      displayOrder: 1,
    },
  ]);
  assert.equal(
    (await call(path + '/hide', 'POST', { version: 2 })).status,
    409,
  );
  assert.equal(
    (await call(path + '/hide', 'POST', { version: 3 })).status,
    200,
  );
  assert.deepEqual((await call()).offers, []);
  await call(path, 'PATCH', { draft, version: 4 });
  assert.equal((await publish(5)).status, 200);
  assert.equal((await call()).offers[0].interest, 'workshop');
  assert.equal((await call()).offers[0].title, draft.title);
});
it('PT-10?14: save order, stale batch, live snapshots only, hidden and private rows', async (t) => {
  const { call, close, store } = await contactApi('/partnerships');
  t.after(close);
  const items = [];
  for (const key of [
    'workshop',
    'mentorship',
    'internship',
    'recruitment',
    'collaboration',
    'sponsorship',
  ]) {
    const row = await createPartner(call, {
      ...partnerSample,
      key: 'partner.' + key,
    });
    const path = '/admin/' + row.id;
    let version = 1;
    if (items.length < 3) {
      assert.equal(
        (await call(path + '/publish', 'POST', { version })).status,
        200,
      );
      version++;
    }
    if (key === 'internship') {
      await call(path + '/hide', 'POST', { version });
      version++;
    }
    if (key === 'workshop') {
      await call(path, 'PATCH', {
        version,
        draft: { ...partnerSample, description: 'Private revision' },
      });
      version++;
    }
    items.unshift({ id: row.id, version, displayOrder: 6 - items.length });
  }
  const before = structuredClone(store.partners);
  const count = store.partnerActions.length;
  const stale = structuredClone(items);
  stale[5].version--;
  assert.equal(
    (await call('/admin/order', 'PATCH', { items: stale })).status,
    409,
  );
  assert.deepEqual(store.partners, before);
  assert.equal(store.partnerActions.length, count);
  const result = await call('/admin/order', 'PATCH', { items });
  assert.equal(result.records.length, 6);
  for (const item of items) item.version++;
  assert.equal(
    result.records.filter((r: { isVerified: boolean }) => r.isVerified).length,
    5,
  );
  assert.equal((await call()).offers[0].interest, 'workshop');
  assert.equal(
    (await call('/admin/order/publish', 'POST', { items: stale })).status,
    409,
  );
  assert.equal((await call()).offers[0].interest, 'workshop');
  const published = await call('/admin/order/publish', 'POST', { items });
  assert.equal(published.records.length, 2);
  assert.equal(store.partnerActions.length, count + 8);
  const live = (await call()).offers;
  assert.equal(live.length, 2);
  assert.equal(live[0].interest, 'mentorship');
  assert.equal(live[1].description, partnerSample.description);
});
it('PT-15?17: duplicate category, immutable keys, invalid order and malformed snapshots', async (t) => {
  const { call, close, store } = await contactApi('/partnerships');
  t.after(close);
  const row = await createPartner(call);
  assert.equal((await call('/admin', 'POST', partnerSample)).status, 409);
  for (const key of ['partner.other', 'contact.details', 'home.partnership'])
    assert.equal(
      (await call('/admin', 'POST', { ...partnerSample, key })).status,
      400,
    );
  assert.equal(
    (
      await call('/admin/' + row.id, 'PATCH', {
        version: 1,
        draft: { ...partnerSample, key: 'partner.mentorship' },
      })
    ).status,
    400,
  );
  const item = { id: row.id, displayOrder: 1, version: 1 };
  for (const items of [
    [],
    [item, { ...item, displayOrder: 2 }],
    [{ ...item, displayOrder: 0 }],
    [{ ...item, displayOrder: 2 }],
  ])
    assert.equal((await call('/admin/order', 'PATCH', { items })).status, 400);
  store.partners[0].status = 'published';
  store.partners[0].publishedData = { ...partnerSample, displayOrder: 1 };
  assert.deepEqual((await call()).offers, []);
});
it('PT-18: production content services do not import placeholders', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const dir = new URL('../../frontend/src/services/', import.meta.url);
  for (const file of await readdir(dir))
    if (file.endsWith('.ts'))
      assert.doesNotMatch(
        await readFile(new URL(file, dir), 'utf8'),
        /data\/placeholders/,
      );
});
it('AUTH-01?12: partnership routes, module isolation and competing saves', async (t) => {
  const { call, close, store } = await contactApi('/partnerships');
  t.after(close);
  for (const [path, method] of [
    ['', 'GET'],
    ['/id', 'GET'],
    ['', 'POST'],
    ['/id', 'PATCH'],
    ['/id/publish', 'POST'],
    ['/id/hide', 'POST'],
    ['/order', 'PATCH'],
    ['/order/publish', 'POST'],
  ]) {
    assert.equal(
      (await call('/admin' + path, method, undefined, '')).status,
      401,
    );
    if (method !== 'GET')
      assert.equal(
        (await call('/admin' + path, method, {}, 'content_admin', false))
          .status,
        403,
      );
  }
  assert.equal(
    (
      await call(
        '/admin',
        'POST',
        partnerSample,
        'content_admin',
        true,
        'https://invalid.test',
      )
    ).status,
    403,
  );
  assert.equal(
    (await call('/admin', 'GET', undefined, 'super_admin')).status,
    200,
  );
  const row = await createPartner(call);
  const patch = { version: 1, draft: partnerSample };
  assert.equal(
    (await call('/admin/' + firstStatisticId, 'PATCH', patch)).status,
    404,
  );
  const results = await Promise.all(
    [1, 2].map(() => call('/admin/' + row.id, 'PATCH', patch)),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(store.partnerActions.length, 2);
});


it('Publishing copy keeps pending order private and rejects stale versions', async (t) => {
  const { call, close } = await contactApi('/partnerships');
  t.after(close);
  const a = await createPartner(call);
  const b = await createPartner(call, {
    ...partnerSample,
    key: 'partner.mentorship',
  });
  for (const row of [a, b])
    assert.equal(
      (await call('/admin/' + row.id + '/publish', 'POST', { version: 1 }))
        .status,
      200,
    );
  const items = [b, a].map((row, i) => ({
    id: row.id,
    version: 2,
    displayOrder: i + 1,
  }));
  assert.equal((await call('/admin/order', 'PATCH', { items })).status, 200);
  const path = '/admin/' + a.id + '/publish';
  assert.equal((await call(path, 'POST', { version: 2 })).status, 409);
  assert.equal((await call(path, 'POST', { version: 3 })).status, 200);
  assert.equal((await call()).offers[0].interest, 'workshop');
});
it('Reject blank publication, invalid versions and introduction in order', async (t) => {
  const { call, close } = await contactApi('/partnerships');
  t.after(close);
  const intro = await createPartner(call, {
    key: 'partner.introduction',
    text: '',
    isVerified: true,
    evidenceNote: null,
  });
  const a = await createPartner(call, { ...partnerSample, title: ' ' });
  for (const row of [intro, a]) {
    for (const version of [0, 1, 1.5])
      assert.equal(
        (await call('/admin/' + row.id + '/publish', 'POST', { version }))
          .status,
        400,
      );
  }
  assert.equal(
    (
      await call('/admin/order', 'PATCH', {
        items: [{ id: intro.id, version: 1, displayOrder: 1 }],
      })
    ).status,
    404,
  );
  assert.deepEqual((await call()).offers, []);
});
