import type { ContentStatus } from '@prisma/client';

export type PublicAchievementView = {
  id: string;
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  displayOrder: number;
};

export type AdminAchievementView = PublicAchievementView & {
  isVerified: boolean;
  status: ContentStatus;
  publishedAt: string | null;
  version: number;
};
