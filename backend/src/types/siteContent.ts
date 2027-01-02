import type { ContentStatus } from '@prisma/client';

export type PublicStatisticView = {
  id: string;
  key: string;
  label: string;
  figure: string;
  asOf: string | null;
  displayOrder: number;
};

export type AdminStatisticView = PublicStatisticView & {
  isVerified: boolean;
  status: ContentStatus;
  publishedAt: string | null;
  version: number;
};

export type AboutSectionKey =
  | 'about.introduction'
  | 'about.mission'
  | 'about.vision';

export type PublicAboutSectionView = {
  id: string;
  key: AboutSectionKey;
  title: string;
  text: string;
  displayOrder: number;
};

export type AdminAboutSectionView = PublicAboutSectionView & {
  status: ContentStatus;
  publishedAt: string | null;
  version: number;
};

export type HomeContentKey =
  | 'home.hero'
  | 'home.history'
  | 'home.partnership';

export type PublicHomeContentView = {
  id: string;
  key: HomeContentKey;
  heading: string | null;
  introduction: string | null;
  summary: string | null;
};

export type AdminHomeContentView = PublicHomeContentView & {
  title: string;
  status: ContentStatus;
  publishedAt: string | null;
  version: number;
};

export type PublicContactView = {
  email: string;
  location: string;
  socialLinks: { label: string; url: string }[];
};

export type AdminContactView =
  import('../validators/siteContent.validators.js').ContactDraft & {
    id: string;
    version: number;
    status: ContentStatus;
    publishedAt: string | null;
    hasDraftChanges: boolean;
  };
