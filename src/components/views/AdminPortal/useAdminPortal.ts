import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useActionGuard } from '../../../hooks/useActionGuard';
import { useDialog } from '../../../hooks/useDialog';
import { parseTemplateSlots, validateTemplateDraft } from '../../../lib/templateCatalog';
import { workspaceService, WorkspaceMemberDto, WorkspaceSummary, WORKSPACE_STATUS_LABELS } from '../../../services/workspaceService';
import {
  adminService,
  AdminDashboardOverview,
  AdminUserDto,
  AdminTemplateDto,
  SystemUserRole,
  SystemUserStatus,
  AiUsagePage,
  AiUsageSummary,
} from '../../../services/adminService';
import { apiClient } from '../../../services/apiClient';
import { authService } from '../../../services/authService';
import { projectService } from '../../../services/projectService';
import type { STEMScript, WorkspaceStatus } from '../../../types/stem';
import { loadWorkspaceVideoStat, type WorkspaceVideoStat } from './workspaceVideoStats';
import { notifyError, showAppToast, type AppToastType } from '../../../lib/toast';

export type AdminTab = 'MONITORING' | 'USERS' | 'APPLICATIONS' | 'TEMPLATES' | 'GOOGLE_WHITELIST' | 'AI_SETTINGS' | 'STEM_POLICY';

export function useAdminPortal() {
  const actions = useActionGuard();
  const [loadErrors, setLoadErrors] = useState<Record<string, string>>({});
  const loadSequence = useRef<Record<string, number>>({});
  const reportLoad = (area: string, message = '') => {
    setLoadErrors((old) => ({ ...old, [area]: message }));
    if (message) notifyError(message);
  };
  const [activeTab, setActiveTab] = useState<AdminTab>('MONITORING');

  // FE-17 state
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // FE-15 state
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [members, setMembers] = useState<WorkspaceMemberDto[]>([]);
  const [workspaceList, setWorkspaceList] = useState<WorkspaceSummary[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string>('');
  /** BR-NEW-D: the status change being prepared (target and reason), or null. */
  const [statusChange, setStatusChange] = useState<{ to: WorkspaceStatus; reason: string } | null>(null);
  const [showArchivedWorkspaces, setShowArchivedWorkspaces] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [assignmentRoles, setAssignmentRoles] = useState<Record<string, 'writer' | 'reviewer' | 'producer'>>({});
  const [userSortField, setUserSortField] = useState<'name' | 'email' | 'role' | 'status'>('name');
  const [userSortOrder, setUserSortOrder] = useState<'asc' | 'desc'>('asc');
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(8);

  const [templateSortField, setTemplateSortField] = useState<'name' | 'category' | 'previewUrl' | 'isActive'>('name');
  const [templateSortOrder, setTemplateSortOrder] = useState<'asc' | 'desc'>('asc');
  const [templatePage, setTemplatePage] = useState(1);
  const [templatePageSize, setTemplatePageSize] = useState(8);

  const [jobSortField, setJobSortField] = useState<'title' | 'subject' | 'requester' | 'status' | 'progress'>('title');
  const [jobSortOrder, setJobSortOrder] = useState<'asc' | 'desc'>('asc');
  const [jobPage, setJobPage] = useState(1);
  const [jobPageSize, setJobPageSize] = useState(5);

  // FE-16 state
  const [templates, setTemplates] = useState<AdminTemplateDto[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templateSubjectFilter, setTemplateSubjectFilter] = useState<string>('ALL');
  const [showNewTemplateForm, setShowNewTemplateForm] = useState(false);
  const [newTemplate, setNewTemplate] = useState<{
    name: string;
    category: string;
    previewUrl: string;
    propsSchema: string;
    slots: string;
    isActive: boolean;
    recommendedSubjects: string[];
    defaultVisualTheme: string;
  }>({
    name: '',
    category: 'Physics',
    previewUrl: 'ILLUSTRATED_EXPLAINER',
    propsSchema: '{"sceneType":"ILLUSTRATED_EXPLAINER","stemPillar":"Science"}',
    slots: '',
    isActive: true,
    recommendedSubjects: [],
    defaultVisualTheme: '',
  });
  const [editingTemplate, setEditingTemplate] = useState<AdminTemplateDto | null>(null);

  const editDialog = useDialog(Boolean(editingTemplate), 'Chỉnh sửa mẫu hoạt họa', () => setEditingTemplate(null), actions.pending);

  // Workspace Video Analytics state (FE-17 Middle Table)
  const [workspaceStats, setWorkspaceStats] = useState<WorkspaceVideoStat[]>([]);
  const [loadingWorkspaceStats, setLoadingWorkspaceStats] = useState(false);
  const [wsSearch, setWsSearch] = useState('');
  const [wsSortField, setWsSortField] = useState<'name' | 'department' | 'members' | 'scripts' | 'completed' | 'rate'>('completed');
  const [wsSortOrder, setWsSortOrder] = useState<'asc' | 'desc'>('desc');
  const [wsPage, setWsPage] = useState(1);
  const [wsPageSize, setWsPageSize] = useState(5);

  // Modal Xem Video theo Khong gian lam viec
  const [selectedWsForVideos, setSelectedWsForVideos] = useState<WorkspaceVideoStat | null>(null);
  const [wsVideosList, setWsVideosList] = useState<STEMScript[]>([]);
  const [loadingWsVideos, setLoadingWsVideos] = useState(false);
  const [videoFilterTab, setVideoFilterTab] = useState<'completed' | 'all'>('completed');
  const [previewVideo, setPreviewVideo] = useState<STEMScript | null>(null);
  const [loadingPreviewUrl, setLoadingPreviewUrl] = useState(false);
  const previewRequest = useRef(0);

  useEffect(() => {
    if (!previewVideo) {
      previewRequest.current += 1;
      setLoadingPreviewUrl(false);
    }
  }, [previewVideo]);

  const wsVideosDialog = useDialog(
    Boolean(selectedWsForVideos),
    'Danh sách video bài giảng',
    () => {
      setSelectedWsForVideos(null);
      setPreviewVideo(null);
    },
    actions.pending
  );

  // AI Usage Drill-down state (GET /api/v1/admin/ai-usage)
  const [aiUsagePage, setAiUsagePage] = useState<AiUsagePage | null>(null);
  const [loadingAiUsage, setLoadingAiUsage] = useState(false);
  const [aiUsageFilter, setAiUsageFilter] = useState({
    from: '',
    to: '',
    model: '',
    userId: '',
    page: 0,
    size: 10,
  });

  // Success/failure report for the same date range (GET /api/v1/admin/ai-usage/summary)
  const [aiUsageSummary, setAiUsageSummary] = useState<AiUsageSummary | null>(null);
  const [loadingAiUsageSummary, setLoadingAiUsageSummary] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const notify = (msg: string, type: AppToastType = 'success') => {
    setToastMsg(msg);
    showAppToast(msg, type);
  };

  const handleOpenWorkspaceVideos = async (w: WorkspaceVideoStat) => {
    setSelectedWsForVideos(w);
    setPreviewVideo(null);
    setVideoFilterTab('completed');
    if (w.scripts && w.scripts.length > 0) {
      setWsVideosList(w.scripts);
    } else {
      setLoadingWsVideos(true);
      try {
        const res = await apiClient.get<STEMScript[]>('/workspaces/' + w.workspaceId + '/scripts');
        setWsVideosList(Array.isArray(res) ? res : []);
      } catch (err: any) {
        notify('Không thể tải danh sách video: ' + (err?.message || 'lỗi máy chủ'), 'error');
      } finally {
        setLoadingWsVideos(false);
      }
    }
  };

  // An admin publishes an approved clip from the workspace video list. The list holds summaries,
  // so the dialog gets the full project (video link, artifact status) first.
  const [publishTarget, setPublishTarget] = useState<STEMScript | null>(null);
  const [loadingPublishId, setLoadingPublishId] = useState<string | null>(null);
  const publishRequest = useRef(0);

  const handleOpenPublish = async (script: STEMScript) => {
    const request = ++publishRequest.current;
    setLoadingPublishId(script.id);
    try {
      const detail = await projectService.getProjectById(script.id);
      if (request === publishRequest.current) setPublishTarget(detail);
    } catch (err: any) {
      if (request === publishRequest.current) {
        notify('Không mở được video để xuất bản: ' + (err?.message || 'lỗi máy chủ'), 'error');
      }
    } finally {
      if (request === publishRequest.current) setLoadingPublishId(null);
    }
  };

  const handleClosePublish = () => {
    publishRequest.current++;
    setPublishTarget(null);
  };

  /** After a publish, the dialog and the list show the clip's new state. */
  const handlePublished = async () => {
    if (!publishTarget) return;
    const fresh = await projectService.getProjectById(publishTarget.id);
    setPublishTarget((current) => (current?.id === fresh.id ? fresh : current));
    setWsVideosList((list) =>
      list.map((s) => (s.id === fresh.id ? { ...s, videoStatus: fresh.videoStatus, videoUrl: fresh.videoUrl ?? s.videoUrl } : s))
    );
  };

  const handlePreviewVideo = async (script: STEMScript) => {
    const request = ++previewRequest.current;
    setPreviewVideo(script);
    if (script.videoUrl) {
      setLoadingPreviewUrl(false);
      return;
    }
    setLoadingPreviewUrl(true);
    try {
      const detail = await projectService.getProjectById(script.id);
      if (request !== previewRequest.current) return;
      const videoUrl = detail?.videoUrl ?? null;
      setPreviewVideo({ ...script, videoUrl });
      if (videoUrl) {
        setWsVideosList((list) => list.map((s) => (s.id === script.id ? { ...s, videoUrl } : s)));
      }
    } catch (err: any) {
      if (request === previewRequest.current) {
        notify('Không thể tải liên kết video: ' + (err?.message || 'lỗi máy chủ'), 'error');
      }
    } finally {
      if (request === previewRequest.current) setLoadingPreviewUrl(false);
    }
  };

  const loadAiUsage = useCallback(async () => {
    const request = (loadSequence.current.aiUsage ?? 0) + 1;
    loadSequence.current.aiUsage = request;
    setLoadingAiUsage(true);
    try {
      const data = await adminService.getAiUsageHistory({
        from: aiUsageFilter.from || undefined,
        to: aiUsageFilter.to || undefined,
        model: aiUsageFilter.model || undefined,
        userId: aiUsageFilter.userId || undefined,
        page: aiUsageFilter.page,
        size: aiUsageFilter.size,
      });
      if (request !== loadSequence.current.aiUsage) return;
      setAiUsagePage(data);
      reportLoad('aiUsage');
    } catch (err: any) {
      if (request === loadSequence.current.aiUsage) reportLoad('aiUsage', err.message || 'Không tải được lịch sử AI.');
    } finally {
      if (request === loadSequence.current.aiUsage) setLoadingAiUsage(false);
    }
  }, [aiUsageFilter]);

  const loadAiUsageSummary = useCallback(async () => {
    const request = (loadSequence.current.aiUsageSummary ?? 0) + 1;
    loadSequence.current.aiUsageSummary = request;
    setLoadingAiUsageSummary(true);
    try {
      const data = await adminService.getAiUsageSummary({
        from: aiUsageFilter.from || undefined,
        to: aiUsageFilter.to || undefined,
      });
      if (request !== loadSequence.current.aiUsageSummary) return;
      setAiUsageSummary(data);
      reportLoad('aiUsageSummary');
    } catch (err: any) {
      if (request === loadSequence.current.aiUsageSummary) {
        reportLoad('aiUsageSummary', err.message || 'Không tải được báo cáo thành công/lỗi AI.');
      }
    } finally {
      if (request === loadSequence.current.aiUsageSummary) setLoadingAiUsageSummary(false);
    }
  }, [aiUsageFilter.from, aiUsageFilter.to]);

  const loadWorkspaceStats = useCallback(async (workspaces: WorkspaceSummary[]) => {
    if (!workspaces || workspaces.length === 0) {
      setWorkspaceStats([]);
      return;
    }
    setLoadingWorkspaceStats(true);
    try {
      const stats = await Promise.all(workspaces.map(loadWorkspaceVideoStat));
      setWorkspaceStats(stats);
    } finally {
      setLoadingWorkspaceStats(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const data = await adminService.getDashboardOverview();
      setOverview(data);
      reportLoad('overview');
    } catch (error: any) {
      reportLoad('overview', error.message || 'Không tải được số liệu tổng quan.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadUsersAndMembers = useCallback(async () => {
    const request = (loadSequence.current.users ?? 0) + 1;
    loadSequence.current.users = request;
    setLoadingUsers(true);
    try {
      const [allUsers, wsList] = await Promise.all([
        adminService.getAllUsers(),
        workspaceService.getAllWorkspaces(),
      ]);
      if (request !== loadSequence.current.users) return;
      setUsers(allUsers);
      setWorkspaceList(wsList);
      void loadWorkspaceStats(wsList);
      const activeId = workspaceService.getCachedWorkspaceId();
      const chosenId = activeId && wsList.some((w) => w.id === activeId) ? activeId : wsList[0]?.id || '';
      setCurrentWorkspaceId(chosenId);
      const loadedMembers = chosenId ? await workspaceService.getMembers(chosenId) : [];
      if (request !== loadSequence.current.users) return;
      setMembers(loadedMembers);
      reportLoad('users');
    } catch (error: any) {
      if (request === loadSequence.current.users) reportLoad('users', error.message || 'Không tải được tài khoản/thành viên.');
    } finally {
      if (request === loadSequence.current.users) setLoadingUsers(false);
    }
  }, [loadWorkspaceStats]);

  const handleSwitchWorkspace = async (newWsId: string) => {
    const request = (loadSequence.current.users ?? 0) + 1;
    loadSequence.current.users = request;
    setCurrentWorkspaceId(newWsId);
    setStatusChange(null);
    setMembers([]);
    workspaceService.setActiveWorkspaceId(newWsId);
    try {
      const wsMembers = await workspaceService.getMembers(newWsId);
      if (request !== loadSequence.current.users) return;
      setMembers(wsMembers);
      reportLoad('members');
      window.dispatchEvent(new CustomEvent('stemotion:workspace-changed', { detail: { workspaceId: newWsId } }));
    } catch {
      if (request === loadSequence.current.users) reportLoad('members', 'Không tải được thành viên của không gian làm việc.');
    }
  };

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const list = await adminService.getAdminTemplates(false);
      setTemplates(list);
      reportLoad('templates');
    } catch (error: any) {
      reportLoad('templates', error.message || 'Không tải được mẫu hoạt họa.');
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    void loadUsersAndMembers();
    void loadTemplates();
  }, [loadOverview, loadUsersAndMembers, loadTemplates]);

  useEffect(() => {
    void loadAiUsage();
    return () => { loadSequence.current.aiUsage = (loadSequence.current.aiUsage ?? 0) + 1; };
  }, [loadAiUsage]);

  useEffect(() => {
    void loadAiUsageSummary();
    return () => { loadSequence.current.aiUsageSummary = (loadSequence.current.aiUsageSummary ?? 0) + 1; };
  }, [loadAiUsageSummary]);

  useEffect(() => {
    const onMembersUpdated = () => { void loadUsersAndMembers(); };
    window.addEventListener('stemotion:workspace-members-updated', onMembersUpdated);
    window.addEventListener('stemotion:workspace-changed', onMembersUpdated);
    return () => {
      window.removeEventListener('stemotion:workspace-members-updated', onMembersUpdated);
      window.removeEventListener('stemotion:workspace-changed', onMembersUpdated);
    };
  }, [loadUsersAndMembers]);

  // Handlers for FE-15 (Users & Roles)
  const handleRoleChange = actions.wrap(async (user: AdminUserDto, newRole: SystemUserRole) => {
    if (newRole === user.systemRole) return;
    const question =
      newRole === 'ADMIN'
        ? `Cấp quyền Quản trị viên hệ thống cho ${user.fullName}? Họ sẽ quản lý được mọi tài khoản, không gian làm việc và cấu hình.`
        : `Thu hồi quyền Quản trị viên của ${user.fullName}? Họ trở thành Thành viên thường.`;
    if (!window.confirm(question)) return;
    try {
      const updated = await adminService.updateUser(user.id, { systemRole: newRole }, user.version);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      notify(`Đã chuyển ${user.fullName} thành ${newRole === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}.`);
    } catch (err: any) {
      notifyError(err, 'Không thể đổi vai trò người dùng.');
    }
  });

  const handleQuickAddToWorkspace = actions.wrap(async (user: AdminUserDto) => {
    try {
      const workspaceId = currentWorkspaceId || (await workspaceService.resolveActiveWorkspaceId('all'));
      if (!workspaceId) return;
      const role = assignmentRoles[user.id];
      if (!role) return;
      // Roles are fixed once a member joins (BR-NEW-A), so the choice is confirmed up front.
      if (!window.confirm(`Thêm ${user.fullName} với vai trò ${role}? Vai trò này không đổi được sau khi thêm.`)) return;
      await workspaceService.addMember(workspaceId, { userId: user.id, role });
      await loadUsersAndMembers();
      notify(`Đã thêm ${user.fullName} (${user.username || user.googleEmail || user.email || user.id}) vào Không gian làm việc hiện tại!`);
    } catch (err: any) {
      notifyError(err, 'Không thể thêm thành viên vào Không gian làm việc.');
    }
  });

  /**
   * BR-NEW-D: a workspace is never deleted. The administrator pauses it, archives it or brings it
   * back; every change but INACTIVE -> ACTIVE needs a reason.
   */
  const handleChangeWorkspaceStatus = actions.wrap(async () => {
    const curWs = workspaceList.find((w) => w.id === currentWorkspaceId);
    if (!curWs || !statusChange) return;
    try {
      await workspaceService.updateWorkspaceStatus(curWs.id, statusChange.to, statusChange.reason);
      notify(`"${curWs.name}" chuyển sang: ${WORKSPACE_STATUS_LABELS[statusChange.to]}`);
      setStatusChange(null);
      await loadUsersAndMembers();
    } catch (err: any) {
      notifyError(err, 'Không thể đổi trạng thái Không gian làm việc.');
    }
  });

  const handleRemoveWorkspaceMember = actions.wrap(async (member: WorkspaceMemberDto) => {
    if (!window.confirm(`Xóa ${member.name} (${member.username || member.googleEmail || member.email || member.id}) khỏi Không gian làm việc hiện tại?`)) return;
    try {
      const workspaceId = currentWorkspaceId || (await workspaceService.resolveActiveWorkspaceId('all'));
      if (!workspaceId) return;
      await workspaceService.removeMember(workspaceId, member.id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      notify(`Đã xóa ${member.username || member.googleEmail || member.email || member.id} khỏi Không gian làm việc.`);
    } catch (err: any) {
      notifyError(err, 'Không thể xóa thành viên khỏi Không gian làm việc.');
    }
  });

  /** An admin cannot lock out or delete the account they are signed in with. */
  const isSelf = (user: AdminUserDto) => Boolean(user.id) && user.id === authService.getCurrentUser().id;

  const handleStatusToggle = actions.wrap(async (user: AdminUserDto) => {
    const nextStatus: SystemUserStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const label = user.username || user.googleEmail || user.email || user.id;
    if (nextStatus === 'INACTIVE') {
      if (isSelf(user)) {
        notify('Không thể vô hiệu hóa tài khoản bạn đang đăng nhập.', 'error');
        return;
      }
      if (!window.confirm(`Vô hiệu hóa tài khoản ${label}? Người này sẽ không đăng nhập được cho tới khi được bật lại.`)) return;
    }
    try {
      const updated = await adminService.updateUser(user.id, { status: nextStatus }, user.version);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      notify(`Đã chuyển trạng thái tài khoản ${user.username || user.googleEmail || user.email || user.id} sang ${nextStatus}`);
    } catch (err: any) {
      notifyError(err, 'Không thể cập nhật trạng thái tài khoản.');
    }
  });

  const handleDeleteUser = actions.wrap(async (user: AdminUserDto) => {
    if (isSelf(user)) {
      notify('Không thể xóa tài khoản bạn đang đăng nhập.', 'error');
      return;
    }
    if (!window.confirm(`Xác nhận xóa tài khoản ${user.fullName} (${user.username || user.googleEmail || user.email || user.id})?`)) return;
    try {
      await adminService.deleteUser(user.id, user.version);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      notify(`Đã xóa tài khoản ${user.username || user.googleEmail || user.email || user.id}`);
    } catch (err: any) {
      if (err?.code === 'CONCURRENT_UPDATE') {
        notify('Không thể xóa tài khoản đã tham gia nhóm hoặc có dữ liệu hoạt động. Hãy chuyển trạng thái sang INACTIVE để vô hiệu hóa.', 'error');
      } else {
        notifyError(err, 'Không thể xóa tài khoản đang có dữ liệu liên kết.');
      }
    }
  });

  // Handlers for FE-16 (Templates)
  const handleToggleTemplateActive = actions.wrap(async (tpl: AdminTemplateDto) => {
    try {
      const updated = await adminService.updateTemplate(tpl.id, {
        name: tpl.name,
        category: tpl.category,
        propsSchema: tpl.propsSchema,
        previewUrl: tpl.previewUrl,
        slots: tpl.slots ?? undefined,
        isActive: !tpl.isActive,
        recommendedSubjects: tpl.recommendedSubjects,
        defaultVisualTheme: tpl.defaultVisualTheme ?? undefined,
      });
      setTemplates((prev) => prev.map((t) => (t.id === tpl.id ? updated : t)));
      notify(`Đã ${updated.isActive ? 'bật' : 'tắt'} mẫu hoạt họa "${tpl.name}"`);
    } catch (err: any) {
      notifyError(err, 'Không thể cập nhật trạng thái mẫu hoạt họa.');
    }
  });

  const handleCreateTemplate = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSlots = parseTemplateSlots(newTemplate.slots);
    const check = validateTemplateDraft({
      name: newTemplate.name,
      previewUrl: newTemplate.previewUrl,
      propsSchema: newTemplate.propsSchema,
      defaultProps: parsedSlots.defaultProps,
      description: parsedSlots.description,
    });
    if (!check.valid) {
      notify(check.errors[0] || 'Cấu hình mẫu chưa hợp lệ.', 'error');
      return;
    }
    try {
      const created = await adminService.createTemplate({
        ...newTemplate,
        slots: newTemplate.slots.trim() ? newTemplate.slots : undefined,
        defaultVisualTheme: newTemplate.defaultVisualTheme || undefined,
      });
      setTemplates((prev) => [created, ...prev]);
      setNewTemplate({
        name: '',
        category: 'Physics',
        previewUrl: 'ILLUSTRATED_EXPLAINER',
        propsSchema: '{"sceneType":"ILLUSTRATED_EXPLAINER","stemPillar":"Science"}',
        slots: '',
        isActive: true,
        recommendedSubjects: [],
        defaultVisualTheme: '',
      });
      setShowNewTemplateForm(false);
      notify(`Đã đăng ký mẫu Remotion "${created.name}" vào thư viện!`);
    } catch (err: any) {
      notifyError(err, 'Không thể tạo mẫu hoạt họa mới.');
    }
  });

  const handleUpdateTemplateSubmit = actions.wrap(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    const parsedSlots = parseTemplateSlots(editingTemplate.slots);
    const check = validateTemplateDraft({
      name: editingTemplate.name,
      previewUrl: editingTemplate.previewUrl || '',
      propsSchema: editingTemplate.propsSchema,
      defaultProps: parsedSlots.defaultProps,
      description: parsedSlots.description,
    });
    if (!check.valid) {
      notify(check.errors[0] || 'Cấu hình mẫu chưa hợp lệ.', 'error');
      return;
    }
    try {
      const updated = await adminService.updateTemplate(editingTemplate.id, {
        name: editingTemplate.name,
        category: editingTemplate.category,
        propsSchema: editingTemplate.propsSchema,
        previewUrl: editingTemplate.previewUrl,
        slots: editingTemplate.slots && editingTemplate.slots.trim() ? editingTemplate.slots : undefined,
        isActive: editingTemplate.isActive,
        recommendedSubjects: editingTemplate.recommendedSubjects || [],
        defaultVisualTheme: editingTemplate.defaultVisualTheme || '',
      });
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditingTemplate(null);
      notify(`Đã cập nhật mẫu Remotion "${updated.name}"!`);
    } catch (err: any) {
      notifyError(err, 'Không thể cập nhật mẫu hoạt họa.');
    }
  });

  const handleDeleteTemplate = actions.wrap(async (tpl: AdminTemplateDto) => {
    if (!window.confirm(`Xác nhận xóa mẫu "${tpl.name}" khỏi thư viện?`)) return;
    try {
      await adminService.deleteTemplate(tpl.id);
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      notify(`Đã xóa mẫu "${tpl.name}"`);
    } catch (err: any) {
      notifyError(err, 'Không thể xóa mẫu hoạt họa.');
    }
  });

  // Derived data: Workspace stats
  const filteredWorkspaceStats = useMemo(() => {
    const q = wsSearch.trim().toLowerCase();
    return workspaceStats.filter((w) => {
      if (!q) return true;
      return w.workspaceName.toLowerCase().includes(q) || w.department.toLowerCase().includes(q);
    });
  }, [workspaceStats, wsSearch]);

  const sortedWorkspaceStats = useMemo(() => {
    return [...filteredWorkspaceStats].sort((a, b) => {
      let comp = 0;
      if (wsSortField === 'name') comp = a.workspaceName.localeCompare(b.workspaceName, 'vi', { sensitivity: 'base' });
      else if (wsSortField === 'department') comp = a.department.localeCompare(b.department, 'vi', { sensitivity: 'base' });
      else if (wsSortField === 'members') comp = a.membersCount - b.membersCount;
      else if (wsSortField === 'scripts') comp = a.totalScripts - b.totalScripts;
      else if (wsSortField === 'completed') comp = a.completedVideos - b.completedVideos;
      else if (wsSortField === 'rate') comp = a.completionRate - b.completionRate;
      return wsSortOrder === 'asc' ? comp : -comp;
    });
  }, [filteredWorkspaceStats, wsSortField, wsSortOrder]);

  const totalWsPages = Math.max(1, Math.ceil(sortedWorkspaceStats.length / wsPageSize));
  const paginatedWorkspaceStats = useMemo(() => {
    const start = (wsPage - 1) * wsPageSize;
    return sortedWorkspaceStats.slice(start, start + wsPageSize);
  }, [sortedWorkspaceStats, wsPage, wsPageSize]);

  const handleWsSort = (field: 'name' | 'department' | 'members' | 'scripts' | 'completed' | 'rate') => {
    if (wsSortField === field) setWsSortOrder(wsSortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setWsSortField(field);
      setWsSortOrder('desc');
    }
    setWsPage(1);
  };

  // Derived data: Users
  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === 'ALL' || u.systemRole === roleFilter;
    const q = userSearch.trim().toLowerCase();
    const matchSearch =
      !q || u.fullName.toLowerCase().includes(q) || (u.username || u.googleEmail || u.email || '').toLowerCase().includes(q);
    return matchRole && matchSearch;
  });

  useEffect(() => { setUserPage(1); }, [userSearch, roleFilter]);

  const sortedUsers = useMemo(() => {
    return [...filteredUsers].sort((a, b) => {
      let comp = 0;
      if (userSortField === 'name') comp = (a.fullName || '').localeCompare(b.fullName || '', 'vi', { sensitivity: 'base' });
      else if (userSortField === 'email') comp = (a.username || a.googleEmail || a.email || '').localeCompare(b.username || b.googleEmail || b.email || '', 'en', { sensitivity: 'base' });
      else if (userSortField === 'role') comp = (a.systemRole || '').localeCompare(b.systemRole || '', 'en', { sensitivity: 'base' });
      else if (userSortField === 'status') comp = (a.status || '').localeCompare(b.status || '', 'en', { sensitivity: 'base' });
      return userSortOrder === 'asc' ? comp : -comp;
    });
  }, [filteredUsers, userSortField, userSortOrder]);

  const totalUserPages = Math.max(1, Math.ceil(sortedUsers.length / userPageSize));
  const paginatedUsers = useMemo(() => {
    const start = (userPage - 1) * userPageSize;
    return sortedUsers.slice(start, start + userPageSize);
  }, [sortedUsers, userPage, userPageSize]);

  const handleUserSort = (field: 'name' | 'email' | 'role' | 'status') => {
    if (userSortField === field) setUserSortOrder(userSortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setUserSortField(field);
      setUserSortOrder('asc');
    }
    setUserPage(1);
  };

  // Derived data: Templates
  const filteredTemplates = templates.filter(
    (t) => templateSubjectFilter === 'ALL' || t.category === templateSubjectFilter
  );

  useEffect(() => { setTemplatePage(1); }, [templateSubjectFilter]);

  const sortedTemplates = useMemo(() => {
    return [...filteredTemplates].sort((a, b) => {
      let comp = 0;
      if (templateSortField === 'name') comp = (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' });
      else if (templateSortField === 'category') comp = (a.category || '').localeCompare(b.category || '', 'en', { sensitivity: 'base' });
      else if (templateSortField === 'previewUrl') comp = (a.previewUrl || '').localeCompare(b.previewUrl || '', 'en', { sensitivity: 'base' });
      else if (templateSortField === 'isActive') comp = (a.isActive ? 1 : 0) - (b.isActive ? 1 : 0);
      return templateSortOrder === 'asc' ? comp : -comp;
    });
  }, [filteredTemplates, templateSortField, templateSortOrder]);

  const totalTemplatePages = Math.max(1, Math.ceil(sortedTemplates.length / templatePageSize));
  const paginatedTemplates = useMemo(() => {
    const start = (templatePage - 1) * templatePageSize;
    return sortedTemplates.slice(start, start + templatePageSize);
  }, [sortedTemplates, templatePage, templatePageSize]);

  const handleTemplateSort = (field: 'name' | 'category' | 'previewUrl' | 'isActive') => {
    if (templateSortField === field) setTemplateSortOrder(templateSortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setTemplateSortField(field);
      setTemplateSortOrder('asc');
    }
    setTemplatePage(1);
  };

  // Derived data: Render jobs & budget
  const metrics = overview?.metrics;
  const aiUsage = overview?.aiUsage;
  const renderJobs = overview?.recentRenderJobs || [];

  const sortedJobs = useMemo(() => {
    return [...renderJobs].sort((a, b) => {
      if (jobSortField === 'title') {
        const comp = (a.projectTitle || '').localeCompare(b.projectTitle || '', 'vi', { sensitivity: 'base' });
        return jobSortOrder === 'asc' ? comp : -comp;
      }
      if (jobSortField === 'subject') {
        const comp = (a.subject || '').localeCompare(b.subject || '', 'vi', { sensitivity: 'base' });
        return jobSortOrder === 'asc' ? comp : -comp;
      }
      if (jobSortField === 'requester') {
        const comp = (a.requestedByName || '').localeCompare(b.requestedByName || '', 'vi', { sensitivity: 'base' });
        return jobSortOrder === 'asc' ? comp : -comp;
      }
      if (jobSortField === 'status') {
        const comp = (a.status || '').localeCompare(b.status || '', 'vi', { sensitivity: 'base' });
        return jobSortOrder === 'asc' ? comp : -comp;
      }
      if (jobSortField === 'progress') {
        return jobSortOrder === 'asc' ? (a.progress || 0) - (b.progress || 0) : (b.progress || 0) - (a.progress || 0);
      }
      return 0;
    });
  }, [renderJobs, jobSortField, jobSortOrder]);

  const totalJobPages = Math.max(1, Math.ceil(sortedJobs.length / jobPageSize));
  const paginatedJobs = useMemo(() => {
    const start = (jobPage - 1) * jobPageSize;
    return sortedJobs.slice(start, start + jobPageSize);
  }, [sortedJobs, jobPage, jobPageSize]);

  const handleJobSort = (field: 'title' | 'subject' | 'requester' | 'status' | 'progress') => {
    if (jobSortField === field) setJobSortOrder(jobSortOrder === 'asc' ? 'desc' : 'asc');
    else {
      setJobSortField(field);
      setJobSortOrder('asc');
    }
    setJobPage(1);
  };

  const budgetPercent = aiUsage?.monthlyBudgetUsd
    ? Math.min(100, Math.round(((aiUsage.estimatedCostUsd ?? 0) / aiUsage.monthlyBudgetUsd) * 100))
    : 0;

  return {
    isSelf,
    publishTarget,
    loadingPublishId,
    handleOpenPublish,
    handleClosePublish,
    handlePublished,
    notify,
    actions,
    loadErrors,
    activeTab,
    setActiveTab,
    overview,
    loadingOverview,
    metrics,
    aiUsage,
    budgetPercent,
    users,
    members,
    workspaceList,
    currentWorkspaceId,
    loadingUsers,
    userSearch,
    setUserSearch,
    roleFilter,
    setRoleFilter,
    assignmentRoles,
    setAssignmentRoles,
    userSortField,
    userSortOrder,
    userPage,
    setUserPage,
    userPageSize,
    setUserPageSize,
    filteredUsers,
    sortedUsers,
    totalUserPages,
    paginatedUsers,
    handleUserSort,
    templates,
    loadingTemplates,
    templateSubjectFilter,
    setTemplateSubjectFilter,
    showNewTemplateForm,
    setShowNewTemplateForm,
    newTemplate,
    setNewTemplate,
    editingTemplate,
    setEditingTemplate,
    editDialog,
    templateSortField,
    templateSortOrder,
    templatePage,
    setTemplatePage,
    templatePageSize,
    setTemplatePageSize,
    filteredTemplates,
    sortedTemplates,
    totalTemplatePages,
    paginatedTemplates,
    handleTemplateSort,
    jobSortField,
    jobSortOrder,
    jobPage,
    setJobPage,
    jobPageSize,
    setJobPageSize,
    renderJobs,
    sortedJobs,
    totalJobPages,
    paginatedJobs,
    handleJobSort,
    workspaceStats,
    loadingWorkspaceStats,
    wsSearch,
    setWsSearch,
    wsSortField,
    wsSortOrder,
    wsPage,
    setWsPage,
    wsPageSize,
    setWsPageSize,
    filteredWorkspaceStats,
    sortedWorkspaceStats,
    totalWsPages,
    paginatedWorkspaceStats,
    handleWsSort,
    selectedWsForVideos,
    setSelectedWsForVideos,
    wsVideosList,
    loadingWsVideos,
    videoFilterTab,
    setVideoFilterTab,
    previewVideo,
    setPreviewVideo,
    loadingPreviewUrl,
    wsVideosDialog,
    aiUsagePage,
    loadingAiUsage,
    aiUsageFilter,
    setAiUsageFilter,
    aiUsageSummary,
    loadingAiUsageSummary,
    toastMsg,
    setToastMsg,
    loadOverview,
    loadUsersAndMembers,
    loadWorkspaceStats,
    loadTemplates,
    loadAiUsage,
    loadAiUsageSummary,
    handleOpenWorkspaceVideos,
    handlePreviewVideo,
    handleSwitchWorkspace,
    handleRoleChange,
    handleQuickAddToWorkspace,
    handleChangeWorkspaceStatus,
    statusChange,
    setStatusChange,
    showArchivedWorkspaces,
    setShowArchivedWorkspaces,
    handleRemoveWorkspaceMember,
    handleStatusToggle,
    handleDeleteUser,
    handleToggleTemplateActive,
    handleCreateTemplate,
    handleUpdateTemplateSubmit,
    handleDeleteTemplate,
  };
}

export type AdminPortalState = ReturnType<typeof useAdminPortal>;
