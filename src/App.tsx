import { useState, useEffect, useCallback, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { buildAppRoute, parseAppRoute } from './lib/appRoutes';
import { dismissAppToast, notifyError, notifySuccess, showAppToast } from './lib/toast';
import { formatErrorForUser } from './lib/errorMessages';
import { useToasts } from './hooks/useToasts';
import { useCompositionEditor } from './hooks/useCompositionEditor';
import { releaseEditLeases } from './hooks/useEditLease';
import { useRenderJobController } from './hooks/useRenderJobController';
import { useAiScriptAssistant } from './hooks/useAiScriptAssistant';
import { sceneSaveQueue } from './services/sceneSaveQueue';
import type { AppNotification } from './services/notificationService';
import { STEMScript, FeedbackComment } from './types/stem';
import { LoginScreen } from './components/LoginScreen';
import { WorkspaceApplicationForm } from './components/WorkspaceApplicationForm';
import { CurriculumOutcome, gradeLabel, lessonTopic } from './services/curriculumService';
import type { WorkspaceSummary } from './services/workspaceService';
import {
  apiClient,
  authService,
  workspaceService,
  projectService,
  scriptService,
  reviewService,
  AppView,
} from './services';

// Layout Components
import { HeaderNav } from './components/layout/HeaderNav';
import { roleHint, roleLabel } from './components/layout/roleLabel';
import { confirmAction } from './components/ui/confirm';
import { Notice } from './components/ui/Notice';
import { AppTopBar } from './components/layout/AppTopBar';
import { AppToaster } from './components/layout/ToastContainer';
import { SessionModals } from './components/layout/SessionModals';

// Studio Views
import { ProducerStudio } from './components/views/ProducerStudio/ProducerStudio';
import { EmptyScriptView } from './components/views/WriterStudio/EmptyScriptView';
import { WriterStudio } from './components/views/WriterStudio/WriterStudio';
import { ReviewerStudio } from './components/views/ReviewerStudio/ReviewerStudio';
import { AdminPortal } from './components/views/AdminPortal/AdminPortal';
import { MediaLibraryView } from './components/views/MediaLibrary/MediaLibraryView';
import { WorkspaceMembersView } from './components/views/Members/WorkspaceMembersView';
import { ProjectDashboardView } from './components/views/ProjectDashboard/ProjectDashboardView';

// Modals & Helpers
import type { PendingDraft } from './components/modals/DraftReviewModal';
import { clearYouTubeReturn, peekYouTubeReturn } from './services/youtubeService';
import { canRoleOpenProject } from './lib/pipeline';
import { WithdrawPublicationBar } from './components/production/WithdrawPublicationBar';
import { describeWithdrawal } from './components/production/withdrawalText';

/** Shape the studio renders before the first script arrives. */
const EMPTY_SCRIPT: STEMScript = {
  id: '',
  title: '',
  subject: 'Math',
  gradeLevel: '',
  totalDurationSeconds: 0,
  scriptStatus: 'DRAFT',
  videoStatus: 'NOT_RENDERED',
  fps: 30,
  scenes: [],
  createdAt: new Date().toISOString(),
};

export function AppRoutes() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(apiClient.getAuthToken()));
  const navigate = useNavigate();

  const endSession = useCallback(() => {
    dismissAppToast();
    clearYouTubeReturn();
    // While the token still works: the server would otherwise keep the project locked until the lease expires.
    if (apiClient.getAuthToken()) releaseEditLeases();
    authService.logout();
    sceneSaveQueue.clearSession();
    setIsAuthenticated(false);
    navigate('/', { replace: true });
  }, [navigate]);

  useEffect(() => {
    window.addEventListener('stemotion:unauthorized', endSession);
    return () => window.removeEventListener('stemotion:unauthorized', endSession);
  }, [endSession]);

  if (!isAuthenticated) {
    const login = (
      <LoginScreen
        onAuthenticated={() => {
          dismissAppToast();
          setIsAuthenticated(true);
        }}
      />
    );
    return (
      <>
        <Routes>
          {/* An organisation applies for a workspace without an account. */}
          <Route path="/dang-ky-to-chuc" element={<WorkspaceApplicationForm />} />
          <Route path="*" element={login} />
        </Routes>
        <AppToaster />
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/dashboard" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/library" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/members" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/admin" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/writer/:projectId?" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/reviewer/:projectId?" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/producer/:projectId?" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="/workspaces/:workspaceId/settings" element={<SessionWorkspace onLogout={endSession} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AppToaster />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

function SessionWorkspace({ onLogout }: { onLogout: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const locationPathRef = useRef(location.pathname);
  locationPathRef.current = location.pathname;
  const hasBootstrappedWorkspace = useRef(false);
  const lastAutoLoadedProjectRef = useRef<string | null>(null);
  const openingPathRef = useRef<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(false);

  const [currentRole, setCurrentRole] = useState<AppView>(() =>
    authService.getCurrentUser().systemRole === 'ADMIN' ? 'admin' : 'dashboard'
  );
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [profileOpen, setProfileOpen] = useState(false);

  const [workspaceRole, setWorkspaceRole] = useState<AppView | null>(null);
  const [workspaceChoices, setWorkspaceChoices] = useState<WorkspaceSummary[] | null>(null);

  // Multi-workspace state
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [activeGroup, setActiveGroup] = useState<{ id?: string; name: string; code: string }>({
    name: '',
    code: '',
  });
  const [isLeader, setIsLeader] = useState(false);
  const [hasNoWorkspace, setHasNoWorkspace] = useState(false);

  // Central Dynamic Script State (Single Source of Truth)
  const [script, setScript] = useState<STEMScript>(EMPTY_SCRIPT);
  const activeProjectId = useRef(script.id);
  activeProjectId.current = script.id;
  const openScript = useRef(script);
  openScript.current = script;

  const [projectsList, setProjectsList] = useState<STEMScript[]>([]);
  const [isInStudio, setIsInStudio] = useState<boolean>(false);
  const isInStudioRef = useRef(isInStudio);
  isInStudioRef.current = isInStudio;
  const [isLibraryView, setIsLibraryView] = useState(false);
  const [isMembersView, setIsMembersView] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  /** A studio with its script open gets the full width; the sidebar becomes a drawer. */
  const studioOpen = isInStudio && !isLibraryView && !isMembersView && currentRole !== 'admin' && script.scenes.length > 0;
  const openProjectRequest = useRef(0);
  const [isFetchingProjects, setIsFetchingProjects] = useState<boolean>(false);
  const [activeSceneId, setActiveSceneId] = useState<string>('');
  const [comments, setComments] = useState<FeedbackComment[]>([]);

  // Modals state
  const [isCreateProjectModalOpen, setIsCreateProjectModalOpen] = useState(false);
  /** A topic typed on the dashboard, handed to the create dialog. */
  const [createProjectTopic, setCreateProjectTopic] = useState('');
  const openCreateProject = (topic?: string) => {
    setCreateProjectTopic(topic ?? '');
    setIsCreateProjectModalOpen(true);
  };
  const [isProposeOpen, setIsProposeOpen] = useState(false);
  const [isLeaderDashboardOpen, setIsLeaderDashboardOpen] = useState(false);
  const [teamProject, setTeamProject] = useState<{ id: string; title: string } | null>(null);
  const [isCreateWorkspaceModalOpen, setIsCreateWorkspaceModalOpen] = useState(false);
  const [youtubeModal, setYoutubeModal] = useState<{ workspaceId: string; announce: boolean } | null>(null);

  useEffect(() => {
    if (peekYouTubeReturn(location.pathname) && /^\/workspaces\/[^/]+\/settings\/?$/.test(location.pathname)) {
      navigate('/', { replace: true });
    }
  }, [location.pathname, navigate]);

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(
    Boolean(currentUser.requiresPasswordChange)
  );
  const [isVersionDiffModalOpen, setIsVersionDiffModalOpen] = useState(false);
  const [isSwapAssetModalOpen, setIsSwapAssetModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [reviewerMode, setReviewerMode] = useState<'script' | 'video'>('script');
  const [dashboardScope, setDashboardScope] = useState<'WORKSPACE' | 'MINE'>('WORKSPACE');
  const [pendingDraft, setPendingDraft] = useState<
    (PendingDraft & { outcome: CurriculumOutcome; requestId?: string }) | null
  >(null);

  const { showToast } = useToasts();

  // Domain hooks: Composition/Script editing, Render Job lifecycle, AI Assistant
  const editor = useCompositionEditor({
    script,
    setScript,
    activeProjectIdRef: activeProjectId,
    activeSceneId,
    setActiveSceneId,
    currentRole,
    systemRole: currentUser.systemRole,
    showToast,
  });

  const renderJob = useRenderJobController({
    script,
    inProduction: editor.inProduction,
    flushComposition: editor.flushComposition,
    isBusy: editor.isBusy,
    setScript,
    showToast,
  });

  const aiAssistant = useAiScriptAssistant({
    onSaved: draft => {
      setScript(draft);
      setActiveSceneId(id => draft.scenes.some(scene => scene.id === id) ? id : draft.scenes[0].id);
    },
    script,
    activeProjectIdRef: activeProjectId,
    showToast,
  });

  const leaveLibraryAndAdmin = (nextRole?: AppView) => {
    setIsLibraryView(false);
    setIsMembersView(false);
    setIsInStudio(false);
    lastAutoLoadedProjectRef.current = null;
    if (nextRole) {
      setCurrentRole(nextRole);
      navigate(buildAppRoute(nextRole));
      return;
    }
    const studioRole =
      currentUser.systemRole !== 'ADMIN' &&
      workspaceRole &&
      workspaceRole !== 'admin' &&
      workspaceRole !== 'library' &&
      workspaceRole !== 'members'
        ? workspaceRole
        : 'dashboard';
    setCurrentRole(studioRole);
    navigate(buildAppRoute(studioRole));
  };

  const openMembersView = async () => {
    if (hasNoWorkspace) return;
    if (!(await editor.saveBeforeLeave())) return;
    setIsLibraryView(false);
    setIsMembersView(true);
    setIsInStudio(false);
    lastAutoLoadedProjectRef.current = null;
    navigate('/members');
  };

  const handleRoleChange = async (role: AppView) => {
    if (role === 'library') {
      if (!(await editor.saveBeforeLeave())) return;
      setIsLibraryView(true);
      setIsMembersView(false);
      setIsInStudio(false);
      lastAutoLoadedProjectRef.current = null;
      navigate('/library');
      return;
    }
    if (role === 'members') {
      await openMembersView();
      return;
    }
    if (currentUser.systemRole !== 'ADMIN' && role !== workspaceRole) return;
    if (!(await editor.saveBeforeLeave())) return;
    setIsLibraryView(false);
    setIsMembersView(false);
    setCurrentRole(role);
    if (role === 'admin') {
      setIsInStudio(false);
      lastAutoLoadedProjectRef.current = null;
      navigate('/admin');
      return;
    }
    if (isInStudio && script.id && (role === 'writer' || role === 'reviewer' || role === 'producer')) {
      navigate(buildAppRoute(role, script.id));
    } else {
      navigate(buildAppRoute(role));
    }
  };

  // ---- Load the studio from the backend -----------------------------------
  const bootstrapRequest = useRef(0);
  const projectListRequest = useRef(0);

  const bootstrapFromApi = useCallback(async () => {
    const request = ++bootstrapRequest.current;
    const listRequest = ++projectListRequest.current;
    setDashboardScope('WORKSPACE');
    setProjectsList([]);
    setIsFetchingProjects(false);
    setIsBootstrapping(true);
    try {
      const profile = await authService.fetchCurrentUser();
      if (request !== bootstrapRequest.current) return;
      setCurrentUser(profile);
      if (profile.requiresPasswordChange) {
        setActiveGroup((prev) => (prev.name ? prev : { name: 'Đang chờ đổi mật khẩu', code: '------' }));
        setIsChangePasswordModalOpen(true);
        return;
      }

      const remembered = peekYouTubeReturn(locationPathRef.current) ?? workspaceService.getCachedWorkspaceId();
      const myWorkspaces =
        profile.systemRole === 'ADMIN'
          ? await workspaceService.getAllWorkspaces()
          : await workspaceService.getMyWorkspaces(true);

      if (request !== bootstrapRequest.current) return;
      if (myWorkspaces.length > 0) {
        setHasNoWorkspace(false);
        const rememberedMatch = remembered ? myWorkspaces.find((w) => w.id === remembered) : undefined;
        const active = rememberedMatch ?? myWorkspaces.find((w) => w.status === 'ACTIVE') ?? myWorkspaces[0];
        const needsWorkspacePicker =
          profile.systemRole !== 'ADMIN' && myWorkspaces.length > 1 && !rememberedMatch;
        if (!needsWorkspacePicker) {
          workspaceService.setActiveWorkspaceId(active.id);
        }
        const wsList = myWorkspaces.map((w) => ({
          id: w.id,
          name: w.name,
          department: w.department || '',
          membersCount: w.membersCount,
          activeProjects: w.activeProjects,
          myRole: w.myRole,
          isLeader: w.isLeader,
          status: w.status,
          statusReason: w.statusReason,
        }));
        setWorkspaces(wsList);
        setActiveGroup({ id: active.id, name: active.name, code: active.id.slice(0, 6) });
        setIsLeader(Boolean(active.isLeader));
        setWorkspaceRole(active.myRole ?? null);
        const returned = peekYouTubeReturn();
        if (returned) {
          clearYouTubeReturn();
          if (active.id === returned) setYoutubeModal({ workspaceId: returned, announce: true });
          else showToast('Bạn không thuộc không gian làm việc vừa kết nối kênh YouTube.', 'warn');
        }

        if (needsWorkspacePicker) {
          setWorkspaceChoices(myWorkspaces);
          return;
        }
        setWorkspaceChoices(null);

        const deepRoute = parseAppRoute(locationPathRef.current);
        if (!deepRoute) {
          if (profile.systemRole === 'ADMIN') {
            setCurrentRole((prev) =>
              prev === 'writer' || prev === 'reviewer' || prev === 'producer' ? prev : 'admin'
            );
          } else if (active.myRole) {
            setCurrentRole(active.myRole);
          } else {
            setCurrentRole('dashboard');
          }
        }

        hasBootstrappedWorkspace.current = true;
        const list = await projectService.getProjects();
        if (request !== bootstrapRequest.current || listRequest !== projectListRequest.current) return;
        setProjectsList(list);
        if (list.length === 0 && !deepRoute?.projectId) {
          setScript(EMPTY_SCRIPT);
          setComments([]);
          setActiveSceneId('');
        }
      } else {
        setHasNoWorkspace(true);
        hasBootstrappedWorkspace.current = true;
        setWorkspaces([]);
        setActiveGroup({ name: 'Chưa có không gian làm việc', code: '------' });
        setIsLeader(false);
        setWorkspaceRole(null);
        setScript(EMPTY_SCRIPT);
        setComments([]);
        setActiveSceneId('');
        if (profile.systemRole === 'ADMIN') {
          setCurrentRole('admin');
          showToast('Chưa có không gian làm việc nào. Hãy tạo ở tab Người dùng.', 'warn');
        }
      }
    } catch (error: any) {
      if (request !== bootstrapRequest.current) return;
      console.error('[bootstrap] Không tải được dữ liệu từ backend:', error);
      if (error?.status === 401) {
        showToast('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.', 'warn');
      } else {
        showToast('Không tải được dữ liệu. Hãy kiểm tra mạng rồi tải lại trang.', 'error');
      }
    } finally {
      if (request === bootstrapRequest.current) setIsBootstrapping(false);
    }
  }, [showToast]);

  useEffect(() => {
    void bootstrapFromApi();
    return () => {
      bootstrapRequest.current++;
      projectListRequest.current++;
    };
  }, [bootstrapFromApi]);

  useEffect(() => {
    const onPasswordChangeReq = () => {
      setIsChangePasswordModalOpen(true);
    };
    const onWorkspaceChanged = (e: any) => {
      const wsId = e.detail?.workspaceId;
      if (wsId) {
        workspaceService.setActiveWorkspaceId(wsId);
        void bootstrapFromApi();
      }
    };
    window.addEventListener('stemotion:password-change-required', onPasswordChangeReq);
    window.addEventListener('stemotion:workspace-changed', onWorkspaceChanged);
    return () => {
      window.removeEventListener('stemotion:password-change-required', onPasswordChangeReq);
      window.removeEventListener('stemotion:workspace-changed', onWorkspaceChanged);
    };
  }, [bootstrapFromApi]);

  // Keep projectsList synchronized with the active script so Dashboard reflects changes immediately
  useEffect(() => {
    if (!script.id) return;
    setProjectsList((prev) => prev.map((p) => (p.id === script.id ? { ...p, ...script } : p)));
  }, [script]);

  // Reviewer add comment dynamically
  const [newCommentInput, setNewCommentInput] = useState('');
  const commentPending = useRef(false);
  const [isAddingComment, setIsAddingComment] = useState(false);

  const handleAddComment = async (currentSec: number, file?: File | null): Promise<boolean> => {
    if (!newCommentInput.trim() || commentPending.current) return false;
    commentPending.current = true;
    setIsAddingComment(true);
    const projectId = script.id;
    try {
      const newC = await reviewService.addComment(script.id, {
        author: currentUser.name,
        avatar: currentUser.name.slice(0, 2).toUpperCase(),
        role: 'Reviewer',
        timestampSec: Math.round(currentSec * 10) / 10,
        sceneId: reviewerMode === 'script' ? editor.selectedScene?.id : undefined,
        content: newCommentInput.trim(),
        status: 'OPEN',
        createdAt: 'Vừa xong',
      }, file);
      if (activeProjectId.current !== projectId) return true;
      setComments((prev) => [...prev, newC]);
      setNewCommentInput('');
      showToast('Đã thêm nhận xét.', 'success');
      return true;
    } catch (error: any) {
      showToast(formatErrorForUser(error, 'Không gửi được nhận xét. Nội dung vẫn còn, hãy thử lại.'), 'error');
      return false;
    } finally {
      commentPending.current = false;
      setIsAddingComment(false);
    }
  };

  const recordDraftDecision = async (requestId: string | undefined, decision: 'ACCEPTED' | 'IGNORED') => {
    if (!requestId) return;
    try {
      await scriptService.decideAiRequest(requestId, decision);
    } catch {
      showToast('Đã tạo dự án, nhưng chưa ghi lại được lựa chọn với gợi ý AI.', 'warn');
    }
  };

  const refreshProjectsList = async (overrideScope?: 'WORKSPACE' | 'MINE', quiet = false) => {
    const scopeToUse = overrideScope || dashboardScope;
    const request = ++projectListRequest.current;
    if (!quiet) setIsFetchingProjects(true);
    try {
      const list =
        scopeToUse === 'MINE' ? await projectService.getMyScripts() : await projectService.getProjects();
      if (request === projectListRequest.current) setProjectsList(list);
    } catch (e: any) {
      if (!quiet && request === projectListRequest.current) {
        showToast(formatErrorForUser(e, 'Không làm mới được danh sách. Hãy thử lại.'), 'error');
      }
    } finally {
      if (request === projectListRequest.current) setIsFetchingProjects(false);
    }
  };

  /** Someone else moved a project on: show it in the list and in the open studio, without a reload. */
  const showNews = async (notices: AppNotification[]) => {
    void refreshProjectsList(undefined, true);
    const id = script.id;
    if (!isInStudio || !id || !notices.some((notice) => notice.projectId === id)) return;
    try {
      const [full, loadedComments] = await Promise.all([projectService.getProjectById(id), reviewService.getComments(id)]);
      if (activeProjectId.current !== id) return;
      setComments(loadedComments);
      // Unsaved writing stays on screen; saving it reports the conflict.
      if (sceneSaveQueue.isDirty(id)) return;
      const { scriptStatus, videoStatus } = openScript.current;
      if (scriptStatus === full.scriptStatus && videoStatus === full.videoStatus) return;
      setScript(full);
      setActiveSceneId((sceneId) => (full.scenes.some((sc) => sc.id === sceneId) ? sceneId : full.scenes[0]?.id || ''));
    } catch {
      // The notice itself is on the bell; opening it loads the project and reports any error.
    }
  };

  /**
   * Archiving is kept to the project's owner, the workspace Leader and Admins (canArchiveProject in
   * the back end). The list row carries the owner's name only, so the owner is recognised by the
   * "Mine" scope or by name; the back end still decides.
   */
  const canArchiveProject = (project: STEMScript) =>
    currentUser.systemRole === 'ADMIN' ||
    isLeader ||
    dashboardScope === 'MINE' ||
    (Boolean(project.ownerName) && project.ownerName === currentUser.name);

  const archiveProject = async (project: STEMScript) => {
    if (!(await confirmAction({
      title: `Lưu trữ dự án "${project.title}"?`,
      message: 'Dự án sẽ rời khỏi kho kịch bản của mọi thành viên. Lịch sử trạng thái vẫn được giữ.',
      confirmLabel: 'Lưu trữ dự án',
      danger: true,
    }))) return;
    try {
      await projectService.deleteProject(project.id);
      notifySuccess(`Đã lưu trữ dự án "${project.title}".`);
      await refreshProjectsList();
    } catch (e) {
      notifyError(e, 'Không lưu trữ được dự án. Hãy thử lại.');
    }
  };

  const handleScopeChange = (newScope: 'WORKSPACE' | 'MINE') => {
    setDashboardScope(newScope);
    void refreshProjectsList(newScope);
  };

  const openProject = useCallback(async (projectId: string, roleOverride?: AppView) => {
    if (!(await editor.saveBeforeLeave())) return;
    const targetRole = roleOverride ?? currentRole;
    const request = ++openProjectRequest.current;
    try {
      const full = await projectService.getProjectById(projectId);
      const loadedComments = await reviewService.getComments(full.id);
      if (request !== openProjectRequest.current) return;
      const gate = canRoleOpenProject(targetRole, full);
      if (!gate.allowed) {
        showToast(gate.message || 'Không mở được kịch bản với vai trò hiện tại.', 'warn');
        if (parseAppRoute(locationPathRef.current)?.projectId) {
          navigate(buildAppRoute(workspaceRole || 'dashboard'), { replace: true });
        }
        return;
      }

      if (targetRole === 'reviewer') {
        const isVideoReady =
          full.videoStatus === 'IN_QA' || full.videoStatus === 'APPROVED' || full.videoStatus === 'PUBLISHED' ||
          full.videoStatus === 'WITHDRAWN';
        setReviewerMode(isVideoReady ? 'video' : 'script');
      }

      setScript(full);
      setNewCommentInput('');
      setActiveSceneId(full.scenes?.[0]?.id || '');
      setComments(loadedComments);
      setIsLibraryView(false);
      setIsMembersView(false);
      setIsInStudio(true);
      lastAutoLoadedProjectRef.current = full.id;

      const studioView =
        targetRole === 'writer' || targetRole === 'reviewer' || targetRole === 'producer'
          ? targetRole
          : workspaceRole === 'writer' || workspaceRole === 'reviewer' || workspaceRole === 'producer'
          ? workspaceRole
          : 'writer';
      const targetUrl = buildAppRoute(studioView, full.id);
      if (locationPathRef.current !== targetUrl) {
        openingPathRef.current = targetUrl;
        navigate(targetUrl);
      }
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không mở được dự án. Hãy thử lại.'), 'error');
    }
  }, [currentRole, editor, navigate, showToast, workspaceRole]);

  const openProjectRef = useRef<((projectId: string, roleOverride?: AppView) => Promise<void>) | null>(null);
  openProjectRef.current = openProject;

  // Synchronize React Router URL (including Back/Forward & F5 deep-links) with SessionWorkspace state
  useEffect(() => {
    if (isBootstrapping || !hasBootstrappedWorkspace.current) return;
    // A project was just opened and its URL is still on its way: acting on the older path would close it again.
    if (openingPathRef.current && lastAutoLoadedProjectRef.current && location.pathname !== openingPathRef.current) return;
    openingPathRef.current = null;
    const parsed = parseAppRoute(location.pathname);

    if (!parsed) {
      const defaultPath =
        currentUser.systemRole === 'ADMIN'
          ? '/admin'
          : buildAppRoute(workspaceRole || 'dashboard');
      if (location.pathname !== defaultPath) {
        navigate(defaultPath, { replace: true });
      }
      return;
    }

    // Role Guard for direct URL entry
    if (parsed.view === 'admin' && currentUser.systemRole !== 'ADMIN') {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (
      (parsed.view === 'writer' || parsed.view === 'reviewer' || parsed.view === 'producer') &&
      currentUser.systemRole !== 'ADMIN' &&
      workspaceRole &&
      parsed.view !== workspaceRole
    ) {
      navigate(buildAppRoute(workspaceRole), { replace: true });
      return;
    }

    if (parsed.view === 'library') {
      setIsLibraryView(true);
      setIsMembersView(false);
      if (currentUser.systemRole !== 'ADMIN' && workspaceRole) setCurrentRole(workspaceRole);
      setIsInStudio(false);
      lastAutoLoadedProjectRef.current = null;
      return;
    }

    if (parsed.view === 'members') {
      setIsLibraryView(false);
      setIsMembersView(true);
      if (currentUser.systemRole !== 'ADMIN' && workspaceRole) setCurrentRole(workspaceRole);
      setIsInStudio(false);
      lastAutoLoadedProjectRef.current = null;
      return;
    }

    if (parsed.view === 'admin') {
      setIsLibraryView(false);
      setIsMembersView(false);
      setIsInStudio(false);
      setCurrentRole('admin');
      lastAutoLoadedProjectRef.current = null;
      return;
    }

    if (parsed.view === 'dashboard') {
      setIsLibraryView(false);
      setIsMembersView(false);
      setIsInStudio(false);
      setCurrentRole(workspaceRole || 'dashboard');
      lastAutoLoadedProjectRef.current = null;
      return;
    }

    // Studio role route: /writer/:projectId? | /reviewer/:projectId? | /producer/:projectId?
    setIsLibraryView(false);
    setIsMembersView(false);
    setCurrentRole(parsed.view);
    if (parsed.projectId) {
      const alreadyOpen = isInStudioRef.current && activeProjectId.current === parsed.projectId;
      if (!alreadyOpen && lastAutoLoadedProjectRef.current !== parsed.projectId) {
        lastAutoLoadedProjectRef.current = parsed.projectId;
        void openProjectRef.current?.(parsed.projectId, parsed.view);
      }
    } else {
      lastAutoLoadedProjectRef.current = null;
      setIsInStudio(false);
    }
  }, [
    location.pathname,
    isBootstrapping,
    currentUser.systemRole,
    workspaceRole,
    navigate,
  ]);

  const openNewProject = (newScript: STEMScript) => {
    setScript(newScript);
    setActiveSceneId(newScript.scenes[0]?.id || '');
    setCurrentRole('writer');
    setIsInStudio(true);
    lastAutoLoadedProjectRef.current = newScript.id;
    navigate(buildAppRoute('writer', newScript.id));
    void refreshProjectsList();
  };

  const acceptDraft = async () => {
    if (!pendingDraft) return;
    const newScript = await projectService.createProject({
      title: pendingDraft.title,
      curriculumCode: pendingDraft.outcome.code,
      scenes: pendingDraft.scenes,
    });
    await recordDraftDecision(pendingDraft.requestId, 'ACCEPTED');
    setPendingDraft(null);
    openNewProject(newScript);
    showToast(
      `Đã tạo dự án "${newScript.title}" từ bản nháp AI. Hãy đọc và chỉnh lại trước khi gửi duyệt.`,
      'success'
    );
  };

  const ignoreDraft = async () => {
    if (!pendingDraft) return;
    try {
      const newScript = await projectService.createProject({
        title: pendingDraft.title,
        curriculumCode: pendingDraft.outcome.code,
      });
      await recordDraftDecision(pendingDraft.requestId, 'IGNORED');
      setPendingDraft(null);
      openNewProject(newScript);
      showToast(`Đã tạo dự án "${newScript.title}", không dùng bản nháp AI.`, 'success');
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không tạo được dự án. Hãy thử lại.'), 'error');
    }
  };

  const handleCreateNewProject = async (
    title: string,
    outcome: CurriculumOutcome,
    useAi: boolean = true,
    targetDurationSec: number = 0,
    approach?: string
  ) => {
    try {
      if (!(await editor.saveBeforeLeave())) {
        throw new Error('Chưa lưu được dự án đang mở. Hãy lưu lại trước khi tạo dự án khác.');
      }
      if (useAi) {
        showToast(`AI đang soạn bản nháp cho "${title}"…`, 'info');
        const aiDraft = await scriptService.generateScriptWithAI(lessonTopic(title, outcome), outcome.subject, gradeLabel(outcome), targetDurationSec, approach);
        setPendingDraft({
          title,
          scenes: aiDraft.scenes,
          approachName: aiDraft.approachName,
          flow: aiDraft.flow,
          outcome,
          requestId: aiDraft.aiRequestId,
        });
        return;
      }
      const newScript = await projectService.createProject({
        title,
        curriculumCode: outcome.code,
      });
      setScript(newScript);
      setActiveSceneId(newScript.scenes[0]?.id || '');
      setCurrentRole('writer');
      setIsInStudio(true);
      lastAutoLoadedProjectRef.current = newScript.id;
      navigate(buildAppRoute('writer', newScript.id));
      void refreshProjectsList();
      showToast(`Đã tạo dự án "${title}".`);
    } catch (err: any) {
      console.error('Error creating project:', err);
      throw err;
    }
  };

  const editorActionsRef = useRef({
    retrySave: editor.retrySave,
    loadComposition: editor.loadComposition,
    handleReloadScript: editor.handleReloadScript,
  });
  editorActionsRef.current = {
    retrySave: editor.retrySave,
    loadComposition: editor.loadComposition,
    handleReloadScript: editor.handleReloadScript,
  };

  useEffect(() => {
    const AUTOSAVE_TOAST_ID = 'stemotion-autosave-status';
    const isSaving = editor.writerSaving || editor.isSavingComposition;

    if (editor.saveError) {
      showAppToast(editor.saveError, 'error', {
        id: AUTOSAVE_TOAST_ID,
        title: editor.saveConflict ? 'Có bản mới hơn' : 'Chưa lưu được',
        duration: Infinity,
        action: editor.saveConflict
          ? {
              label: editor.inProduction ? 'Tải bản dựng mới nhất' : 'Tải bản nháp mới nhất',
              onClick: () => {
                void confirmAction({
                  title: editor.inProduction ? 'Tải bản dựng mới nhất?' : 'Tải bản nháp mới nhất?',
                  message: 'Phần bạn đang sửa mà chưa lưu được sẽ bị thay bằng bản mới. Hãy chép lại nội dung cần giữ trước.',
                  confirmLabel: 'Tải bản mới',
                  danger: true,
                }).then((yes) => {
                  if (!yes) return;
                  if (editor.inProduction) void editorActionsRef.current.loadComposition(script.id);
                  else void editorActionsRef.current.handleReloadScript(script.id);
                });
              },
            }
          : {
              label: 'Thử lưu lại',
              disabled: isSaving,
              onClick: () => void editorActionsRef.current.retrySave(),
            },
      });
      return;
    }

    if (isSaving) {
      showAppToast('Đang lưu thay đổi…', 'info', {
        id: AUTOSAVE_TOAST_ID,
        loading: true,
        duration: Infinity,
      });
      return;
    }

    dismissAppToast(AUTOSAVE_TOAST_ID);
  }, [
    editor.saveError,
    editor.saveConflict,
    editor.writerSaving,
    editor.isSavingComposition,
    editor.inProduction,
    script.id,
  ]);

  useEffect(() => () => dismissAppToast('stemotion-autosave-status'), []);

  const activeWorkspaceObj = workspaces.find((w) => w.id === activeGroup.id);
  const isWorkspaceReadOnly = Boolean(activeWorkspaceObj?.status && activeWorkspaceObj.status !== 'ACTIVE');
  const canPublishCurrent = !isWorkspaceReadOnly && (currentRole === 'producer' || currentUser.systemRole === 'ADMIN');

  return (
    <div className="flex h-screen w-full bg-white text-slate-900 overflow-hidden font-ui">
      {isBootstrapping && (
        <div className="fixed top-0 left-0 right-0 z-[60] h-1 bg-brand-100 overflow-hidden">
          <div className="h-full w-1/3 bg-brand-600 animate-pulse" />
        </div>
      )}

      {/* Top Header Navigation */}
      <HeaderNav
        currentRole={currentRole}
        accountRole={currentUser.systemRole}
        isLeader={isLeader}
        mobileOpen={isNavOpen}
        onCloseMobile={() => setIsNavOpen(false)}
        collapsed={studioOpen}
        onOpenMobile={() => setIsNavOpen(true)}
        onRoleChange={handleRoleChange}
        activeGroup={activeGroup}
        hasNoWorkspace={hasNoWorkspace}
        groups={workspaces}
        onSelectGroup={async (workspaceId) => {
          if (!workspaces.some((workspace) => workspace.id === workspaceId) || isBootstrapping) return;
          if (!(await editor.saveBeforeLeave())) return;
          openProjectRequest.current++;
          workspaceService.setActiveWorkspaceId(workspaceId);
          setScript(EMPTY_SCRIPT);
          setComments([]);
          setActiveSceneId('');
          const stayOnMembers = isMembersView;
          setIsInStudio(false);
          setIsLibraryView(false);
          setIsMembersView(stayOnMembers);
          lastAutoLoadedProjectRef.current = null;
          navigate(stayOnMembers ? '/members' : '/dashboard', { replace: true });
          void bootstrapFromApi();
        }}
        onOpenManageMembersModal={hasNoWorkspace ? undefined : () => void openMembersView()}
        onOpenYouTubeChannel={
          workspaces.length > 0
            ? () => {
                const id = workspaceService.getCachedWorkspaceId() || workspaces[0]?.id;
                if (id) setYoutubeModal({ workspaceId: id, announce: false });
              }
            : undefined
        }
        onOpenCreateProjectModal={!isWorkspaceReadOnly && !hasNoWorkspace ? () => openCreateProject() : undefined}
        onCreateWorkspace={async () => {
          if (await editor.saveBeforeLeave()) setIsCreateWorkspaceModalOpen(true);
        }}
        onNavigateToDashboard={async () => {
          if (!(await editor.saveBeforeLeave())) return;
          leaveLibraryAndAdmin();
          setIsInStudio(false);
        }}
        isInStudio={isInStudio}
        isLibraryView={isLibraryView}
        isMembersView={isMembersView}
        isBootstrapping={isBootstrapping}
      />
      <div className="flex-1 min-w-0 flex flex-col">
      <AppTopBar
        workspaceName={activeGroup.name}
        section={
          isMembersView ? 'Thành viên'
            : isLibraryView ? 'Thư viện video'
            : currentRole === 'admin' ? 'Quản trị hệ thống'
            : isInStudio && currentRole === 'writer' ? 'Soạn kịch bản'
            : isInStudio && currentRole === 'reviewer' ? 'Thẩm định'
            : isInStudio && currentRole === 'producer' ? 'Dựng video'
            : 'Kho kịch bản'
        }
        projectTitle={isInStudio && !isLibraryView && !isMembersView && currentRole !== 'admin' ? script.title || undefined : undefined}
        onOpenNav={() => setIsNavOpen(true)}
        navCollapsed={studioOpen}
        onCreateProject={!isWorkspaceReadOnly && currentRole === 'writer' && !isLibraryView && !isMembersView && !isInStudio && !hasNoWorkspace ? () => openCreateProject() : undefined}
        userName={currentUser.name}
        userEmail={currentUser.accountLabel || currentUser.username || currentUser.googleEmail || currentUser.email}
        roleText={roleLabel(currentUser.systemRole, currentRole, isLeader)}
        roleHint={roleHint(currentUser.systemRole, currentRole)}
        notificationsPaused={Boolean(currentUser.requiresPasswordChange)}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={async () => {
          if (!(await editor.saveBeforeLeave())) return;
          onLogout();
        }}
        onNews={(notices) => void showNews(notices)}
        onOpenProject={(projectId) => {
          const studio = (role: AppView | null): role is AppView =>
            role === 'writer' || role === 'reviewer' || role === 'producer';
          void openProject(projectId, studio(currentRole) ? currentRole : studio(workspaceRole) ? workspaceRole : 'reviewer');
        }}
      />
      <div className="app-sheet flex-1 min-h-0 flex flex-col overflow-hidden bg-white">
      {(() => {
        // BR-NEW-D: an INACTIVE or ARCHIVED workspace can be opened but nothing in it can change.
        const ws = workspaces.find((w) => w.id === activeGroup.id);
        if (!ws || !ws.status || ws.status === 'ACTIVE') return null;
        return (
          <Notice tone="warn" bar title={`Không gian làm việc "${ws.name}" ${ws.status === 'ARCHIVED' ? 'đã lưu trữ' : 'đang tạm ngưng'}.`}>
            Chỉ xem được, không tạo, sửa, duyệt hay xuất bản.{ws.statusReason ? ` Lý do: ${ws.statusReason}.` : ''}
          </Notice>
        );
      })()}

      {isInStudio && !isLibraryView && !isMembersView && script.id && (
        <WithdrawPublicationBar
          projectId={script.id}
          videoStatus={script.videoStatus}
          canWithdraw={!isWorkspaceReadOnly && (currentUser.systemRole === 'ADMIN' || isLeader || workspaceRole === 'reviewer')}
          onWithdrawn={(result) => {
            setScript((prev) => (prev.id === result.projectId ? { ...prev, videoStatus: 'WITHDRAWN' } : prev));
            void refreshProjectsList();
            const summary = describeWithdrawal(result);
            showToast(summary.text, summary.warn ? 'warn' : 'success');
          }}
        />
      )}

      {hasNoWorkspace && currentUser.systemRole !== 'ADMIN' && (
        <main className="flex flex-1 items-center justify-center overflow-y-auto bg-slate-50 p-6 text-sm text-slate-800">
          <div className="card w-full max-w-lg space-y-4 !p-6">
            <h2 className="heading-page">Bạn chưa ở trong không gian làm việc nào</h2>
            <div className="panel space-y-1">
              <h3 className="heading-section">Trường của bạn đã dùng STEMotion</h3>
              <p>Nhờ Trưởng nhóm thêm tài khoản <b className="break-all font-semibold">{currentUser.googleEmail || currentUser.username || currentUser.email}</b> vào không gian làm việc, rồi bấm "Kiểm tra lại".</p>
            </div>
            <div className="panel space-y-1">
              <h3 className="heading-section">Trường của bạn chưa dùng</h3>
              <p>Gửi đơn đăng ký cho tổ chức. Đơn gửi được khi đã đăng xuất.</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => { onLogout(); navigate('/dang-ky-to-chuc'); }}>Đăng xuất và đăng ký</button>
              <button type="button" className="btn btn-primary" disabled={isBootstrapping} onClick={() => void bootstrapFromApi()}>Kiểm tra lại</button>
            </div>
          </div>
        </main>
      )}

      {/* Main Role View Container */}
      {!hasNoWorkspace && currentRole !== 'admin' && !isLibraryView && !isMembersView && !isInStudio && (
        <ProjectDashboardView
          scripts={projectsList}
          currentRole={currentRole}
          activeGroupName={activeGroup.name}
          onSelectProject={(projectId) => void openProject(projectId)}
          onOpenCreateProjectModal={openCreateProject}
          onRefresh={() => void refreshProjectsList()}
          isRefreshing={isFetchingProjects}
          isLoading={isBootstrapping}
          scope={dashboardScope}
          onScopeChange={handleScopeChange}
          onProposeProject={isWorkspaceReadOnly ? undefined : () => setIsProposeOpen(true)}
          onOpenLeaderDashboard={
            isLeader || currentUser.systemRole === 'ADMIN' ? () => setIsLeaderDashboardOpen(true) : undefined
          }
          onOpenTeam={(id, title) => setTeamProject({ id, title })}
          canArchiveProject={isWorkspaceReadOnly ? undefined : canArchiveProject}
          onArchiveProject={(project) => void archiveProject(project)}
          workspaceReadOnly={isWorkspaceReadOnly}
        />
      )}

      {!hasNoWorkspace && isInStudio && script.scenes.length === 0 && currentRole !== 'admin' && !isLibraryView && !isMembersView && (
        <EmptyScriptView
          script={script}
          loading={isBootstrapping}
          canWrite={
            currentRole === 'writer' &&
            !isWorkspaceReadOnly &&
            Boolean(script.id) &&
            ['DRAFT', 'CHANGE_REQUESTED'].includes(script.scriptStatus) &&
            !['IN_QA', 'APPROVED', 'PUBLISHED', 'WITHDRAWN'].includes(script.videoStatus || '')
          }
          onBack={async () => {
            if (await editor.saveBeforeLeave()) {
              leaveLibraryAndAdmin();
              setIsInStudio(false);
            }
          }}
          onAddScene={() => editor.handleAddNewScene('MATH_FORMULA')}
          onImported={(fresh) => {
            setScript(fresh);
            setActiveSceneId(fresh.scenes[0]?.id || '');
          }}
          showToast={showToast}
        />
      )}

      {isInStudio && !isLibraryView && !isMembersView && script.scenes.length > 0 && currentRole === 'producer' && (
        <ProducerStudio
          key={script.id}
          loadingComposition={editor.inProduction && !editor.composition}
          script={editor.viewScript}
          originalScenes={script.scenes}
          production={
            editor.inProduction && editor.composition
              ? {
                  revision: editor.composition.revision,
                  scriptVersionNo: editor.composition.scriptVersionNo,
                  editable: editor.composition.editable && !editor.saveConflict,
                  lockedReason: editor.composition.lockedReason,
                  saving: editor.isSavingComposition,
                }
              : undefined
          }
          selectedScene={editor.selectedScene}
          activeSceneId={activeSceneId}
          setActiveSceneId={setActiveSceneId}
          updateSceneProperty={editor.updateSceneProperty}
          handleDeleteScene={editor.handleDeleteScene}
          handleReorderScenes={editor.handleReorderScenes}
          handleDuplicateScene={editor.handleDuplicateScene}
          handleChangeDuration={editor.handleChangeDuration}
          onOpenTemplateCatalog={() => setIsSwapAssetModalOpen(true)}
          isRendering={renderJob.isRendering}
          renderProgress={renderJob.renderProgress}
          renderStageText={renderJob.renderStageText}
          renderError={renderJob.renderError}
          renderPercentageText={renderJob.renderPercentageText}
          startRender={renderJob.startRender}
          onVideoReady={(videoUrl) => setScript((prev) =>
            prev.id === script.id && prev.videoUrl !== videoUrl ? { ...prev, videoUrl } : prev)}
          onOpenPublishModal={() => setIsPublishModalOpen(true)}
          onSubmitForReview={editor.handleSubmitVideoForReview}
          onUpdateTheme={editor.handleUpdateTheme}
          onSyncDurations={editor.handleProducerSyncDurations}
          isSyncingDurations={editor.isSyncingDurations}
          isSubmittingForReview={editor.isSubmittingVideo}
          workspaceReadOnly={isWorkspaceReadOnly}
          showToast={showToast}
        />
      )}

      {isInStudio && !isLibraryView && !isMembersView && script.scenes.length > 0 && currentRole === 'reviewer' && (
        <ReviewerStudio
          key={script.id}
          script={script}
          setScript={setScript}
          reviewerMode={reviewerMode}
          setReviewerMode={setReviewerMode}
          selectedScene={editor.selectedScene}
          setActiveSceneId={setActiveSceneId}
          comments={comments}
          onCommentsChange={setComments}
          newCommentInput={newCommentInput}
          setNewCommentInput={setNewCommentInput}
          handleAddComment={handleAddComment}
          isAddingComment={isAddingComment}
          onOpenPublishModal={() => setIsPublishModalOpen(true)}
          onOpenVersionDiffModal={() => setIsVersionDiffModalOpen(true)}
          onOpenProject={openProject}
          onStartRender={
            !isWorkspaceReadOnly && (currentUser.systemRole === 'ADMIN' || workspaceRole === 'producer')
              ? renderJob.startRender
              : undefined
          }
          isRendering={renderJob.isRendering}
          workspaceReadOnly={isWorkspaceReadOnly}
          showToast={showToast}
        />
      )}

      {isInStudio && !isLibraryView && !isMembersView && script.scenes.length > 0 && currentRole === 'writer' && (
        <WriterStudio
          script={script}
          setScript={setScript}
          selectedScene={editor.selectedScene}
          setActiveSceneId={setActiveSceneId}
          updateSceneProperty={editor.updateSceneProperty}
          handleDeleteScene={editor.handleDeleteScene}
          handleReorderScenes={editor.handleReorderScenes}
          onOpenVersionDiffModal={() => setIsVersionDiffModalOpen(true)}
          onOpenTemplateCatalog={() => setIsSwapAssetModalOpen(true)}
          onSetReviewerMode={setReviewerMode}
          aiAnalysisResult={aiAssistant.aiAnalysisResult}
          isAiRunning={aiAssistant.isAiRunning}
          onAiDecision={aiAssistant.handleAiDecision}
          handleTriggerAiAction={aiAssistant.handleTriggerAiAction}
          workspaceReadOnly={isWorkspaceReadOnly}
          showToast={showToast}
        />
      )}

      {currentRole === 'admin' && !isLibraryView && !isMembersView && (
        <AdminPortal
          onOpenManageMembersModal={() => void openMembersView()}
          onWorkspaceCreated={(workspace) => {
            workspaceService.setActiveWorkspaceId(workspace.id);
            void bootstrapFromApi();
          }}
        />
      )}

      {!hasNoWorkspace && isMembersView && (
        <WorkspaceMembersView
          workspaceId={activeGroup.id || workspaceService.getCachedWorkspaceId() || workspaces[0]?.id || ''}
          workspaceName={
            workspaces.find((w) => w.id === (activeGroup.id || workspaceService.getCachedWorkspaceId() || workspaces[0]?.id))?.name ||
            (activeGroup.name || workspaces[0]?.name || 'Không gian làm việc')
          }
          currentUserId={currentUser.id}
          isAdmin={currentUser.systemRole === 'ADMIN'}
          workspaceReadOnly={isWorkspaceReadOnly}
          workspaces={workspaces}
          onSelectWorkspace={(newWsId) => {
            workspaceService.setActiveWorkspaceId(newWsId);
            const found = workspaces.find((w) => w.id === newWsId);
            if (found) {
              setActiveGroup({ id: found.id, name: found.name, code: found.id.slice(0, 6) });
            }
            void bootstrapFromApi();
          }}
          onMembersUpdated={() => {
            void bootstrapFromApi();
          }}
        />
      )}

      {isLibraryView && !isMembersView && (
        <MediaLibraryView
          script={script}
          canPublish={canPublishCurrent}
          onOpenPublishModal={() => setIsPublishModalOpen(true)}
          showToast={showToast}
        />
      )}

      <SessionModals
        script={script}
        setScript={setScript}
        selectedScene={editor.selectedScene}
        currentRole={currentRole}
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        isLeader={isLeader}
        workspaces={workspaces}
        workspaceChoices={workspaceChoices}
        setWorkspaceChoices={setWorkspaceChoices}
        isProposeOpen={isProposeOpen}
        setIsProposeOpen={setIsProposeOpen}
        isLeaderDashboardOpen={isLeaderDashboardOpen}
        setIsLeaderDashboardOpen={setIsLeaderDashboardOpen}
        teamProject={teamProject}
        setTeamProject={setTeamProject}
        isCreateProjectModalOpen={isCreateProjectModalOpen}
        setIsCreateProjectModalOpen={setIsCreateProjectModalOpen}
        createProjectTopic={createProjectTopic}
        youtubeModal={youtubeModal}
        setYoutubeModal={setYoutubeModal}
        isCreateWorkspaceModalOpen={isCreateWorkspaceModalOpen}
        setIsCreateWorkspaceModalOpen={setIsCreateWorkspaceModalOpen}
        pendingDraft={pendingDraft}
        acceptDraft={acceptDraft}
        ignoreDraft={ignoreDraft}
        isChangePasswordModalOpen={isChangePasswordModalOpen}
        setIsChangePasswordModalOpen={setIsChangePasswordModalOpen}
        profileOpen={profileOpen}
        setProfileOpen={setProfileOpen}
        isPublishModalOpen={isPublishModalOpen}
        setIsPublishModalOpen={setIsPublishModalOpen}
        isSwapAssetModalOpen={isSwapAssetModalOpen}
        setIsSwapAssetModalOpen={setIsSwapAssetModalOpen}
        isVersionDiffModalOpen={isVersionDiffModalOpen}
        setIsVersionDiffModalOpen={setIsVersionDiffModalOpen}
        workspaceReadOnly={isWorkspaceReadOnly}
        onCreateProject={handleCreateNewProject}
        onAddNewScene={editor.handleAddNewScene}
        onOpenProject={openProject}
        onRefreshProjectsList={refreshProjectsList}
        onBootstrapFromApi={bootstrapFromApi}
        onLogout={onLogout}
        showToast={showToast}
      />
      </div>
      </div>
    </div>
  );
}
