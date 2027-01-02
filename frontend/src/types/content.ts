/** Public fields from the SRS data dictionary. Admin audit columns are omitted. */

export type ContentStatus = 'draft' | 'published' | 'hidden';

export type EventStatus = 'scheduled' | 'postponed' | 'cancelled' | 'completed';

export type AdminEventView = EventView & {
  status: ContentStatus;
  is_featured: boolean;
  display_order: number;
  published_at: string | null;
  version: number;
};

export type PartnershipInterest =
  | 'sponsorship'
  | 'workshop'
  | 'mentorship'
  | 'collaboration'
  | 'internship'
  | 'recruitment'
  | 'other';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type MediaAsset = {
  id: string;
  url: string;
  alt_text: string;
  width: number;
  height: number;
};

export type SiteContent = {
  id: string;
  key: string;
  value: { [key: string]: JsonValue };
  is_statistic: boolean;
  is_verified: boolean;
  as_of: string | null;
  media_id: string | null;
  status: ContentStatus;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  is_verified: boolean;
  display_order: number;
  status: ContentStatus;
};

export type TimelineEntry = {
  id: string;
  year: number;
  exact_date: string | null;
  title: string;
  description: string;
  image_id: string | null;
  display_order: number;
  status: ContentStatus;
};

export type Division = {
  id: string;
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  activities: string | null;
  display_order: number;
  status: ContentStatus;
};

export type DivisionMedia = {
  division_id: string;
  media_id: string;
  display_order: number;
};

export type Project = {
  id: string;
  division_id: string | null;
  title: string;
  slug: string;
  summary: string;
  problem: string | null;
  solution: string | null;
  process: string | null;
  outcomes: string | null;
  technologies: string[];
  demo_url: string | null;
  repo_url: string | null;
  cover_id: string | null;
  is_featured: boolean;
  display_order: number;
  status: ContentStatus;
};

export type ProjectMedia = {
  project_id: string;
  media_id: string;
  display_order: number;
};

export type EventRecord = {
  id: string;
  title: string;
  slug: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  event_status: EventStatus;
  external_url: string | null;
  image_id: string | null;
  is_featured: boolean;
  display_order: number;
  status: ContentStatus;
};

export type AchievementView = {
  id: string;
  title: string;
  description: string;
  year: number | null;
  evidence: string | null;
  is_placeholder?: boolean;
};

export type AdminAchievementView = AchievementView & {
  is_verified: boolean;
  display_order: number;
  status: ContentStatus;
  published_at: string | null;
  version: number;
};

export type TimelineView = {
  id: string;
  year: number;
  exact_date: string | null;
  title: string;
  description: string;
  image: MediaAsset | null;
  display_order: number;
};

export type AdminTimelineView = TimelineView & {
  status: ContentStatus;
  published_at: string | null;
  version: number;
};

export type StatisticView = {
  id: string;
  key: string;
  label: string;
  figure: string;
  as_of: string | null;
  is_placeholder?: boolean;
};

export type AboutSectionKey =
  | 'about.introduction'
  | 'about.mission'
  | 'about.vision';

export type AboutSectionView = {
  id: string;
  key: AboutSectionKey;
  title: string;
  text: string;
  display_order: number;
};

export type AdminAboutSectionView = AboutSectionView & {
  status: ContentStatus;
  published_at: string | null;
  version: number;
};

export type HomeContentKey =
  | 'home.hero'
  | 'home.history'
  | 'home.partnership';

export type HomeContentView = {
  id: string;
  key: HomeContentKey;
  heading: string | null;
  introduction: string | null;
  summary: string | null;
};

export type AdminHomeContentView = HomeContentView & {
  title: string;
  status: ContentStatus;
  published_at: string | null;
  version: number;
};

export type AdminStatisticView = StatisticView & {
  is_verified: boolean;
  display_order: number;
  status: ContentStatus;
  published_at: string | null;
  version: number;
};

export type DivisionSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  capabilities: string[];
};

export type DivisionView = DivisionSummary & {
  technologies: string[];
  activities: string | null;
  media: MediaAsset[];
  projects: DivisionProjectView[];
};

export type DivisionProjectView = Pick<
  ProjectView,
  'id' | 'title' | 'slug' | 'summary'
>;

export type AdminDivisionView = DivisionView & {
  status: ContentStatus;
  display_order: number;
  published_at: string | null;
  project_count: number;
  version: number;
};

export type ProjectView = {
  id: string;
  division_id: string | null;
  division: { id: string; name: string; slug: string } | null;
  title: string;
  slug: string;
  summary: string;
  problem: string | null;
  solution: string | null;
  process: string | null;
  outcomes: string | null;
  technologies: string[];
  demo_url: string | null;
  repo_url: string | null;
  is_featured: boolean;
  display_order: number;
  cover: MediaAsset | null;
  screenshots: MediaAsset[];
};

export type AdminProjectView = ProjectView & {
  status: ContentStatus;
  published_at: string | null;
  outcomes_verified: boolean;
  version: number;
};

export type EventView = {
  id: string;
  title: string;
  slug: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
  event_status: EventStatus;
  external_url: string | null;
  image: MediaAsset | null;
  is_featured?: boolean;
  display_order?: number;
};

export type EventGroups = {
  upcoming: EventView[];
  recent: EventView[];
  archive: EventView[];
};

export type PartnershipOffer = {
  interest: PartnershipInterest;
  title: string;
  description: string;
};

export type ContactView = {
  email: string | null;
  location: string | null;
  social_links: { label: string; url: string }[];
};

export type HomeView = {
  heading: string | null;
  introduction: string | null;
  statistics: StatisticView[];
  history: string | null;
  achievements: AchievementView[];
  projects: ProjectView[];
  divisions: DivisionSummary[];
  events: EventView[];
  partnership: string | null;
};

export type AboutView = {
  sections: AboutSectionView[];
  timeline: TimelineView[];
};

export type PartnerView = {
  introduction: string | null;
  offers: PartnershipOffer[];
};

export type ContactLink = {
  id: string;
  label: string;
  url: string;
  displayOrder: number;
  isVisible: boolean;
};

export type ContactDraft = {
  email: string | null;
  location: string | null;
  socialLinks: ContactLink[];
  isVerified: boolean;
  evidenceNote: string | null;
};

export type AdminContact = ContactDraft & {
  id: string;
  version: number;
  status: ContentStatus;
  hasDraftChanges: boolean;
  publishedAt: string | null;
};

export type PartnerKey =
  'partner.introduction' | `partner.${Exclude<PartnershipInterest, 'other'>}`;
export type PartnerDraft = {
  key: PartnerKey;
  text?: string;
  title?: string;
  description?: string;
  evidenceNote: string | null;
  isVerified: boolean;
};
export type AdminPartner = PartnerDraft & {
  id: string;
  version: number;
  displayOrder?: number;
  interest: PartnershipInterest | null;
  status: 'published' | 'draft' | 'hidden';
  hasDraftChanges: boolean;
};
