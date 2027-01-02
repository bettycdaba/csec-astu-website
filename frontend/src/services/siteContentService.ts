import type {AdminPartner,PartnerView} from '../types/content';
import type {
  AdminContact, ContactDraft, ContactView,
  AboutSectionKey,
  AboutSectionView,
  AdminHomeContentView,
  AdminAboutSectionView,
  AdminStatisticView,
  HomeContentView,
  StatisticView,
} from '../types/content';
import { requestAuthenticatedJson } from './authService';

export type AdminStatisticInput = {
  key: string;
  label: string;
  figure: string;
  asOf: string | null;
  isVerified: boolean;
  displayOrder: number;
};

export type AdminAboutSectionInput = {
  key: AboutSectionKey;
  text: string;
  displayOrder: number;
};

export type AdminHomeContentInput =
  | {
      key: 'home.hero';
      heading: string;
      introduction: string;
    }
  | {
      key: 'home.history' | 'home.partnership';
      summary: string;
    };

type StatisticResponse = {
  id: string;
  key: string;
  label: string;
  figure: string;
  asOf: string | null;
  displayOrder: number;
};

type AdminStatisticResponse = StatisticResponse & {
  isVerified: boolean;
  status: AdminStatisticView['status'];
  publishedAt: string | null;
  version: number;
};

type AboutSectionResponse = {
  id: string;
  key: AboutSectionKey;
  title: string;
  text: string;
  displayOrder: number;
};

type AdminAboutSectionResponse = AboutSectionResponse & {
  status: AdminAboutSectionView['status'];
  publishedAt: string | null;
  version: number;
};

type HomeContentResponse = HomeContentView;

type AdminHomeContentResponse = HomeContentResponse & {
  title: string;
  status: AdminHomeContentView['status'];
  publishedAt: string | null;
  version: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

function toStatisticView(statistic: StatisticResponse): StatisticView {
  return {
    id: statistic.id,
    key: statistic.key,
    label: statistic.label,
    figure: statistic.figure,
    as_of: statistic.asOf,
  };
}

function toAdminStatisticView(
  statistic: AdminStatisticResponse,
): AdminStatisticView {
  return {
    ...toStatisticView(statistic),
    is_verified: statistic.isVerified,
    display_order: statistic.displayOrder,
    status: statistic.status,
    published_at: statistic.publishedAt,
    version: statistic.version,
  };
}

function toAboutSectionView(
  section: AboutSectionResponse,
): AboutSectionView {
  return {
    id: section.id,
    key: section.key,
    title: section.title,
    text: section.text,
    display_order: section.displayOrder,
  };
}

function toAdminAboutSectionView(
  section: AdminAboutSectionResponse,
): AdminAboutSectionView {
  return {
    ...toAboutSectionView(section),
    status: section.status,
    published_at: section.publishedAt,
    version: section.version,
  };
}

function toAdminHomeContentView(
  content: AdminHomeContentResponse,
): AdminHomeContentView {
  const { publishedAt, ...fields } = content;
  return {
    ...fields,
    published_at: publishedAt,
  };
}

async function fetchPublicJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Could not reach the site content service.');
  }
  if (!response.ok) {
    throw new Error(`The site content service returned HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

export async function getPublicStatistics(): Promise<StatisticView[]> {
  const data = await fetchPublicJson<{ statistics: StatisticResponse[] }>(
    '/site-content/statistics',
  );
  return data.statistics.map(toStatisticView);
}

export async function getPublicAboutSections(): Promise<AboutSectionView[]> {
  const data = await fetchPublicJson<{ sections: AboutSectionResponse[] }>(
    '/site-content/about',
  );
  return data.sections.map(toAboutSectionView);
}

export async function getPublicHomeContent(): Promise<HomeContentView[]> {
  const data = await fetchPublicJson<{ contents: HomeContentResponse[] }>(
    '/site-content/home',
  );
  return data.contents;
}

export async function listAdminStatistics(): Promise<AdminStatisticView[]> {
  const data = await requestAuthenticatedJson<{
    statistics: AdminStatisticResponse[];
  }>('/site-content/statistics/admin/list');
  return data.statistics.map(toAdminStatisticView);
}

export async function getAdminStatistic(
  id: string,
): Promise<AdminStatisticView> {
  const data = await requestAuthenticatedJson<{
    statistic: AdminStatisticResponse;
  }>(`/site-content/statistics/admin/${encodeURIComponent(id)}`);
  return toAdminStatisticView(data.statistic);
}

export async function createAdminStatistic(
  input: AdminStatisticInput,
): Promise<AdminStatisticView> {
  const data = await requestAuthenticatedJson<{
    statistic: AdminStatisticResponse;
  }>('/site-content/statistics/admin', {
    method: 'POST',
    body: {
      key: input.key,
      label: input.label,
      figure: input.figure,
      asOf: input.asOf,
      isVerified: input.isVerified,
      displayOrder: input.displayOrder,
    },
    includeCsrf: true,
  });
  return toAdminStatisticView(data.statistic);
}

export async function updateAdminStatistic(
  id: string,
  input: AdminStatisticInput,
  version: number,
): Promise<AdminStatisticView> {
  const data = await requestAuthenticatedJson<{
    statistic: AdminStatisticResponse;
  }>(`/site-content/statistics/admin/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      label: input.label,
      figure: input.figure,
      asOf: input.asOf,
      isVerified: input.isVerified,
      displayOrder: input.displayOrder,
      version,
    },
    includeCsrf: true,
  });
  return toAdminStatisticView(data.statistic);
}

export async function publishAdminStatistic(
  id: string,
  version: number,
): Promise<AdminStatisticView> {
  const data = await requestAuthenticatedJson<{
    statistic: AdminStatisticResponse;
  }>(`/site-content/statistics/admin/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminStatisticView(data.statistic);
}

export async function hideAdminStatistic(
  id: string,
  version: number,
): Promise<AdminStatisticView> {
  const data = await requestAuthenticatedJson<{
    statistic: AdminStatisticResponse;
  }>(`/site-content/statistics/admin/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminStatisticView(data.statistic);
}

export async function listAdminAboutSections(): Promise<AdminAboutSectionView[]> {
  const data = await requestAuthenticatedJson<{
    sections: AdminAboutSectionResponse[];
  }>('/site-content/about/admin/list');
  return data.sections.map(toAdminAboutSectionView);
}

export async function getAdminAboutSection(
  id: string,
): Promise<AdminAboutSectionView> {
  const data = await requestAuthenticatedJson<{
    section: AdminAboutSectionResponse;
  }>(`/site-content/about/admin/${encodeURIComponent(id)}`);
  return toAdminAboutSectionView(data.section);
}

export async function createAdminAboutSection(
  input: AdminAboutSectionInput,
): Promise<AdminAboutSectionView> {
  const data = await requestAuthenticatedJson<{
    section: AdminAboutSectionResponse;
  }>('/site-content/about/admin', {
    method: 'POST',
    body: input,
    includeCsrf: true,
  });
  return toAdminAboutSectionView(data.section);
}

export async function updateAdminAboutSection(
  id: string,
  input: AdminAboutSectionInput,
  version: number,
): Promise<AdminAboutSectionView> {
  const data = await requestAuthenticatedJson<{
    section: AdminAboutSectionResponse;
  }>(`/site-content/about/admin/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      text: input.text,
      displayOrder: input.displayOrder,
      version,
    },
    includeCsrf: true,
  });
  return toAdminAboutSectionView(data.section);
}

export async function publishAdminAboutSection(
  id: string,
  version: number,
): Promise<AdminAboutSectionView> {
  const data = await requestAuthenticatedJson<{
    section: AdminAboutSectionResponse;
  }>(`/site-content/about/admin/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminAboutSectionView(data.section);
}

export async function hideAdminAboutSection(
  id: string,
  version: number,
): Promise<AdminAboutSectionView> {
  const data = await requestAuthenticatedJson<{
    section: AdminAboutSectionResponse;
  }>(`/site-content/about/admin/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminAboutSectionView(data.section);
}

export async function listAdminHomeContent(): Promise<AdminHomeContentView[]> {
  const data = await requestAuthenticatedJson<{
    contents: AdminHomeContentResponse[];
  }>('/site-content/home/admin/list');
  return data.contents.map(toAdminHomeContentView);
}

export async function getAdminHomeContent(
  id: string,
): Promise<AdminHomeContentView> {
  const data = await requestAuthenticatedJson<{
    content: AdminHomeContentResponse;
  }>(`/site-content/home/admin/${encodeURIComponent(id)}`);
  return toAdminHomeContentView(data.content);
}

export async function createAdminHomeContent(
  input: AdminHomeContentInput,
): Promise<AdminHomeContentView> {
  const data = await requestAuthenticatedJson<{
    content: AdminHomeContentResponse;
  }>('/site-content/home/admin', {
    method: 'POST',
    body: input,
    includeCsrf: true,
  });
  return toAdminHomeContentView(data.content);
}

export async function updateAdminHomeContent(
  id: string,
  input: AdminHomeContentInput,
  version: number,
): Promise<AdminHomeContentView> {
  const data = await requestAuthenticatedJson<{
    content: AdminHomeContentResponse;
  }>(`/site-content/home/admin/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...input, version },
    includeCsrf: true,
  });
  return toAdminHomeContentView(data.content);
}

export async function publishAdminHomeContent(
  id: string,
  version: number,
): Promise<AdminHomeContentView> {
  const data = await requestAuthenticatedJson<{
    content: AdminHomeContentResponse;
  }>(`/site-content/home/admin/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminHomeContentView(data.content);
}

export async function hideAdminHomeContent(
  id: string,
  version: number,
): Promise<AdminHomeContentView> {
  const data = await requestAuthenticatedJson<{
    content: AdminHomeContentResponse;
  }>(`/site-content/home/admin/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminHomeContentView(data.content);
}

const contactPath = '/site-content/contact';

export async function getPublicContact(): Promise<ContactView | null> {
  const response = await fetch(API_PREFIX + contactPath, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new Error('Contact information is temporarily unavailable.');
  const { contact } = (await response.json()) as {
    contact: {
      email: string;
      location: string;
      socialLinks: ContactView['social_links'];
    };
  };
  return {
    email: contact.email,
    location: contact.location,
    social_links: contact.socialLinks,
  };
}

export async function getAdminContact() {
  const result = await requestAuthenticatedJson<{
    contact: AdminContact | null;
  }>(contactPath + '/admin');
  return result.contact;
}

export async function saveAdminContact(
  input: ContactDraft,
  record: AdminContact | null,
) {
  const path =
    contactPath +
    '/admin' +
    (record ? '/' + encodeURIComponent(record.id) : '');
  const result = await requestAuthenticatedJson<{ contact: AdminContact }>(
    path,
    {
      method: record ? 'PATCH' : 'POST',
      body: record ? { ...input, version: record.version } : input,
      includeCsrf: true,
    },
  );
  return result.contact;
}

export async function changeContactStatus(
  record: AdminContact,
  action: 'publish' | 'hide',
) {
  const result = await requestAuthenticatedJson<{ contact: AdminContact }>(
    contactPath + '/admin/' + encodeURIComponent(record.id) + '/' + action,
    { method: 'POST', body: { version: record.version }, includeCsrf: true },
  );
  return result.contact;
}

const partners = '/site-content/partnerships';
export async function getPublicPartnerships(): Promise<PartnerView> {
  const response = await fetch(API_PREFIX + partners, {
    credentials: 'omit',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Unable to load partnerships.');
  return response.json();
}
export async function adminPartners(
  path = '',
  method: 'GET' | 'PATCH' | 'POST' = 'GET',
  body?: object,
) {
  const result = await requestAuthenticatedJson<{ records: AdminPartner[] }>(
    partners + '/admin' + path,
    { method, body, includeCsrf: method !== 'GET' },
  );
  return result.records;
}
