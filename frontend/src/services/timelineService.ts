import type {
  AdminTimelineView,
  TimelineView,
} from '../types/content';
import { requestAuthenticatedJson } from './authService';
import { uploadEventImage } from './eventService';
import type { UploadedEventImage } from './eventService';

export type AdminTimelineInput = {
  year: number;
  exactDate: string | null;
  title: string;
  description: string;
  imageId: string | null;
  displayOrder: number;
};

type TimelineMediaResponse = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

type TimelineResponse = {
  id: string;
  year: number;
  exactDate: string | null;
  title: string;
  description: string;
  image: TimelineMediaResponse | null;
  displayOrder: number;
};

type AdminTimelineResponse = TimelineResponse & {
  status: AdminTimelineView['status'];
  publishedAt: string | null;
  version: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

function toTimelineView(entry: TimelineResponse): TimelineView {
  return {
    id: entry.id,
    year: entry.year,
    exact_date: entry.exactDate,
    title: entry.title,
    description: entry.description,
    image: entry.image
      ? {
          id: entry.image.id,
          url: entry.image.url,
          alt_text: entry.image.altText,
          width: entry.image.width,
          height: entry.image.height,
        }
      : null,
    display_order: entry.displayOrder,
  };
}

function toAdminTimelineView(entry: AdminTimelineResponse): AdminTimelineView {
  return {
    ...toTimelineView(entry),
    status: entry.status,
    published_at: entry.publishedAt,
    version: entry.version,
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
    throw new Error('Could not reach the timeline service.');
  }
  if (!response.ok) {
    throw new Error(`The timeline service returned HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

export async function getPublicTimeline(): Promise<TimelineView[]> {
  const data = await fetchPublicJson<{ entries: TimelineResponse[] }>('/timeline');
  return data.entries.map(toTimelineView);
}

export async function listAdminTimeline(): Promise<AdminTimelineView[]> {
  const data = await requestAuthenticatedJson<{ entries: AdminTimelineResponse[] }>(
    '/timeline/admin/list',
  );
  return data.entries.map(toAdminTimelineView);
}

export async function getAdminTimelineEntry(id: string): Promise<AdminTimelineView> {
  const data = await requestAuthenticatedJson<{ entry: AdminTimelineResponse }>(
    `/timeline/admin/${encodeURIComponent(id)}`,
  );
  return toAdminTimelineView(data.entry);
}

export async function createAdminTimelineEntry(
  input: AdminTimelineInput,
): Promise<AdminTimelineView> {
  const data = await requestAuthenticatedJson<{ entry: AdminTimelineResponse }>(
    '/timeline/admin',
    { method: 'POST', body: input, includeCsrf: true },
  );
  return toAdminTimelineView(data.entry);
}

export async function updateAdminTimelineEntry(
  id: string,
  input: AdminTimelineInput,
  version: number,
): Promise<AdminTimelineView> {
  const data = await requestAuthenticatedJson<{ entry: AdminTimelineResponse }>(
    `/timeline/admin/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: { ...input, version }, includeCsrf: true },
  );
  return toAdminTimelineView(data.entry);
}

export async function publishAdminTimelineEntry(
  id: string,
  version: number,
): Promise<AdminTimelineView> {
  const data = await requestAuthenticatedJson<{ entry: AdminTimelineResponse }>(
    `/timeline/admin/${encodeURIComponent(id)}/publish`,
    { method: 'POST', body: { version }, includeCsrf: true },
  );
  return toAdminTimelineView(data.entry);
}

export async function hideAdminTimelineEntry(
  id: string,
  version: number,
): Promise<AdminTimelineView> {
  const data = await requestAuthenticatedJson<{ entry: AdminTimelineResponse }>(
    `/timeline/admin/${encodeURIComponent(id)}/hide`,
    { method: 'POST', body: { version }, includeCsrf: true },
  );
  return toAdminTimelineView(data.entry);
}

export async function uploadTimelineImage(
  file: File,
  altText: string,
): Promise<UploadedEventImage> {
  return uploadEventImage(file, altText);
}
