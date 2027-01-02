import { Partnerships } from './partnership.service.js';
import {
  contactDraftSchema,
  publicContactSchema,
  validateContactPublication,
  type ContactDraft,
} from '../../validators/siteContent.validators.js';
import type {
  AdminContactView,
  PublicContactView,
} from '../../types/siteContent.js';

import { publicationDate, validateStatisticPublication } from '../../validators/siteContent.validators.js';
import { checkVersion } from '../../validators/contentLifecycle.validators.js';
import type {
  CreateStatisticInput,
  UpdateStatisticInput,
  CreateAboutSectionInput,
  UpdateAboutSectionInput,
  CreateHomeContentInput,
  UpdateHomeContentInput,
} from '../../validators/siteContent.validators.js';
import {
  aboutSectionKeys,
  homeContentKeys,
} from '../../validators/siteContent.validators.js';
import type {
  AdminAboutSectionView,
  AdminHomeContentView,
  AdminStatisticView,
  AboutSectionKey,
  HomeContentKey,
  PublicAboutSectionView,
  PublicHomeContentView,
  PublicStatisticView,
} from '../../types/siteContent.js';
import { AppError } from '../../utils/errors.js';
import type {
  SiteContentRecord,
  SiteContentStore,
} from './siteContent.store.js';

function valueText(record: SiteContentRecord, field: string): string | null {
  const value = record.value[field];
  return typeof value === 'string' ? value : null;
}

function snapshotText(
  snapshot: Record<string, unknown>,
  field: string,
): string | null {
  const value = snapshot[field];
  return typeof value === 'string' ? value : null;
}

function recordDisplayOrder(record: SiteContentRecord): number {
  const value = record.value.display_order;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function snapshotDisplayOrder(snapshot: Record<string, unknown>): number | null {
  const value = snapshot.displayOrder;
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

function adminView(record: SiteContentRecord): AdminStatisticView {
  const label = valueText(record, 'label');
  const figure = valueText(record, 'figure');
  if (label === null || figure === null) {
    throw new AppError(
      500,
      'INVALID_STATISTIC_RECORD',
      'Stored statistic content is incomplete.',
    );
  }
  return {
    id: record.id,
    key: record.key,
    label,
    figure,
    asOf: record.asOf?.toISOString().slice(0, 10) ?? null,
    displayOrder: recordDisplayOrder(record),
    isVerified: record.isVerified,
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    version: record.version,
  };
}

function publicView(record: SiteContentRecord): PublicStatisticView | null {
  if (record.status !== 'published' || !record.isVerified) return null;
  const snapshot = record.publishedData;
  if (!snapshot || snapshot.isVerified !== true) return null;
  const label = snapshotText(snapshot, 'label');
  const figure = snapshotText(snapshot, 'figure');
  const displayOrder = snapshotDisplayOrder(snapshot);
  if (label === null || figure === null || displayOrder === null) return null;
  const date = publicationDate.safeParse(snapshot.asOf);
  if (!date.success) return null;
  return {
    id: record.id,
    key: record.key,
    label,
    figure,
    asOf: date.data,
    displayOrder,
  };
}

function unverifiedStatisticError(): AppError {
  return new AppError(
    400,
    'UNVERIFIED_STATISTIC',
    'Verify the statistic before publishing it.',
    {
      fieldErrors: {
        isVerified: ['Confirm this statistic is accurate before publishing.'],
      },
    },
  );
}

const aboutSectionTitles: Record<AboutSectionKey, string> = {
  'about.introduction': 'Who we are',
  'about.mission': 'Mission',
  'about.vision': 'Vision',
};

function aboutSectionKey(record: SiteContentRecord): AboutSectionKey | null {
  return aboutSectionKeys.find((key) => key === record.key) ?? null;
}

function adminAboutView(record: SiteContentRecord): AdminAboutSectionView {
  const key = aboutSectionKey(record);
  const text = valueText(record, 'text');
  if (!key || text === null) {
    throw new AppError(
      500,
      'INVALID_ABOUT_CONTENT',
      'Stored About content is incomplete.',
    );
  }
  return {
    id: record.id,
    key,
    title: aboutSectionTitles[key],
    text,
    displayOrder: recordDisplayOrder(record),
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    version: record.version,
  };
}

function publicAboutView(
  record: SiteContentRecord,
): PublicAboutSectionView | null {
  if (record.status !== 'published') return null;
  const key = aboutSectionKey(record);
  const snapshot = record.publishedData;
  const text = snapshot ? snapshotText(snapshot, 'text') : null;
  const order = snapshot ? snapshotDisplayOrder(snapshot) : null;
  if (
    !key ||
    text === null ||
    text.trim().startsWith('[Placeholder]') ||
    order === null
  ) {
    return null;
  }
  return {
    id: record.id,
    key,
    title: aboutSectionTitles[key],
    text,
    displayOrder: order,
  };
}

function validateAboutSectionForPublish(section: SiteContentRecord): void {
  const text = valueText(section, 'text');
  if (text === null || !text.trim()) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Complete the About section before publishing.',
      { fieldErrors: { text: ['Text is required before publishing.'] } },
    );
  }
  if (text.trim().startsWith('[Placeholder]')) {
    throw new AppError(
      400,
      'PLACEHOLDER_ABOUT_CONTENT',
      'Replace placeholder wording before publishing.',
      { fieldErrors: { text: ['Use CSEC-approved text before publishing.'] } },
    );
  }
}

const homeContentTitles: Record<HomeContentKey, string> = {
  'home.hero': 'Homepage introduction',
  'home.history': 'Homepage history',
  'home.partnership': 'Partnership invitation',
};

function homeContentKey(record: SiteContentRecord): HomeContentKey | null {
  return homeContentKeys.find((key) => key === record.key) ?? null;
}

function adminHomeView(record: SiteContentRecord): AdminHomeContentView {
  const key = homeContentKey(record);
  if (!key) {
    throw new AppError(
      500,
      'INVALID_HOME_CONTENT',
      'Stored homepage content has an invalid key.',
    );
  }
  const heading = valueText(record, 'heading');
  const introduction = valueText(record, 'introduction');
  const summary = valueText(record, 'summary');
  if (
    (key === 'home.hero' && (heading === null || introduction === null)) ||
    (key !== 'home.hero' && summary === null)
  ) {
    throw new AppError(
      500,
      'INVALID_HOME_CONTENT',
      'Stored homepage content is incomplete.',
    );
  }
  return {
    id: record.id,
    key,
    title: homeContentTitles[key],
    heading: key === 'home.hero' ? heading : null,
    introduction: key === 'home.hero' ? introduction : null,
    summary: key === 'home.hero' ? null : summary,
    status: record.status,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    version: record.version,
  };
}

function publicHomeView(record: SiteContentRecord): PublicHomeContentView | null {
  if (record.status !== 'published') return null;
  const key = homeContentKey(record);
  const snapshot = record.publishedData;
  if (!key || !snapshot) return null;
  if (key === 'home.hero') {
    const heading = snapshotText(snapshot, 'heading');
    const introduction = snapshotText(snapshot, 'introduction');
    if (
      heading === null ||
      introduction === null ||
      heading.startsWith('[Placeholder]') ||
      introduction.startsWith('[Placeholder]')
    ) {
      return null;
    }
    return {
      id: record.id,
      key,
      heading,
      introduction,
      summary: null,
    };
  }
  const summary = snapshotText(snapshot, 'summary');
  if (summary === null || summary.startsWith('[Placeholder]')) return null;
  return {
    id: record.id,
    key,
    heading: null,
    introduction: null,
    summary,
  };
}

function validateHomeContentForPublish(content: SiteContentRecord): void {
  const key = homeContentKey(content);
  if (!key) {
    throw new AppError(
      400,
      'INVALID_HOME_CONTENT',
      'This is not a supported homepage item.',
    );
  }
  const fields: Array<[string, string | null]> =
    key === 'home.hero'
      ? [
          ['heading', valueText(content, 'heading')],
          ['introduction', valueText(content, 'introduction')],
        ]
      : [['summary', valueText(content, 'summary')]];
  const fieldErrors: Record<string, string[]> = {};
  for (const [field, value] of fields) {
    if (value === null || !value.trim()) {
      fieldErrors[field] = ['Content is required before publishing.'];
    } else if (value.trim().startsWith('[Placeholder]')) {
      fieldErrors[field] = ['Replace placeholder wording before publishing.'];
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Replace incomplete or placeholder homepage content before publishing.',
      { fieldErrors },
    );
  }
}

function contactDraft(row: SiteContentRecord): ContactDraft {
  const { email, location, social_links, evidence_note } = row.value;
  const result = contactDraftSchema.safeParse({
    email,
    location,
    evidenceNote: evidence_note ?? null,
    isVerified: row.isVerified,
    socialLinks: Array.isArray(social_links)
      ? social_links.map((link) => ({
          id: link?.id,
          label: link?.label,
          url: link?.url,
          displayOrder: link?.display_order,
          isVisible: link?.is_visible,
        }))
      : null,
  });
  if (!result.success)
    throw new AppError(
      409,
      'INVALID_CONTACT',
      'The saved contact data needs review.',
    );
  result.data.socialLinks.sort((a, b) => a.displayOrder - b.displayOrder);
  return result.data;
}

function publicFields(input: ContactDraft) {
  return {
    email: input.email,
    location: input.location,
    socialLinks: input.socialLinks
      .filter((link) => link.isVisible)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(({ label, url }) => ({ label, url })),
  };
}

// IDs, hidden links, private notes and display positions do not change public facts.
function contactFacts(draft: ContactDraft) {
  const fields = publicFields(draft);
  return JSON.stringify([
    fields.email,
    fields.location,
    fields.socialLinks.map((link) => JSON.stringify(link)).sort(),
  ]);
}

function contactValues(input: ContactDraft, current: SiteContentRecord | null) {
  const changed =
    current?.isVerified &&
    contactFacts(contactDraft(current)) !== contactFacts(input);
  return {
    isVerified: changed ? false : input.isVerified,
    value: {
      email: input.email,
      location: input.location,
      evidence_note: input.evidenceNote,
      social_links: input.socialLinks.map((link) => ({
        id: link.id,
        label: link.label,
        url: link.url,
        display_order: link.displayOrder,
        is_visible: link.isVisible,
      })),
    },
  };
}

function adminContact(row: SiteContentRecord): AdminContactView {
  const draft = contactDraft(row);
  const snapshot = publicContactSchema.safeParse(row.publishedData);
  return {
    ...draft,
    id: row.id,
    version: row.version,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    hasDraftChanges:
      row.status === 'published' &&
      (!draft.isVerified ||
        !snapshot.success ||
        JSON.stringify(publicFields(draft)) !== JSON.stringify(snapshot.data)),
  };
}

function missingContact() {
  return new AppError(
    404,
    'CONTACT_NOT_FOUND',
    'Contact information is unavailable.',
  );
}

export class SiteContentService {
  constructor(
    private readonly store: SiteContentStore,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  get partnerships() { return new Partnerships(this.store, this.clock); }

  async getPublicContact(): Promise<PublicContactView> {
    const row = await this.store.getContact(true);
    const snapshot = publicContactSchema.safeParse(row?.publishedData);
    // The verification flag belongs to the working draft. Only verified copies reach publishedData.
    if (row?.status !== 'published' || !snapshot.success)
      throw missingContact();
    return snapshot.data;
  }

  async getAdminContact(): Promise<AdminContactView | null> {
    const row = await this.store.getContact(false);
    return row ? adminContact(row) : null;
  }

  async saveContact(
    input: ContactDraft,
    actorId: string,
    target?: { id: string; version: number },
  ) {
    const row = await this.store.writeContact({
      action: target ? 'updated' : 'created',
      actorId,
      now: this.clock(),
      target,
      changes: (current) => contactValues(input, current),
    });
    if (!row) {
      if (target) throw missingContact();
      throw new AppError(
        409,
        'CONTACT_EXISTS',
        'Contact information already exists. Reload before editing.',
      );
    }
    return adminContact(row);
  }

  async changeContactStatus(
    action: 'published' | 'hidden',
    id: string,
    actorId: string,
    version: number,
  ) {
    const row = await this.store.writeContact({
      action,
      actorId,
      now: this.clock(),
      target: { id, version },
      changes: (current) => {
        if (!current) throw missingContact();
        if (action === 'hidden') return { status: 'hidden' };
        const draft = contactDraft(current);
        validateContactPublication(draft);
        return {
          status: 'published',
          publishedData: publicContactSchema.parse(publicFields(draft)),
        };
      },
    });
    if (!row) throw missingContact();
    return adminContact(row);
  }

  async listPublicStatistics(): Promise<PublicStatisticView[]> {
    return (await this.store.listPublicStatistics())
      .map(publicView)
      .filter((statistic): statistic is PublicStatisticView => statistic !== null)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.key.localeCompare(b.key),
      );
  }

  async listAdminStatistics(): Promise<AdminStatisticView[]> {
    return (await this.store.listAdminStatistics())
      .map(adminView)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.key.localeCompare(b.key),
      );
  }

  async getAdminStatistic(id: string): Promise<AdminStatisticView> {
    const statistic = await this.store.getAdminStatistic(id);
    if (!statistic) {
      throw new AppError(404, 'STATISTIC_NOT_FOUND', 'Statistic not found.');
    }
    return adminView(statistic);
  }

  async createStatistic(
    input: CreateStatisticInput,
    actorId: string,
  ): Promise<AdminStatisticView> {
    const result = await this.store.createStatistic(input, actorId, this.clock());
    if (result.kind === 'duplicate_key') {
      throw new AppError(
        409,
        'DUPLICATE_STATISTIC_KEY',
        'A statistic with this key already exists.',
        { fieldErrors: { key: ['Choose a unique statistic key.'] } },
      );
    }
    return adminView(result.statistic);
  }

  async updateStatistic(
    id: string,
    input: UpdateStatisticInput,
    actorId: string,
  ): Promise<AdminStatisticView> {
    const result = await this.store.updateStatistic(
      id,
      input,
      actorId,
      this.clock(),
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'STATISTIC_NOT_FOUND', 'Statistic not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_STATISTIC',
        'This statistic changed after you opened it. Reload it before saving again.',
      );
    }
    if (result.kind === 'cannot_unverify_published') {
      throw new AppError(
        409,
        'PUBLISHED_STATISTIC_REQUIRES_VERIFICATION',
        'Hide the statistic before removing its verified status.',
        {
          fieldErrors: {
            isVerified: ['Hide this statistic before changing its verified status.'],
          },
        },
      );
    }
    return adminView(result.statistic);
  }

  async publishStatistic(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminStatisticView> {
    const current = await this.store.getAdminStatistic(id);
    if (!current) {
      throw new AppError(404, 'STATISTIC_NOT_FOUND', 'Statistic not found.');
    }
    checkVersion(current.version, version);
    validateStatisticPublication(current);
    const result = await this.store.publishStatistic(id, actorId, this.clock(), version);
    switch (result.kind) {
      case 'not_found':
        throw new AppError(404, 'STATISTIC_NOT_FOUND', 'Statistic not found.');
      case 'unverified':
        throw unverifiedStatisticError();
      case 'updated':
        return adminView(result.statistic);
    }
  }

  async hideStatistic(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminStatisticView> {
    const result = await this.store.hideStatistic(id, actorId, this.clock(), version);
    if (result.kind === 'not_found') {
      throw new AppError(404, 'STATISTIC_NOT_FOUND', 'Statistic not found.');
    }
    return adminView(result.statistic);
  }

  async listPublicAboutSections(): Promise<PublicAboutSectionView[]> {
    return (await this.store.listPublicAboutSections())
      .map(publicAboutView)
      .filter(
        (section): section is PublicAboutSectionView => section !== null,
      )
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.key.localeCompare(b.key),
      );
  }

  async listAdminAboutSections(): Promise<AdminAboutSectionView[]> {
    return (await this.store.listAdminAboutSections())
      .map(adminAboutView)
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder || a.key.localeCompare(b.key),
      );
  }

  async getAdminAboutSection(id: string): Promise<AdminAboutSectionView> {
    const section = await this.store.getAdminAboutSection(id);
    if (!section) {
      throw new AppError(404, 'ABOUT_SECTION_NOT_FOUND', 'About section not found.');
    }
    return adminAboutView(section);
  }

  async createAboutSection(
    input: CreateAboutSectionInput,
    actorId: string,
  ): Promise<AdminAboutSectionView> {
    const result = await this.store.createAboutSection(
      input,
      actorId,
      this.clock(),
    );
    if (result.kind === 'duplicate_key') {
      throw new AppError(
        409,
        'DUPLICATE_ABOUT_SECTION',
        'This About section already exists.',
        { fieldErrors: { key: ['Edit the existing section instead.'] } },
      );
    }
    return adminAboutView(result.section);
  }

  async updateAboutSection(
    id: string,
    input: UpdateAboutSectionInput,
    actorId: string,
  ): Promise<AdminAboutSectionView> {
    const result = await this.store.updateAboutSection(
      id,
      input,
      actorId,
      this.clock(),
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ABOUT_SECTION_NOT_FOUND', 'About section not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_ABOUT_SECTION',
        'This About section changed after you opened it. Reload it before saving again.',
      );
    }
    return adminAboutView(result.section);
  }

  async publishAboutSection(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminAboutSectionView> {
    const current = await this.store.getAdminAboutSection(id);
    if (!current) {
      throw new AppError(404, 'ABOUT_SECTION_NOT_FOUND', 'About section not found.');
    }
    checkVersion(current.version, version);
    validateAboutSectionForPublish(current);
    const result = await this.store.publishAboutSection(
      id,
      actorId,
      this.clock(),
      version,
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ABOUT_SECTION_NOT_FOUND', 'About section not found.');
    }
    return adminAboutView(result.section);
  }

  async hideAboutSection(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminAboutSectionView> {
    const result = await this.store.hideAboutSection(
      id,
      actorId,
      this.clock(),
      version,
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'ABOUT_SECTION_NOT_FOUND', 'About section not found.');
    }
    return adminAboutView(result.section);
  }

  async listPublicHomeContent(): Promise<PublicHomeContentView[]> {
    return (await this.store.listPublicHomeContent())
      .map(publicHomeView)
      .filter((content): content is PublicHomeContentView => content !== null)
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  async listAdminHomeContent(): Promise<AdminHomeContentView[]> {
    return (await this.store.listAdminHomeContent())
      .map(adminHomeView)
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  async getAdminHomeContent(id: string): Promise<AdminHomeContentView> {
    const content = await this.store.getAdminHomeContent(id);
    if (!content) {
      throw new AppError(404, 'HOME_CONTENT_NOT_FOUND', 'Homepage content not found.');
    }
    return adminHomeView(content);
  }

  async createHomeContent(
    input: CreateHomeContentInput,
    actorId: string,
  ): Promise<AdminHomeContentView> {
    const result = await this.store.createHomeContent(
      input,
      actorId,
      this.clock(),
    );
    if (result.kind === 'duplicate_key') {
      throw new AppError(
        409,
        'DUPLICATE_HOME_CONTENT',
        'This homepage content item already exists.',
        { fieldErrors: { key: ['Edit the existing item instead.'] } },
      );
    }
    return adminHomeView(result.content);
  }

  async updateHomeContent(
    id: string,
    input: UpdateHomeContentInput,
    actorId: string,
  ): Promise<AdminHomeContentView> {
    const result = await this.store.updateHomeContent(
      id,
      input,
      actorId,
      this.clock(),
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'HOME_CONTENT_NOT_FOUND', 'Homepage content not found.');
    }
    if (result.kind === 'stale') {
      throw new AppError(
        409,
        'STALE_HOME_CONTENT',
        'This homepage content changed after you opened it. Reload before saving.',
      );
    }
    if (result.kind === 'key_mismatch') {
      throw new AppError(
        400,
        'HOME_CONTENT_KEY_MISMATCH',
        'The homepage content key cannot be changed.',
        { fieldErrors: { key: ['Reload this item and keep its original key.'] } },
      );
    }
    return adminHomeView(result.content);
  }

  async publishHomeContent(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminHomeContentView> {
    const current = await this.store.getAdminHomeContent(id);
    if (!current) {
      throw new AppError(404, 'HOME_CONTENT_NOT_FOUND', 'Homepage content not found.');
    }
    checkVersion(current.version, version);
    validateHomeContentForPublish(current);
    const result = await this.store.publishHomeContent(
      id,
      actorId,
      this.clock(),
      version,
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'HOME_CONTENT_NOT_FOUND', 'Homepage content not found.');
    }
    return adminHomeView(result.content);
  }

  async hideHomeContent(
    id: string,
    actorId: string,
    version: number,
  ): Promise<AdminHomeContentView> {
    const result = await this.store.hideHomeContent(
      id,
      actorId,
      this.clock(),
      version,
    );
    if (result.kind === 'not_found') {
      throw new AppError(404, 'HOME_CONTENT_NOT_FOUND', 'Homepage content not found.');
    }
    return adminHomeView(result.content);
  }
}
