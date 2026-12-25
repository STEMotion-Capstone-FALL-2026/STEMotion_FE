import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { buildAppRoute, parseAppRoute } from './lib/appRoutes';
import { resetYouTubeReturnForTest, youtubeService } from './services/youtubeService';
import { dismissAppToast } from './lib/toast';
import {
  apiClient,
  authService,
  compositionService,
  projectService,
  reviewService,
  workspaceService,
} from './services';

vi.mock('./components/layout/HeaderNav', () => ({
  HeaderNav: (p: any) => (
    <div>
      <button onClick={() => p.onRoleChange('library')}>Go Library</button>
      <button onClick={p.onNavigateToDashboard}>Go Dashboard</button>
    </div>
  ),
}));
vi.mock('./components/LoginScreen', () => ({
  LoginScreen: (p: any) => <button onClick={p.onAuthenticated}>Login</button>,
}));
vi.mock('./components/views/ProjectDashboard/ProjectDashboardView', () => ({
  ProjectDashboardView: (p: any) => (
    <div>
      <span>Dashboard View ({p.currentRole})</span>
      <button onClick={() => p.onSelectProject('proj-99')}>Open Proj 99</button>
    </div>
  ),
}));
vi.mock('./components/views/WriterStudio/WriterStudio', () => ({
  WriterStudio: (p: any) => <div>WriterStudio: {p.script.title}</div>,
}));
vi.mock('./components/views/MediaLibrary/MediaLibraryView', () => ({
  MediaLibraryView: () => <div>MediaLibraryView</div>,
}));
vi.mock('./components/views/AdminPortal/AdminPortal', () => ({
  AdminPortal: () => <div>AdminPortal</div>,
}));

const scene = { id: 's1', type: 'TITLE_HERO', title: 'Intro', narration: 'Hi', durationInFrames: 90 };
const project99 = {
  id: 'proj-99',
  title: 'Định luật Ôm Router',
  scenes: [scene],
  subject: 'Physics',
  scriptStatus: 'DRAFT',
  videoStatus: 'NOT_RENDERED',
} as any;

beforeEach(() => {
  // Module-level state: a value left by the test before keeps the YouTube dialog closed.
  resetYouTubeReturnForTest();
  vi.spyOn(apiClient, 'getAuthToken').mockReturnValue('tok');
  const writerProfile = { id: 'u1', name: 'Writer', email: 'w@stem.vn', systemRole: 'USER', role: 'writer' } as any;
  vi.spyOn(authService, 'getCurrentUser').mockReturnValue(writerProfile);
  vi.spyOn(authService, 'fetchCurrentUser').mockResolvedValue(writerProfile);
  vi.spyOn(workspaceService, 'getCachedWorkspaceId').mockReturnValue('ws-1');
  vi.spyOn(workspaceService, 'getMyWorkspaces').mockResolvedValue([
    { id: 'ws-1', name: 'Tổ Vật Lý', myRole: 'writer' },
  ] as any);
  vi.spyOn(projectService, 'getProjects').mockResolvedValue([project99]);
  vi.spyOn(projectService, 'getProjectById').mockResolvedValue(project99);
  vi.spyOn(reviewService, 'getComments').mockResolvedValue([]);
  vi.spyOn(compositionService, 'get').mockRejectedValue(new Error('No composition'));
});

afterEach(() => {
  dismissAppToast();
  cleanup();
  vi.restoreAllMocks();
});

describe('signed-out routes', () => {
  it('opens the public application form at /dang-ky-to-chuc and the login screen elsewhere', () => {
    vi.spyOn(apiClient, 'getAuthToken').mockReturnValue(null);
    render(
      <MemoryRouter initialEntries={['/dang-ky-to-chuc']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Đăng ký không gian làm việc cho tổ chức' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Login' })).toBeNull();
    cleanup();

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Login' })).toBeTruthy();
  });
});

describe('React Router integration (AppRoutes)', () => {
  it('parses and builds canonical route paths cleanly', () => {
    expect(parseAppRoute('/writer/proj-99')).toEqual({ view: 'writer', projectId: 'proj-99' });
    expect(parseAppRoute('/library')).toEqual({ view: 'library' });
    expect(parseAppRoute('/admin')).toEqual({ view: 'admin' });
    expect(parseAppRoute('/unknown')).toBeNull();
    expect(buildAppRoute('producer', 'p1')).toBe('/producer/p1');
    expect(buildAppRoute('library')).toBe('/library');
  });

  it('automatically loads project on F5 / deep-link to /writer/proj-99', async () => {
    render(
      <MemoryRouter initialEntries={['/writer/proj-99']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByText('WriterStudio: Định luật Ôm Router')).toBeTruthy();
    expect(projectService.getProjectById).toHaveBeenCalledWith('proj-99');
  });

  it('blocks non-admin user from /admin via Role Guard and opens /library cleanly', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>
    );

    // Non-admin Writer should be redirected away from AdminPortal to their workspace dashboard
    expect(await screen.findByText(/Dashboard View/i)).toBeTruthy();
    expect(screen.queryByText('AdminPortal')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Go Library' }));
    expect(await screen.findByText('MediaLibraryView')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Go Dashboard' }));
    await waitFor(() => expect(screen.getByText(/Dashboard View/i)).toBeTruthy());
  });

  it('preserves YouTube OAuth callback on /workspaces/:id/settings and reopens YouTube modal', async () => {
    vi.spyOn(youtubeService, 'getConnection').mockResolvedValue({
      connected: true,
      channelTitle: 'Kênh STEM Router Test',
    });

    render(
      <MemoryRouter initialEntries={['/workspaces/ws-1/settings']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(await screen.findByText('Đã kết nối: Kênh STEM Router Test')).toBeTruthy();
    expect(await screen.findByText('Đã kết nối kênh YouTube "Kênh STEM Router Test".')).toBeTruthy();
  });
});
