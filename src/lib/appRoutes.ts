import { matchPath } from 'react-router-dom';
import type { AppView } from '../services';

export const APP_ROUTE_PATHS = {
  root: '/',
  login: '/login',
  dashboard: '/dashboard',
  library: '/library',
  members: '/members',
  admin: '/admin',
  writer: '/writer/:projectId?',
  reviewer: '/reviewer/:projectId?',
  producer: '/producer/:projectId?',
} as const;

export interface ParsedAppRoute {
  view: AppView;
  projectId?: string;
}

/** Parses the current URL pathname into a STEMotion view + optional projectId. */
export function parseAppRoute(pathname: string): ParsedAppRoute | null {
  if (matchPath({ path: '/library', end: true }, pathname)) {
    return { view: 'library' };
  }
  if (matchPath({ path: '/members', end: true }, pathname)) {
    return { view: 'members' };
  }
  if (matchPath({ path: '/admin', end: true }, pathname)) {
    return { view: 'admin' };
  }
  if (matchPath({ path: '/dashboard', end: true }, pathname)) {
    return { view: 'dashboard' };
  }

  for (const role of ['writer', 'reviewer', 'producer'] as const) {
    const matched = matchPath({ path: `/${role}/:projectId?`, end: true }, pathname);
    if (matched) {
      return {
        view: role,
        projectId: matched.params.projectId || undefined,
      };
    }
  }

  return null;
}

/** Builds a canonical URL path for a given view and optional projectId. */
export function buildAppRoute(view: AppView, projectId?: string | null): string {
  if (view === 'library') return '/library';
  if (view === 'members') return '/members';
  if (view === 'admin') return '/admin';
  if (view === 'dashboard') return '/dashboard';
  return projectId ? `/${view}/${encodeURIComponent(projectId)}` : `/${view}`;
}
