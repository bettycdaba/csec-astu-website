import type {
  AchievementView,
  AdminAchievementView,
} from '../types/content';
import { requestAuthenticatedJson } from './authService';

export type AdminAchievementInput = {
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  isVerified: boolean;
  displayOrder: number;
};

type AchievementResponse = {
  id: string;
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  displayOrder: number;
};

type AdminAchievementResponse = AchievementResponse & {
  isVerified: boolean;
  status: AdminAchievementView['status'];
  publishedAt: string | null;
  version: number;
};

const configuredBase =
  typeof import.meta.env === 'object'
    ? (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
    : '';
const API_PREFIX = configuredBase ? `${configuredBase}/api/v1` : '/api/v1';

function toAchievementView(
  achievement: AchievementResponse,
): AchievementView {
  return {
    id: achievement.id,
    title: achievement.title,
    description: achievement.description,
    year: achievement.year,
    evidence: achievement.evidence,
  };
}

function toAdminAchievementView(
  achievement: AdminAchievementResponse,
): AdminAchievementView {
  return {
    ...toAchievementView(achievement),
    is_verified: achievement.isVerified,
    display_order: achievement.displayOrder,
    status: achievement.status,
    published_at: achievement.publishedAt,
    version: achievement.version,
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
    throw new Error('Could not reach the achievements service.');
  }
  if (!response.ok) {
    throw new Error(`The achievements service returned HTTP ${response.status}.`);
  }
  return (await response.json()) as T;
}

export async function getPublicAchievements(): Promise<AchievementView[]> {
  const data = await fetchPublicJson<{ achievements: AchievementResponse[] }>(
    '/achievements',
  );
  return data.achievements.map(toAchievementView);
}

export async function listAdminAchievements(): Promise<AdminAchievementView[]> {
  const data = await requestAuthenticatedJson<{
    achievements: AdminAchievementResponse[];
  }>('/achievements/admin/list');
  return data.achievements.map(toAdminAchievementView);
}

export async function getAdminAchievement(
  id: string,
): Promise<AdminAchievementView> {
  const data = await requestAuthenticatedJson<{
    achievement: AdminAchievementResponse;
  }>(`/achievements/admin/${encodeURIComponent(id)}`);
  return toAdminAchievementView(data.achievement);
}

export async function createAdminAchievement(
  input: AdminAchievementInput,
): Promise<AdminAchievementView> {
  const data = await requestAuthenticatedJson<{
    achievement: AdminAchievementResponse;
  }>('/achievements/admin', {
    method: 'POST',
    body: input,
    includeCsrf: true,
  });
  return toAdminAchievementView(data.achievement);
}

export async function updateAdminAchievement(
  id: string,
  input: AdminAchievementInput,
  version: number,
): Promise<AdminAchievementView> {
  const data = await requestAuthenticatedJson<{
    achievement: AdminAchievementResponse;
  }>(`/achievements/admin/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...input, version },
    includeCsrf: true,
  });
  return toAdminAchievementView(data.achievement);
}

export async function publishAdminAchievement(
  id: string,
  version: number,
): Promise<AdminAchievementView> {
  const data = await requestAuthenticatedJson<{
    achievement: AdminAchievementResponse;
  }>(`/achievements/admin/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminAchievementView(data.achievement);
}

export async function hideAdminAchievement(
  id: string,
  version: number,
): Promise<AdminAchievementView> {
  const data = await requestAuthenticatedJson<{
    achievement: AdminAchievementResponse;
  }>(`/achievements/admin/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { version },
    includeCsrf: true,
  });
  return toAdminAchievementView(data.achievement);
}
