import type { ContentStatus } from '@prisma/client';

export type TimelineMediaView = {
  id: string;
  url: string;
  altText: string;
  width: number;
  height: number;
};

export type PublicTimelineView = {
  id: string;
  year: number;
  exactDate: string | null;
  title: string;
  description: string;
  image: TimelineMediaView | null;
  displayOrder: number;
};

export type AdminTimelineView = PublicTimelineView & {
  status: ContentStatus;
  publishedAt: string | null;
  version: number;
};
