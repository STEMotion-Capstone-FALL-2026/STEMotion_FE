import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { buildAppRoute, parseAppRoute } from './lib/appRoutes';
import { resetYouTubeReturnForTest, youtubeService } from './services/youtubeService';
import { dismissAppToast } from './lib/toast';
import { notificationService } from './services/notificationService';
import { sceneSaveQueue } from './services/sceneSaveQueue';
import { releaseEditLeases } from './hooks/useEditLease';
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
      <button onClick={p.onOpenManageMembersModal}>Go Members</button>
      <button onClick={p.onNavigateToDashboard}>Go Dashboard</button>
    </div>
  ),
}));
vi.mock('./hooks/useEditLease', async (load) => ({
  ...(await load<typeof import('./hooks/useEditLease')>()),
  releaseEditLeases: vi.fn(),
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
  WriterStudio: (p: any) => <div>WriterStudio: {p.script.title} <output aria-label="status">{p.script.scriptStatus}</output></div>,
}));
vi.mock('./components/views/MediaLibrary/MediaLibraryView', () => ({
  MediaLibraryView: () => <div>MediaLibraryView</div>,
}));
vi.mock('./components/views/Members/WorkspaceMembersView', () => ({
  WorkspaceMembersView: () => <div>WorkspaceMembersView</div>,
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
  vi.spyOn(notificationService, 'inbox').mockResolvedValue({ unread: 0, items: [] });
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
    expect(parseAppRoute('/members')).toEqual({ view: 'members' });
    expect(parseAppRoute('/admin')).toEqual({ view: 'admin' });
    expect(parseAppRoute('/unknown')).toBeNull();
    expect(buildAppRoute('producer', 'p1')).toBe('/producer/p1');
    expect(buildAppRoute('library')).toBe('/library');
    expect(buildAppRoute('members')).toBe('/members');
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

describe('a notification that arrives while the page is open', () => {
  const notice = { id: 'n1', projectId: 'proj-99', type: 'SCRIPT_CHANGES_REQUESTED', title: 'Cần chỉnh sửa', body: null,
    createdAt: new Date().toISOString(), read: false };
  const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
  const arrive = async () => {
    vi.mocked(notificationService.inbox).mockResolvedValue({ unread: 1, items: [notice] });
    await act(async () => { window.dispatchEvent(new Event('focus')); });
  };
  beforeEach(() => { vi.spyOn(notificationService, 'inbox').mockResolvedValue({ unread: 0, items: [] }); });

  it('refreshes the project list', async () => {
    open('/dashboard');
    await screen.findByText(/Dashboard View/);
    await waitFor(() => expect(notificationService.inbox).toHaveBeenCalled());
    const before = vi.mocked(projectService.getProjects).mock.calls.length;
    await arrive();
    await waitFor(() => expect(vi.mocked(projectService.getProjects).mock.calls.length).toBe(before + 1));
  });

  it('brings the open project to its new status', async () => {
    vi.mocked(projectService.getProjectById).mockResolvedValue({ ...project99, scriptStatus: 'IN_REVIEW' });
    open('/writer/proj-99');
    await waitFor(() => expect(screen.getByLabelText('status').textContent).toBe('IN_REVIEW'));
    vi.mocked(projectService.getProjectById).mockResolvedValue({ ...project99, scriptStatus: 'CHANGE_REQUESTED' });
    await arrive();
    await waitFor(() => expect(screen.getByLabelText('status').textContent).toBe('CHANGE_REQUESTED'));
  });

  it('leaves unsaved writing alone', async () => {
    open('/writer/proj-99');
    await waitFor(() => expect(screen.getByLabelText('status').textContent).toBe('DRAFT'));
    vi.spyOn(sceneSaveQueue, 'isDirty').mockReturnValue(true);
    vi.mocked(projectService.getProjectById).mockResolvedValue({ ...project99, scriptStatus: 'IN_REVIEW' });
    const loads = vi.mocked(projectService.getProjectById).mock.calls.length;
    await arrive();
    await waitFor(() => expect(vi.mocked(projectService.getProjectById).mock.calls.length).toBe(loads + 1));
    await act(async () => {});
    expect(screen.getByLabelText('status').textContent).toBe('DRAFT');
  });
});

describe('signing out', () => {
  it('gives the edit locks back before the session ends', async () => {
    const logout = vi.spyOn(authService, 'logout').mockImplementation(() => {});
    render(<MemoryRouter initialEntries={['/dashboard']}><AppRoutes /></MemoryRouter>);
    await screen.findByText(/Dashboard View/);
    vi.mocked(releaseEditLeases).mockClear();
    fireEvent.click(await screen.findByRole('button', { name: 'Tài khoản: Writer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    await screen.findByRole('button', { name: 'Login' });
    expect(vi.mocked(releaseEditLeases).mock.invocationCallOrder[0]).toBeLessThan(logout.mock.invocationCallOrder[0]);
  });
});

describe('moving between the library, the project list and administration', () => {
  it('takes an administrator to the project list, not back to administration', async () => {
    const admin = { id: 'a', name: 'Admin', email: 'a@stem.vn', systemRole: 'ADMIN' } as any;
    vi.mocked(authService.getCurrentUser).mockReturnValue(admin);
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue(admin);
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([{ id: 'ws-1', name: 'Tổ Vật Lý' }] as any);
    render(<MemoryRouter initialEntries={['/admin']}><AppRoutes /></MemoryRouter>);
    await screen.findByText('AdminPortal');
    fireEvent.click(screen.getByRole('button', { name: 'Go Dashboard' }));
    expect(await screen.findByText(/Dashboard View/)).toBeTruthy();
    expect(screen.queryByText('AdminPortal')).toBeNull();
  });

  it('still knows the role when the library is opened by its address', async () => {
    render(<MemoryRouter initialEntries={['/library']}><AppRoutes /></MemoryRouter>);
    await screen.findByText('MediaLibraryView');
    fireEvent.click(await screen.findByRole('button', { name: 'Tài khoản: Writer' }));
    await waitFor(() => expect(screen.getByText(/^Vai trò:/).textContent).toBe('Vai trò: Writer'));
  });

  it('opens the full-page members view directly instead of a modal', async () => {
    render(<MemoryRouter initialEntries={['/dashboard']}><AppRoutes /></MemoryRouter>);
    await screen.findByText(/Dashboard View/);
    fireEvent.click(screen.getByRole('button', { name: 'Go Members' }));
    expect(await screen.findByText('WorkspaceMembersView')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders WorkspaceMembersView directly on /members deep-link', async () => {
    render(<MemoryRouter initialEntries={['/members']}><AppRoutes /></MemoryRouter>);
    expect(await screen.findByText('WorkspaceMembersView')).toBeTruthy();
  });
});
