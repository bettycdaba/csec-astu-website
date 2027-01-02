import type {
  AboutView,
  ContactView,
  DivisionSummary,
  DivisionView,
  EventGroups,
  EventView,
  HomeView,
  PartnerView,
  ProjectView,
} from '../types/content';
import {
  getPublicContact,
  getPublicPartnerships,
  getPublicAboutSections,
  getPublicHomeContent,
  getPublicStatistics,
} from './siteContentService';
import { getPublicEvent, getPublicEvents } from './eventService';
import { getPublicDivision, getPublicDivisions } from './divisionService';
import { getPublicProject, getPublicProjects } from './projectService';
import { getPublicTimeline } from './timelineService';
import { getPublicAchievements } from './achievementService';

export async function getHome(): Promise<HomeView> {
  const [
    grouped,
    divisionsFromApi,
    projectsFromApi,
    achievementsFromApi,
    statisticsFromApi,
    homeContent,
  ] = await Promise.all([
    getPublicEvents(),
    getPublicDivisions(),
    getPublicProjects(),
    getPublicAchievements(),
    getPublicStatistics(),
    getPublicHomeContent(),
  ]);
  const hero = homeContent.find((content) => content.key === 'home.hero');
  const history = homeContent.find((content) => content.key === 'home.history');
  const partnership = homeContent.find((content) => content.key === 'home.partnership');
  const featuredEvents = grouped.upcoming
    .filter((event) => event.is_featured)
    .sort(
      (a, b) =>
        (a.display_order ?? 0) - (b.display_order ?? 0) ||
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
  return {
    heading: hero?.heading ?? null,
    introduction: hero?.introduction ?? null,
    statistics: statisticsFromApi.slice(0, 3),
    history: history?.summary ?? null,
    achievements: achievementsFromApi.slice(0, 3),
    projects: projectsFromApi.filter((project) => project.is_featured).slice(0, 3),
    divisions: divisionsFromApi,
    events: (featuredEvents.length > 0 ? featuredEvents : grouped.upcoming).slice(0, 3),
    partnership: partnership?.summary ?? null,
  };
}

export async function getAbout(): Promise<AboutView> {
  const [sections, timeline] = await Promise.all([
    getPublicAboutSections(),
    getPublicTimeline(),
  ]);
  return {
    sections,
    timeline,
  };
}

export async function getDivisions(): Promise<DivisionSummary[]> {
  return getPublicDivisions();
}

export async function getDivision(slug: string): Promise<DivisionView | null> {
  return getPublicDivision(slug);
}

export async function getProjects(): Promise<ProjectView[]> {
  return getPublicProjects();
}

export async function getProject(slug: string): Promise<ProjectView | null> {
  return getPublicProject(slug);
}

export async function getEvents(): Promise<EventGroups> {
  return getPublicEvents();
}

export async function getEvent(slug: string): Promise<EventView | null> {
  return getPublicEvent(slug);
}

export async function getPartner(): Promise<PartnerView> {
  return getPublicPartnerships();
}

export async function getContact(): Promise<ContactView | null> {
  return getPublicContact();
}
