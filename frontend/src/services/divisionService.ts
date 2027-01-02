import type {
  AdminDivisionView,
  DivisionSummary,
  DivisionView,
} from '../types/content';
import { requestAuthenticatedJson } from './authService';
import { uploadEventImage } from './eventService';

export type AdminDivisionInput = {
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  activities: string | null;
  displayOrder: number;
  mediaIds: string[];
};

type DivisionMediaResponse = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

type DivisionProjectResponse = {
  id: string;
  title: string;
  slug: string;
  summary: string;
};

type DivisionResponse = {
  id: string;
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  activities: string | null;
  displayOrder: number;
  media: DivisionMediaResponse[];
  projects: DivisionProjectResponse[];
};

type AdminDivisionResponse = DivisionResponse & {
  status: AdminDivisionView['status'];
  publishedAt: string | null;
  projectCount: number;
  version: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

function toDivisionSummary(division: DivisionResponse): DivisionSummary {
  return {
    id: division.id,
    name: division.name,
    slug: division.slug,
    description: division.description,
    capabilities: division.capabilities,
  };
}

function toDivisionView(division: DivisionResponse): DivisionView {
  return {
    ...toDivisionSummary(division),
    technologies: division.technologies,
    activities: division.activities,
    media: division.media.map((media) => ({
      id: media.id,
      url: media.url,
      alt_text: media.altText,
      width: media.width,
      height: media.height,
    })),
    projects: division.projects.map((project) => ({ ...project })),
  };
}

function toAdminDivisionView(
  division: AdminDivisionResponse,
): AdminDivisionView {
  return {
    ...toDivisionView(division),
    status: division.status,
    display_order: division.displayOrder,
    published_at: division.publishedAt,
    project_count: division.projectCount,
    version: division.version,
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
    throw new Error('Could not reach the divisions service.');
  }
  if (!response.ok) {
    throw new Error(`The divisions service returned HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

export async function getPublicDivisions(): Promise<DivisionSummary[]> {
  const data = await fetchPublicJson<{ divisions: DivisionResponse[] }>(
    '/divisions',
  );
  return data.divisions.map(toDivisionSummary);
}

export async function getPublicDivision(
  slug: string,
): Promise<DivisionView | null> {
  let response: Response;
  try {
    response = await fetch(
      `${API_PREFIX}/divisions/${encodeURIComponent(slug)}`,
      {
        credentials: 'omit',
        headers: { Accept: 'application/json' },
      },
    );
  } catch {
    throw new Error('Could not reach the divisions service.');
  }
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The divisions service returned HTTP ${response.status}.`);
  }
  const data = (await response.json()) as { division: DivisionResponse };
  return toDivisionView(data.division);
}

export async function listAdminDivisions(): Promise<AdminDivisionView[]> {
  const data = await requestAuthenticatedJson<{
    divisions: AdminDivisionResponse[];
  }>('/divisions/admin/list');
  return data.divisions.map(toAdminDivisionView);
}

export async function getAdminDivision(id: string): Promise<AdminDivisionView> {
  const data = await requestAuthenticatedJson<{
    division: AdminDivisionResponse;
  }>(`/divisions/admin/${encodeURIComponent(id)}`);
  return toAdminDivisionView(data.division);
}

export async function createAdminDivision(
  input: AdminDivisionInput,
): Promise<AdminDivisionView> {
  const data = await requestAuthenticatedJson<{
    division: AdminDivisionResponse;
  }>('/divisions/admin', { method: 'POST', body: input, includeCsrf: true });
  return toAdminDivisionView(data.division);
}

export async function updateAdminDivision(
  id: string,
  input: AdminDivisionInput,
  version: number,
): Promise<AdminDivisionView> {
  const data = await requestAuthenticatedJson<{
    division: AdminDivisionResponse;
  }>(`/divisions/admin/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...input, version },
    includeCsrf: true,
  });
  return toAdminDivisionView(data.division);
}

export async function publishAdminDivision(
  id: string,
  version: number,
): Promise<AdminDivisionView> {
  const data = await requestAuthenticatedJson<{
    division: AdminDivisionResponse;
  }>(`/divisions/admin/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminDivisionView(data.division);
}

export async function hideAdminDivision(
  id: string,
  version: number,
): Promise<AdminDivisionView> {
  const data = await requestAuthenticatedJson<{
    division: AdminDivisionResponse;
  }>(`/divisions/admin/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminDivisionView(data.division);
}

export async function deleteAdminDivision(id: string, version: number): Promise<void> {
  await requestAuthenticatedJson<{ deleted: boolean }>(
    `/divisions/admin/${encodeURIComponent(id)}`,
    { method: 'DELETE', body: { version }, includeCsrf: true },
  );
}

export async function uploadDivisionImage(file: File, altText: string) {
  return uploadEventImage(file, altText);
}
