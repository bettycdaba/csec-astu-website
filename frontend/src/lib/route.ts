import { useEffect, useState } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'about' }
  | { page: 'divisions' }
  | { page: 'division'; slug: string }
  | { page: 'projects' }
  | { page: 'project'; slug: string }
  | { page: 'events' }
  | { page: 'event'; slug: string }
  | { page: 'partner' }
  | { page: 'contact' }
  | { page: 'admin'; section: 'dashboard' | 'login' | 'accounts' }
  | {
      page: 'admin';
      section: 'events';
      eventMode: 'list' | 'new' | 'edit' | 'preview';
      eventId?: string;
    }
  | {
      page: 'admin';
      section: 'divisions';
      divisionMode: 'list' | 'new' | 'edit' | 'preview';
      divisionId?: string;
    }
  | {
      page: 'admin';
      section: 'projects';
      projectMode: 'list' | 'new' | 'edit' | 'preview';
      projectId?: string;
    }
  | {
      page: 'admin';
      section: 'timeline';
      timelineMode: 'list' | 'new' | 'edit' | 'preview';
      timelineId?: string;
    }
  | {
      page: 'admin';
      section: 'achievements';
      achievementMode: 'list' | 'new' | 'edit' | 'preview';
      achievementId?: string;
    }
  | {
      page: 'admin';
      section: 'statistics';
      statisticMode: 'list' | 'new' | 'edit' | 'preview';
      statisticId?: string;
    }
  | {
      page: 'admin';
      section: 'about-content';
      aboutMode: 'list' | 'new' | 'edit' | 'preview';
      aboutSectionId?: string;
    }
  | {
      page: 'admin';
      section: 'homepage-content';
      homeMode: 'list' | 'new' | 'edit' | 'preview';
      homeContentId?: string;
    }
  | { page: 'admin'; section: 'contact' | 'partnerships'; preview: boolean }
  | { page: 'not-found' };

const NAVIGATION_EVENT = 'csec:navigation';

export function parseRoute(pathname: string): Route {
  let path = pathname;
  try {
    path = decodeURI(pathname);
  } catch {
    return { page: 'not-found' };
  }
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) {
    return { page: 'home' };
  }
  if (parts.length === 1) {
    if (parts[0] === 'about') return { page: 'about' };
    if (parts[0] === 'divisions') return { page: 'divisions' };
    if (parts[0] === 'projects') return { page: 'projects' };
    if (parts[0] === 'events') return { page: 'events' };
    if (parts[0] === 'partner') return { page: 'partner' };
    if (parts[0] === 'contact') return { page: 'contact' };
    if (parts[0] === 'admin') return { page: 'admin', section: 'dashboard' };
    return { page: 'not-found' };
  }
  if (parts[0] === 'admin' && (parts[1] === 'contact' || parts[1] === 'partnerships')) {
    if (parts.length === 2) return { page: 'admin', section: parts[1], preview: false };
    if (parts.length === 3 && parts[2] === 'preview') {
      return { page: 'admin', section: parts[1], preview: true };
    }
    return { page: 'not-found' };
  }
  if (parts.length === 2 && parts[1]) {
    if (parts[0] === 'divisions') return { page: 'division', slug: parts[1] };
    if (parts[0] === 'projects') return { page: 'project', slug: parts[1] };
    if (parts[0] === 'events') return { page: 'event', slug: parts[1] };
    if (parts[0] === 'admin' && parts[1] === 'login') return { page: 'admin', section: 'login' };
    if (parts[0] === 'admin' && parts[1] === 'accounts') {
      return { page: 'admin', section: 'accounts' };
    }
    if (parts[0] === 'admin' && parts[1] === 'events') {
      return { page: 'admin', section: 'events', eventMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'divisions') {
      return { page: 'admin', section: 'divisions', divisionMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'projects') {
      return { page: 'admin', section: 'projects', projectMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'timeline') {
      return { page: 'admin', section: 'timeline', timelineMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'achievements') {
      return { page: 'admin', section: 'achievements', achievementMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'statistics') {
      return { page: 'admin', section: 'statistics', statisticMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'about-content') {
      return { page: 'admin', section: 'about-content', aboutMode: 'list' };
    }
    if (parts[0] === 'admin' && parts[1] === 'homepage-content') {
      return { page: 'admin', section: 'homepage-content', homeMode: 'list' };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'events') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'events', eventMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return { page: 'admin', section: 'events', eventMode: 'edit', eventId: parts[2] };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return { page: 'admin', section: 'events', eventMode: 'preview', eventId: parts[2] };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'divisions') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'divisions', divisionMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'divisions',
        divisionMode: 'edit',
        divisionId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'divisions',
        divisionMode: 'preview',
        divisionId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'projects') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'projects', projectMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'projects',
        projectMode: 'edit',
        projectId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'projects',
        projectMode: 'preview',
        projectId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'timeline') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'timeline', timelineMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'timeline',
        timelineMode: 'edit',
        timelineId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'timeline',
        timelineMode: 'preview',
        timelineId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'achievements') {
    if (parts.length === 3 && parts[2] === 'new') {
      return {
        page: 'admin',
        section: 'achievements',
        achievementMode: 'new',
      };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'achievements',
        achievementMode: 'edit',
        achievementId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'achievements',
        achievementMode: 'preview',
        achievementId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'statistics') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'statistics', statisticMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'statistics',
        statisticMode: 'edit',
        statisticId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'statistics',
        statisticMode: 'preview',
        statisticId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'about-content') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'about-content', aboutMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'about-content',
        aboutMode: 'edit',
        aboutSectionId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'about-content',
        aboutMode: 'preview',
        aboutSectionId: parts[2],
      };
    }
  }
  if (parts[0] === 'admin' && parts[1] === 'homepage-content') {
    if (parts.length === 3 && parts[2] === 'new') {
      return { page: 'admin', section: 'homepage-content', homeMode: 'new' };
    }
    if (parts.length === 3 && parts[2]) {
      return {
        page: 'admin',
        section: 'homepage-content',
        homeMode: 'edit',
        homeContentId: parts[2],
      };
    }
    if (parts.length === 4 && parts[2] && parts[3] === 'preview') {
      return {
        page: 'admin',
        section: 'homepage-content',
        homeMode: 'preview',
        homeContentId: parts[2],
      };
    }
  }
  return { page: 'not-found' };
}

function scrollToLocation(): void {
  const hash = window.location.hash.slice(1);
  if (hash) {
    document.getElementById(decodeURIComponent(hash))?.scrollIntoView();
    return;
  }
  window.scrollTo(0, 0);
}

export function navigate(href: string): void {
  const url = new URL(href, window.location.origin);
  const next = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.pushState(null, '', next);
  }
  window.dispatchEvent(new Event(NAVIGATION_EVENT));
}

export function usePathname(): string {
  const [pathname, setPathname] = useState(window.location.pathname);
  useEffect(() => {
    const onChange = () => {
      setPathname(window.location.pathname);
      window.requestAnimationFrame(scrollToLocation);
    };
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAVIGATION_EVENT, onChange);
    window.requestAnimationFrame(scrollToLocation);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(NAVIGATION_EVENT, onChange);
    };
  }, []);
  return pathname;
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
