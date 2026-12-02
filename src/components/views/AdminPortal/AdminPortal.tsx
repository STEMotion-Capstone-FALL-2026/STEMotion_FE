import { initialsOf } from '../../../utils/initials';
import { TablePagination } from './TablePagination';
import React from 'react';
import { workspaceService, WorkspaceSummary } from '../../../services/workspaceService';
import { AiUsageGroup, SystemUserRole } from '../../../services/adminService';
import { AiUsageSummaryPanel } from './AiUsageSummaryPanel';
import { AccountProvisionForm } from './AccountProvisionForm';
import { GoogleWhitelistPanel } from './GoogleWhitelistPanel';
import { CreateWorkspaceForm } from './CreateWorkspaceForm';
import { AiSettingsPanel } from './AiSettingsPanel';
import { StemPolicyPanel } from './StemPolicyPanel';
import {
  UserPlus,
  Activity,
  Users,
  Layers,
  Cpu,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Trash2,
  Plus,
  Video,
  ShieldCheck,
  Clock,
  DollarSign,
  ToggleLeft,
  ToggleRight,
  Building2,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  BarChart3,
  Edit3,
  Film,
  X,
} from 'lucide-react';
import { SUBJECT_LABELS, ROLE_LABELS, SCENE_TYPE_OPTIONS } from './adminConstants';
import { WorkspaceVideosModal } from './WorkspaceVideosModal';
import { useAdminPortal } from './useAdminPortal';

interface AdminPortalProps {
  /** Members are added from existing accounts; there are no email invitations. */
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

export type { WorkspaceVideoStat } from './workspaceVideoStats';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onOpenManageMembersModal, onWorkspaceCreated }) => {
  const {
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
    handleDeleteWorkspace,
    handleRemoveWorkspaceMember,
    handleStatusToggle,
    handleDeleteUser,
    handleToggleTemplateActive,
    handleCreateTemplate,
    handleUpdateTemplateSubmit,
    handleDeleteTemplate,
  } = useAdminPortal();

  return (
    <main className="flex-1 bg-slate-50 p-6 overflow-y-auto">
      {actions.pending && <p role="status" className="sticky top-0 z-50 bg-indigo-50 p-3 text-sm text-indigo-900">Đang lưu thay đổi. Vui lòng chờ…</p>}
      {Object.entries(loadErrors).filter(([, value]) => value).map(([key, value]) => <div key={key} role="alert" className="bg-amber-50 border border-amber-200 p-3 rounded text-sm"><p>{value}</p><button className="underline" onClick={() => { void loadOverview(); void loadUsersAndMembers(); void loadTemplates(); void loadAiUsage(); void loadAiUsageSummary(); }}>Thử tải lại dữ liệu</button></div>)}
      <fieldset disabled={actions.pending} aria-busy={actions.pending} className="min-w-0">
      <div className="max-w-7xl w-full mx-auto space-y-6 pb-10">
        {toastMsg && (
          <div role="status" className="fixed bottom-5 right-5 max-w-[calc(100vw-2.5rem)] z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2">
            <span aria-hidden="true">ℹ</span>
            <span>{toastMsg}</span>
            <button type="button" aria-label="Đóng thông báo Admin" onClick={() => setToastMsg(null)}>×</button>
          </div>
        )}

        {/* Header Banner */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                ADMIN CONTROL CENTER
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                FE-15 • FE-16 • FE-17
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 mt-1">
              Bảng Quản Trị Hệ Thống & Giám Sát Vận Hành STEMotion
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Quản lý người dùng & phân quyền RBAC (FE-15), Thư viện mẫu hoạt họa Remotion STEM (FE-16), Giám sát hàng đợi Render & Chi phí AI (FE-17).
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              disabled={loadingOverview || loadingUsers || loadingTemplates || loadingAiUsage}
              onClick={() => {
                void loadOverview();
                void loadUsersAndMembers();
                void loadTemplates();
                void loadAiUsage();
              }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{loadingOverview || loadingUsers || loadingTemplates || loadingAiUsage ? 'Đang tải số liệu…' : 'Làm mới số liệu'}</span>
            </button>
            <button
              onClick={onOpenManageMembersModal}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center space-x-2 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Quản lý thành viên nhóm</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs for FE-17, FE-15, FE-16 */}
        <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap gap-1.5">
          <button
            onClick={() => setActiveTab('MONITORING')}
            className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
              activeTab === 'MONITORING'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>FE-17: Giám Sát Render Queue & AI Cost</span>
          </button>

          <button
            onClick={() => setActiveTab('USERS')}
            className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
              activeTab === 'USERS'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>FE-15: Người Dùng & Phân Quyền RBAC ({users.length})</span>
          </button>

          <button onClick={() => setActiveTab('GOOGLE_WHITELIST')}
            className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${activeTab === 'GOOGLE_WHITELIST' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            Whitelist Google
          </button>

          <button
            onClick={() => setActiveTab('TEMPLATES')}
            className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
              activeTab === 'TEMPLATES'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>FE-16: Quản Lý Kho Remotion Templates ({templates.length})</span>
          </button>

          <button onClick={() => setActiveTab('AI_SETTINGS')}
            className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${activeTab === 'AI_SETTINGS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            AI &amp; ngân sách
          </button>

          <button onClick={() => setActiveTab('STEM_POLICY')}
            className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${activeTab === 'STEM_POLICY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            Chính sách STEM
          </button>
        </div>

        {/* ===================================================================
            TAB 1: FE-17 — MONITOR RENDER QUEUE & STORAGE + AI COST & USAGE
           =================================================================== */}
        {activeTab === 'GOOGLE_WHITELIST' && <GoogleWhitelistPanel />}
        {activeTab === 'AI_SETTINGS' && <AiSettingsPanel />}
        {activeTab === 'STEM_POLICY' && <StemPolicyPanel />}
        {activeTab === 'MONITORING' && (
          <div className="space-y-6">
            {/* Row 1: Host Resource & Render Queue KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>Tải CPU & Bộ nhớ JVM</span>
                  <Cpu className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {metrics && metrics.cpuUsage >= 0 ? `${metrics.cpuUsage}%` : 'Chưa có số liệu'}
                  </span>
                  <span className="text-xs text-slate-500">
                    CPU • RAM {metrics?.memoryUsage != null && metrics.memoryUsage >= 0 ? `${metrics.memoryUsage}%` : '—'}
                  </span>
                </div>
                <div className="mt-3 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-600 h-full rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, metrics?.memoryUsage ?? 0))}%` }}
                  />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>Hàng Đợi Render (BullMQ / Worker)</span>
                  <Video className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {metrics?.activeRenderJobs ?? 0} đang chạy
                  </span>
                  <span className="text-xs text-emerald-600 font-bold">
                    • {metrics?.completedToday ?? 0} hoàn tất
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Lỗi hôm nay: <b className="text-rose-600">{metrics?.failedToday ?? 0}</b> • Tỉ lệ thành công:{' '}
                  <b className="text-emerald-600">
                    {metrics?.successRate === -1 || metrics?.successRate == null ? '—' : `${metrics.successRate}%`}
                  </b>
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>Dung Lượng Lưu Trữ Video & Audio</span>
                  <HardDrive className="w-4 h-4 text-amber-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {metrics?.storageUsedGb ?? 0} GB
                  </span>
                  <span className="text-xs text-slate-400">đã sử dụng</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Bao gồm MP4 1080p, cache TTS MP3 & SVG/PNG minh họa.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>Chi Phí & Hạn Mức AI (Monthly Cap)</span>
                  <DollarSign className="w-4 h-4 text-rose-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {aiUsage?.estimatedCostUsd != null ? `$${aiUsage.estimatedCostUsd.toFixed(3)}` : '—'}
                  </span>
                  <span className="text-xs text-slate-400">
                    / {aiUsage?.monthlyBudgetUsd != null ? `$${aiUsage.monthlyBudgetUsd.toFixed(2)}` : 'Chưa cấu hình hạn mức'}
                  </span>
                </div>
                <div className="mt-3 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all"
                    style={{ width: `${budgetPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  {aiUsage?.budgetPeriodStart ? `Từ ${aiUsage.budgetPeriodStart}` : 'Tháng này'}
                  {aiUsage?.allTimeCostUsd != null ? ` • Từ trước tới nay: $${aiUsage.allTimeCostUsd.toFixed(3)}` : ''}
                </p>
              </div>
            </div>

            {/* Row 2: AI Usage & Cost Accounting + STEM Subject Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>Giám Sát Chi Phí & Hiệu Năng AI (AI_Request Telemetry — FE-17)</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Theo dõi lưu lượng sinh kịch bản AI, thẩm định sư phạm & tổng hợp giọng đọc tiếng Việt.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold border border-indigo-200">
                    {aiUsage?.modelName || '—'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500">Tổng Dự Án STEM</div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {aiUsage?.totalProjects ?? 0}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500">Phiên Bản Kịch Bản</div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {aiUsage?.totalScriptVersions ?? 0}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500">Phân Cảnh Đã Sinh</div>
                    <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {aiUsage?.totalScenesGenerated ?? 0}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] text-slate-500">Độ Trễ AI TB (SLA &lt; 15s)</div>
                    <div className="text-lg font-extrabold text-emerald-600 mt-0.5 flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      <span>{aiUsage?.avgLatencyMs != null && aiUsage.avgLatencyMs >= 0 ? `${(aiUsage.avgLatencyMs / 1000).toFixed(1)}s` : '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <div>
                    Lượt gọi AI tháng này:{' '}
                    <b className="text-slate-900">{aiUsage?.estimatedAiCalls ?? 0} requests</b>
                    {aiUsage?.failedAiCalls ? <span className="text-rose-600"> ({aiUsage.failedAiCalls} lỗi)</span> : null} •{' '}
                    <b className="text-slate-900">
                      {(aiUsage?.estimatedTokensUsed ?? 0).toLocaleString()} tokens
                    </b>
                  </div>
                  <div>
                    Voice Engine:{' '}
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                      {aiUsage?.ttsProvider || 'Google Vietnamese TTS (unified_vi_v3)'}
                    </span>
                  </div>
                </div>
              </div>

              {/* STEM Subject Distribution */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Phân Bổ Học Liệu Theo 5 Môn STEM
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Độ phủ học liệu theo 5 lĩnh vực STEM.
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  {(['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'] as const).map(
                    (subj) => {
                      const count = overview?.projectsBySubject?.[subj] ?? 0;
                      const total = Math.max(1, aiUsage?.totalProjects ?? 1);
                      const pct = Math.min(100, Math.round((count / total) * 100));
                      const meta = SUBJECT_LABELS[subj];
                      return (
                        <div key={subj} className="space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-700">
                              {meta.label}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                ({meta.pillar})
                              </span>
                            </span>
                            <span className="font-mono font-bold text-slate-900">
                              {count} dự án
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-brand-600 h-full rounded-full"
                              style={{ width: `${Math.max(count > 0 ? 12 : 3, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            </div>

            {/* Row 2.3: Bảng Thống Kê Sản Lượng Video Theo Không Gian Làm Việc (Workspace Video Analytics) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Video className="w-4 h-4 text-brand-600" />
                    <span>Thống Kê Sản Lượng Video Theo Không Gian Làm Việc (Workspace Video Analytics)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Theo dõi số lượng kịch bản, video hoàn thành, tiến độ dựng và tỷ lệ xuất bản bài giảng STEM của từng tổ bộ môn.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Tìm theo tên tổ, khoa..."
                      value={wsSearch}
                      onChange={(e) => { setWsSearch(e.target.value); setWsPage(1); }}
                      className="pl-2.5 pr-6 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs w-48 focus:outline-none focus:border-brand-500"
                    />
                    {wsSearch && (
                      <button
                        onClick={() => setWsSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => void loadWorkspaceStats(workspaceList)}
                    disabled={loadingWorkspaceStats}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Làm mới thống kê video"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingWorkspaceStats ? 'animate-spin' : ''}`} />
                    <span>Cập nhật</span>
                  </button>
                </div>
              </div>

              {/* Summary mini badges */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-[11px] text-slate-500">Tổng Không Gian Làm Việc</div>
                  <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {workspaceStats.length} nhóm
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[11px] text-emerald-700 font-medium">Video Đã Hoàn Thành</div>
                  <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                    {workspaceStats.reduce((sum, w) => sum + w.completedVideos, 0)} video
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100">
                  <div className="text-[11px] text-amber-700 font-medium">Đang Sản Xuất / Thẩm Định</div>
                  <div className="text-lg font-extrabold text-amber-700 mt-0.5">
                    {workspaceStats.reduce((sum, w) => sum + w.inProgressVideos, 0)} video
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <div className="text-[11px] text-indigo-700 font-medium">Tổng Kịch Bản Soạn Thảo</div>
                  <div className="text-lg font-extrabold text-indigo-700 mt-0.5">
                    {workspaceStats.reduce((sum, w) => sum + w.totalScripts, 0)} kịch bản
                  </div>
                </div>
              </div>

              {/* Table */}
              {loadingWorkspaceStats && workspaceStats.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                  Đang tổng hợp số liệu video các Không gian làm việc...
                </div>
              ) : sortedWorkspaceStats.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                  Chưa có dữ liệu không gian làm việc nào phù hợp.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold bg-slate-50/50">
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleWsSort('name')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Không gian làm việc</span>
                              {wsSortField === 'name' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleWsSort('department')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Khoa / Bộ môn</span>
                              {wsSortField === 'department' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleWsSort('members')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer mx-auto"
                            >
                              <span>Thành viên</span>
                              {wsSortField === 'members' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleWsSort('scripts')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer ml-auto"
                            >
                              <span>Tổng kịch bản</span>
                              {wsSortField === 'scripts' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleWsSort('completed')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer ml-auto"
                            >
                              <span>Video Đã Hoàn Thành</span>
                              {wsSortField === 'completed' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3 text-center">Đang Sản Xuất</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleWsSort('rate')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Tỷ lệ hoàn thành</span>
                              {wsSortField === 'rate' ? (
                                wsSortOrder === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 pr-3 text-right">Video bài giảng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedWorkspaceStats.map((w) => (
                          <tr key={w.workspaceId} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                                <span>{w.workspaceName}</span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">ID: {w.workspaceId.slice(0, 8)}</div>
                            </td>
                            <td className="py-3 px-3 text-slate-700 font-medium">
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200">
                                {w.department}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-slate-800">
                              {w.membersCount}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-slate-700">
                              {w.totalScripts}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{w.completedVideos} video</span>
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              {w.inProgressVideos > 0 ? (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                                  {w.inProgressVideos} video
                                </span>
                              ) : (
                                <span className="text-slate-400 font-mono text-[11px]">0</span>
                              )}
                            </td>
                            <td className="py-3 px-3 min-w-[130px]">
                              <div className="flex items-center justify-between text-[11px] mb-1 font-semibold">
                                <span className="text-slate-600">{w.completionRate}%</span>
                                <span className="text-slate-400 text-[10px]">{w.completedVideos}/{Math.max(1, w.totalScripts)}</span>
                              </div>
                              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    w.completionRate >= 80 ? 'bg-emerald-500' : w.completionRate >= 40 ? 'bg-indigo-500' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(w.completedVideos > 0 ? 8 : 0, w.completionRate))}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-3 pr-3 text-right">
                              {w.completedVideos > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenWorkspaceVideos(w)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs hover:shadow transition-all cursor-pointer"
                                  title={'Xem ' + w.completedVideos + ' video bài giảng của nhóm ' + w.workspaceName}
                                >
                                  <Film className="w-3.5 h-3.5" />
                                  <span>Xem video ({w.completedVideos})</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-400 border border-slate-200/60 cursor-not-allowed"
                                  title="Nhóm chưa có video nào hoàn thành"
                                >
                                  <Film className="w-3.5 h-3.5 opacity-40" />
                                  <span>Chưa có video</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination
                    currentPage={wsPage}
                    totalPages={totalWsPages}
                    totalItems={sortedWorkspaceStats.length}
                    pageSize={wsPageSize}
                    onPageChange={setWsPage}
                    onPageSizeChange={setWsPageSize}
                    pageSizeOptions={[5, 10, 20]}
                  />
                </>
              )}
            </div>

            {/* Row 2.5: AI Usage Telemetry Drill-down (GET /api/v1/admin/ai-usage — UC-31) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-brand-600" />
                    <span>Nhật Ký Sử Dụng AI & Chi Phí Chi Tiết (AI Usage Drill-Down — UC-31)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Thống kê chi tiết số lượt request, token tiêu thụ và chi phí ước tính theo ngày, mô hình AI và người dùng.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { void loadAiUsage(); void loadAiUsageSummary(); }}
                    disabled={loadingAiUsage || loadingAiUsageSummary}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingAiUsage || loadingAiUsageSummary ? 'animate-spin' : ''}`} />
                    <span>Tải lại</span>
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Từ ngày:</span>
                  <input
                    type="date"
                    value={aiUsageFilter.from}
                    onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, from: e.target.value, page: 0 }))}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Đến ngày:</span>
                  <input
                    type="date"
                    value={aiUsageFilter.to}
                    onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, to: e.target.value, page: 0 }))}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Model:</span>
                  <input
                    type="text"
                    placeholder="Tất cả model..."
                    value={aiUsageFilter.model}
                    onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, model: e.target.value, page: 0 }))}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs w-36"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">User ID:</span>
                  <input
                    type="text"
                    placeholder="Lọc theo User..."
                    value={aiUsageFilter.userId}
                    onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, userId: e.target.value, page: 0 }))}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs w-36"
                  />
                </div>
                {(aiUsageFilter.from || aiUsageFilter.to || aiUsageFilter.model || aiUsageFilter.userId) && (
                  <button
                    onClick={() => setAiUsageFilter({ from: '', to: '', model: '', userId: '', page: 0, size: 10 })}
                    className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Xóa lọc
                  </button>
                )}
              </div>

              <AiUsageSummaryPanel summary={aiUsageSummary} loading={loadingAiUsageSummary} />

              {/* Table */}
              {loadingAiUsage ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                  Đang tải dữ liệu AI Usage...
                </div>
              ) : !aiUsagePage || aiUsagePage.content.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                  Không tìm thấy bản ghi sử dụng AI nào trong khoảng thời gian đã chọn.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold bg-slate-50/50">
                        <th className="py-2.5 px-3">Ngày</th>
                        <th className="py-2.5 px-3">Mô hình (Model)</th>
                        <th className="py-2.5 px-3">Người dùng (User ID)</th>
                        <th className="py-2.5 px-3 text-right">Lượt gọi</th>
                        <th className="py-2.5 px-3 text-right">Tokens In</th>
                        <th className="py-2.5 px-3 text-right">Tokens Out</th>
                        <th className="py-2.5 px-3 text-right">Chi phí ước tính</th>
                        <th className="py-2.5 px-3 text-center">Thất bại</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {aiUsagePage.content.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-medium text-slate-700">{row.day}</td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-indigo-700">{row.model}</td>
                          <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">{row.userId || 'Hệ thống / Chung'}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900">{row.requestCount.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">{(row.tokensIn ?? 0).toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">{(row.tokensOut ?? 0).toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                            ${row.knownEstimatedCostUsd != null ? Number(row.knownEstimatedCostUsd).toFixed(4) : '0.0000'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {row.failedRequests > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                                {row.failedRequests}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  <div className="pt-3 flex items-center justify-between border-t border-slate-100 text-xs text-slate-500">
                    <div>
                      Trang <span className="font-bold text-slate-800">{aiUsagePage.page + 1}</span> / {Math.max(1, aiUsagePage.totalPages)} ({aiUsagePage.totalElements} bản ghi)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setAiUsageFilter((prev) => ({ ...prev, page: Math.max(0, prev.page - 1) }))}
                        disabled={aiUsagePage.page <= 0}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-xs font-semibold cursor-pointer"
                      >
                        Trước
                      </button>
                      <button
                        onClick={() => setAiUsageFilter((prev) => ({ ...prev, page: prev.page + 1 }))}
                        disabled={aiUsagePage.page >= aiUsagePage.totalPages - 1}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded text-xs font-semibold cursor-pointer"
                      >
                        Sau
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Row 3: Render Queue & Recent Render Jobs Table */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Giám Sát Hàng Đợi Kết Xuất Video (RenderJob Queue — FE-17)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Danh sách các tiến trình kết xuất MP4 từ Remotion Worker Pool.
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  Hiển thị {renderJobs.length} job gần nhất
                </span>
              </div>

              {loadingOverview ? (
                <p className="text-xs text-slate-400 py-4">Đang tải danh sách Render Jobs...</p>
              ) : renderJobs.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                  Chưa có tiến trình Render MP4 nào được ghi nhận. Khi Producer bấm "Xuất Video MP4", tiến trình sẽ hiển thị trực tiếp tại đây.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2.5 pr-4">
                            <button
                              type="button"
                              onClick={() => handleJobSort('title')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Dự án bài giảng</span>
                              {jobSortField === 'title' ? (
                                jobSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleJobSort('subject')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Môn STEM</span>
                              {jobSortField === 'subject' ? (
                                jobSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleJobSort('requester')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Người yêu cầu</span>
                              {jobSortField === 'requester' ? (
                                jobSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">Cấu hình</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleJobSort('status')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Trạng thái & Tiến độ</span>
                              {jobSortField === 'status' ? (
                                jobSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 pl-3 text-right">Kết quả</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                      {paginatedJobs.map((job) => {
                        const subjMeta = SUBJECT_LABELS[job.subject] || SUBJECT_LABELS.Physics;
                        return (
                          <tr key={job.id} className="hover:bg-slate-50/80">
                            <td className="py-3 pr-4">
                              <div className="font-bold text-slate-900">{job.projectTitle}</div>
                              <div className="text-[10px] font-mono text-slate-400">
                                Job ID: {job.externalJobId || job.id.slice(0, 8)}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${subjMeta.badgeClass}`}
                              >
                                {subjMeta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-700 font-medium">
                              {job.requestedByName}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                              {job.resolution.replace('RES_', '')} • {job.fps}fps
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    job.status === 'COMPLETED'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : job.status === 'FAILED'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                                  }`}
                                >
                                  {job.status} ({job.progress}%)
                                </span>
                                {job.stage && (
                                  <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                                    {job.stage}
                                  </span>
                                )}
                              </div>
                              {job.errorMessage && (
                                <div className="text-[10px] text-rose-600 mt-1 flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-xs">{job.errorMessage}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-3 pl-3 text-right">
                              {job.videoUrl ? (
                                <a
                                  href={job.videoUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-indigo-600 hover:underline font-bold"
                                >
                                  Xem MP4 ↗
                                </a>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={jobPage}
                  totalPages={totalJobPages}
                  totalItems={sortedJobs.length}
                  pageSize={jobPageSize}
                  onPageChange={setJobPage}
                  onPageSizeChange={setJobPageSize}
                  pageSizeOptions={[5, 10, 20]}
                />
              </>
            )}
          </div>
        </div>
      )}

        {/* ===================================================================
            TAB 2: FE-15 — MANAGE USERS & ROLES (RBAC)
           =================================================================== */}
        {activeTab === 'USERS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-6">
              <AccountProvisionForm onUserCreated={() => void loadUsersAndMembers()} />

              <CreateWorkspaceForm
                onWorkspaceCreated={(workspace) => {
                  workspaceService.setActiveWorkspaceId(workspace.id);
                  void loadUsersAndMembers();
                  onWorkspaceCreated?.(workspace);
                }}
              />

              {/* Workspace Members Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      2. Thành viên Không gian làm việc ({members.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Danh sách thành viên đang tham gia Không gian làm việc hiện tại
                    </p>
                  </div>
                  <button
                    onClick={onOpenManageMembersModal}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                  >
                    + Thêm vào Nhóm
                  </button>
                </div>

                {/* Workspace Switcher Selector */}
                {workspaceList.length > 0 && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 min-w-0">
                      <Building2 className="w-4 h-4 text-brand-600 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700 shrink-0">Nhóm:</span>
                      <div className="relative inline-flex items-center">
                        <select
                          value={currentWorkspaceId}
                          onChange={(e) => void handleSwitchWorkspace(e.target.value)}
                          className="text-xs font-bold text-brand-700 bg-white border border-slate-300 rounded-lg pl-2 pr-6 py-1 focus:ring-2 focus:ring-brand-500 focus:outline-hidden cursor-pointer truncate max-w-[180px] appearance-none"
                        >
                          {workspaceList.map((ws) => (
                            <option key={ws.id} value={ws.id}>
                              {ws.name} {ws.department ? `(${ws.department})` : ''}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-1.5 pointer-events-none" />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-brand-700 font-semibold shrink-0">
                        {currentWorkspaceId.slice(0, 6)}
                      </span>
                      <button
                        onClick={() => void handleDeleteWorkspace()}
                        title="Xóa Không gian làm việc này"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
                <div className="divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto">
                  {members.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          {initialsOf(m.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{m.name}</div>
                          <div className="text-slate-400 font-mono text-[10px] truncate">{m.username || m.googleEmail || m.email || m.id}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.isLeader && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px] border border-amber-200">
                            Trưởng nhóm
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-brand-700 font-bold text-[10px] border border-blue-200">
                          {m.role}
                        </span>
                        <button
                          onClick={() => void handleRemoveWorkspaceMember(m)}
                          title="Xóa khỏi Nhóm này"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Full System Users RBAC Table */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-rose-600" />
                    <span>Quản Lý Tài Khoản & Phân Quyền Hệ Thống (RBAC — FE-15)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Loại tài khoản (Thành viên / Quản trị viên), thêm vào Không gian làm việc, khóa hoặc xóa tài khoản. Vai trò Writer / Reviewer / Producer được gán riêng trong từng nhóm.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Tìm theo tên, tài khoản hoặc Gmail..."
                    value={userSearch}
                    onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                    className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <select
                    value={roleFilter}
                    onChange={(e) => { setRoleFilter(e.target.value); setUserPage(1); }}
                    className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-slate-50"
                  >
                    <option value="ALL">Tất cả loại tài khoản</option>
                    <option value="USER">Thành viên</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
              </div>

              {loadingUsers ? (
                <p className="text-xs text-slate-400 py-6">Đang tải danh sách tài khoản hệ thống...</p>
              ) : filteredUsers.length === 0 ? (
                <p className="text-xs text-slate-400 py-6">Không tìm thấy người dùng phù hợp.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2.5 pr-3">
                            <button
                              type="button"
                              onClick={() => handleUserSort('name')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Người dùng</span>
                              {userSortField === 'name' ? (
                                userSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleUserSort('role')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Vai trò RBAC</span>
                              {userSortField === 'role' ? (
                                userSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">Không gian làm việc hiện tại</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleUserSort('status')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Trạng thái</span>
                              {userSortField === 'status' ? (
                                userSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 pl-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                      {paginatedUsers.map((u) => {
                        const roleInfo = ROLE_LABELS[u.systemRole] || ROLE_LABELS.USER;
                        const isInWorkspace = members.some(
                          (m) => m.userId === u.id
                        );
                        return (
                          <tr key={u.id} className="hover:bg-slate-50/80">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center text-[11px] font-bold">
                                  {initialsOf(u.fullName)}
                                </span>
                                <div>
                                  <div className="font-bold text-slate-900">{u.fullName}</div>
                                  <div className="text-[11px] font-mono text-slate-400">{u.username || u.googleEmail || u.email || u.id}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={u.systemRole}
                                onChange={(e) =>
                                  void handleRoleChange(u, e.target.value as SystemUserRole)
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${roleInfo.badge}`}
                              >
                                <option value="USER">Thành viên</option>
                                <option value="ADMIN">Quản trị viên</option>
                              </select>
                            </td>
                            <td className="py-3 px-3">
                              {u.systemRole === 'ADMIN' ? (
                                <span className="text-[10px] text-slate-400 font-medium">Toàn hệ thống</span>
                              ) : isInWorkspace ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-brand-700 border border-blue-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Đã trong Nhóm</span>
                                </span>
                              ) : (
                                <div className="flex items-center gap-2">
                                <select aria-label={`Vai trò workspace của ${u.fullName}`} value={assignmentRoles[u.id]||''}
                                  onChange={e=>setAssignmentRoles(prev=>({...prev,[u.id]:e.target.value as 'writer'|'reviewer'|'producer'}))}
                                  className="border rounded px-2 py-1 text-xs">
                                  <option value="" disabled>Chọn vai trò workspace</option>
                                  <option value="writer">Writer</option><option value="reviewer">Reviewer</option><option value="producer">Producer</option>
                                </select>
                                <button
                                  disabled={!assignmentRoles[u.id]||u.status!=='ACTIVE'}
                                  onClick={() => void handleQuickAddToWorkspace(u)}
                                  className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition"
                                >
                                  + Thêm vào Nhóm
                                </button>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <button
                                onClick={() => void handleStatusToggle(u)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  u.status === 'ACTIVE'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}
                                title="Bấm để chuyển đổi ACTIVE / INACTIVE"
                              >
                                {u.status}
                              </button>
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <button
                                onClick={() => void handleDeleteUser(u)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                                title="Xóa tài khoản"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={userPage}
                  totalPages={totalUserPages}
                  totalItems={sortedUsers.length}
                  pageSize={userPageSize}
                  onPageChange={setUserPage}
                  onPageSizeChange={setUserPageSize}
                  pageSizeOptions={[5, 8, 15, 30]}
                />
              </>
            )}
          </div>
          </div>
        )}

        {/* ===================================================================
            TAB 3: FE-16 — MANAGE REMOTION TEMPLATES
           =================================================================== */}
        {activeTab === 'TEMPLATES' && (
          <div className="space-y-6">
            {/* Subject Balance Overview Cards (Review 1 requirement) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'] as const).map(
                (subj) => {
                  const meta = SUBJECT_LABELS[subj];
                  const count = templates.filter((t) => t.category === subj).length;
                  const activeCount = templates.filter(
                    (t) => t.category === subj && t.isActive
                  ).length;
                  return (
                    <button
                      key={subj}
                      onClick={() =>
                        setTemplateSubjectFilter((prev) => (prev === subj ? 'ALL' : subj))
                      }
                      className={`text-left p-4 rounded-2xl border transition ${
                        templateSubjectFilter === subj
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-mono font-bold ${
                          templateSubjectFilter === subj ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {meta.pillar}
                      </div>
                      <div className="text-sm font-extrabold mt-0.5">{meta.label}</div>
                      <div
                        className={`text-xs mt-2 font-semibold ${
                          templateSubjectFilter === subj ? 'text-emerald-300' : 'text-slate-600'
                        }`}
                      >
                        {activeCount}/{count} mẫu đang bật
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            {/* Template Registry Header & Add Button */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Danh Mục Mẫu Hoạt Họa Remotion STEM (Template Registry — FE-16)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quản lý metadata, cấu hình schema JSON và trạng thái kích hoạt của các mẫu phân cảnh đồ họa Remotion STEM.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {templateSubjectFilter !== 'ALL' && (
                    <button
                      onClick={() => { setTemplateSubjectFilter('ALL'); setTemplatePage(1); }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                    >
                      Hiển thị tất cả môn ({templates.length})
                    </button>
                  )}
                  <button
                    onClick={() => setShowNewTemplateForm((v) => !v)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Đăng ký Mẫu Template mới</span>
                  </button>
                </div>
              </div>

              {showNewTemplateForm && (
                <form
                  onSubmit={handleCreateTemplate}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
                >
                  {/* Preset Buttons for Non-Technical Users */}
                  <div className="md:col-span-4 p-3 bg-indigo-50/80 border border-indigo-100 rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 font-bold text-indigo-900 text-[11px]">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>Mẫu Cấu Hình Nhanh (Dành cho người không biết lập trình):</span>
                      </div>
                      <span className="text-[10px] text-indigo-600 font-medium">
                        Bấm 1 chạm để tự động điền JSON chuẩn
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: '📐 Toán học (Công thức)', opt: SCENE_TYPE_OPTIONS[1], name: 'Công thức & Định lý Toán học' },
                        { label: '⚛️ Vật Lý (Minh họa)', opt: SCENE_TYPE_OPTIONS[0], name: 'Mô phỏng Hiện tượng Vật Lý' },
                        { label: '🧪 Hóa Học (Phản ứng)', opt: SCENE_TYPE_OPTIONS[2], name: 'Phản ứng & Phương trình Hóa học' },
                        { label: '💻 Tin Học (Mã nguồn)', opt: SCENE_TYPE_OPTIONS[3], name: 'Minh họa Thuật toán Tin học' },
                        { label: '🧬 Sinh Học (Quy trình)', opt: SCENE_TYPE_OPTIONS[4], name: 'Sơ đồ Sinh học & Cơ chế tế bào' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setNewTemplate({
                              ...newTemplate,
                              name: preset.name,
                              category: preset.opt.category,
                              previewUrl: preset.opt.value,
                              propsSchema: preset.opt.defaultSchema,
                              defaultVisualTheme: preset.opt.theme,
                              recommendedSubjects: preset.opt.recommended,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold shadow-2xs transition cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">
                      Tên Mẫu Hoạt Họa (Template Name)
                    </label>
                    <input
                      required
                      placeholder="VD: Mô phỏng Quang hợp tế bào thực vật..."
                      value={newTemplate.name}
                      onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Môn STEM Chính</label>
                    <select
                      value={newTemplate.category}
                      onChange={(e) =>
                        setNewTemplate({ ...newTemplate, category: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                    >
                      <option value="Physics">Vật Lý (Science)</option>
                      <option value="Chemistry">Hóa Học (Science)</option>
                      <option value="Biology">Sinh Học (Science)</option>
                      <option value="ComputerScience">Tin Học (Technology)</option>
                      <option value="Math">Toán Học (Mathematics)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Loại Phân Cảnh (SceneType)
                    </label>
                    <select
                      value={newTemplate.previewUrl}
                      onChange={(e) => {
                        const selectedVal = e.target.value;
                        const matched = SCENE_TYPE_OPTIONS.find((opt) => opt.value === selectedVal);
                        setNewTemplate({
                          ...newTemplate,
                          previewUrl: selectedVal,
                          propsSchema: matched ? matched.defaultSchema : newTemplate.propsSchema,
                          category: matched ? matched.category : newTemplate.category,
                          defaultVisualTheme: matched?.theme || newTemplate.defaultVisualTheme,
                          recommendedSubjects: matched?.recommended || newTemplate.recommendedSubjects,
                        });
                      }}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                    >
                      {SCENE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-slate-700">
                        Cấu trúc Dữ liệu AI (Props Schema JSON)
                      </label>
                      <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Tự động sinh theo phân cảnh
                      </span>
                    </div>
                    <input
                      value={newTemplate.propsSchema}
                      onChange={(e) =>
                        setNewTemplate({ ...newTemplate, propsSchema: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono text-[11px]"
                      title="Nếu không rành lập trình, bạn chỉ cần giữ nguyên giá trị tự sinh này."
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      💡 <b>Dành cho người không biết code:</b> Hệ thống đã tự động điền cấu trúc chuẩn. Bạn không cần chỉnh sửa gì thêm!
                    </p>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Theme Mặc Định</label>
                    <select
                      value={newTemplate.defaultVisualTheme}
                      onChange={(e) =>
                        setNewTemplate({ ...newTemplate, defaultVisualTheme: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                    >
                      <option value="">(Không gán theme)</option>
                      <option value="default">Hiện đại (Indigo)</option>
                      <option value="cyber">Dark Cyber (Tin / Lý)</option>
                      <option value="emerald">Nature Lab (Sinh / Hóa)</option>
                      <option value="sunset">Sáng tạo (Sunset)</option>
                      <option value="academic">Học thuật (Toán)</option>
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <label className="font-bold text-slate-700 block mb-1">
                      Môn Khuyến Nghị (recommendedSubjects)
                    </label>
                    <div className="flex flex-wrap gap-4 pt-1">
                      {['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'].map((subj) => {
                        const checked = newTemplate.recommendedSubjects.includes(subj);
                        return (
                          <label key={subj} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...newTemplate.recommendedSubjects, subj]
                                  : newTemplate.recommendedSubjects.filter((s) => s !== subj);
                                setNewTemplate({ ...newTemplate, recommendedSubjects: next });
                              }}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>{subj}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex items-end justify-end gap-2 md:col-span-4">
                    <button
                      type="button"
                      onClick={() => setShowNewTemplateForm(false)}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 font-bold"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold"
                    >
                      Lưu Template
                    </button>
                  </div>
                </form>
              )}

              {/* Modal chỉnh sửa template (Edit Template Modal) */}
              {editingTemplate && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div ref={editDialog} className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
                      <div className="flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-indigo-600" />
                        <h2 className="text-sm font-bold text-slate-900">Sửa Mẫu Remotion Template</h2>
                      </div>
                      <button
                        onClick={() => setEditingTemplate(null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <form onSubmit={handleUpdateTemplateSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Tên Mẫu</label>
                        <input
                          required
                          value={editingTemplate.name}
                          onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Môn STEM Chính</label>
                          <select
                            value={editingTemplate.category}
                            onChange={(e) => setEditingTemplate({ ...editingTemplate, category: e.target.value })}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                          >
                            <option value="Physics">Vật Lý (Science)</option>
                            <option value="Chemistry">Hóa Học (Science)</option>
                            <option value="Biology">Sinh Học (Science)</option>
                            <option value="ComputerScience">Tin Học (Technology)</option>
                            <option value="Math">Toán Học (Mathematics)</option>
                          </select>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Theme Mặc Định</label>
                          <select
                            value={editingTemplate.defaultVisualTheme || ''}
                            onChange={(e) => setEditingTemplate({ ...editingTemplate, defaultVisualTheme: e.target.value })}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                          >
                            <option value="">(Không gán theme)</option>
                            <option value="default">Hiện đại (Indigo)</option>
                            <option value="cyber">Dark Cyber (Tin / Lý)</option>
                            <option value="emerald">Nature Lab (Sinh / Hóa)</option>
                            <option value="sunset">Sáng tạo (Sunset)</option>
                            <option value="academic">Học thuật (Toán)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Loại Phân Cảnh (SceneType)</label>
                        <select
                          value={editingTemplate.previewUrl || ''}
                          onChange={(e) => {
                            const selectedVal = e.target.value;
                            const matched = SCENE_TYPE_OPTIONS.find((opt) => opt.value === selectedVal);
                            setEditingTemplate({
                              ...editingTemplate,
                              previewUrl: selectedVal,
                              propsSchema: matched ? matched.defaultSchema : editingTemplate.propsSchema,
                              category: matched ? matched.category : editingTemplate.category,
                              defaultVisualTheme: matched?.theme || editingTemplate.defaultVisualTheme,
                            });
                          }}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
                        >
                          {SCENE_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="font-bold text-slate-700">Props Schema (JSON Metadata)</label>
                          <span className="text-[10px] text-slate-400">Tùy biến tham số AI sinh</span>
                        </div>
                        <input
                          value={editingTemplate.propsSchema || ''}
                          onChange={(e) => setEditingTemplate({ ...editingTemplate, propsSchema: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono text-[11px]"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Môn Khuyến Nghị (recommendedSubjects)
                        </label>
                        <div className="flex flex-wrap gap-4 pt-1">
                          {['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'].map((subj) => {
                            const cur = editingTemplate.recommendedSubjects || [];
                            const checked = cur.includes(subj);
                            return (
                              <label key={subj} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...cur, subj]
                                      : cur.filter((s) => s !== subj);
                                    setEditingTemplate({ ...editingTemplate, recommendedSubjects: next });
                                  }}
                                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span>{subj}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTemplate(null)}
                          className="px-4 py-2 border border-slate-300 text-slate-600 font-bold rounded-xl"
                        >
                          Hủy
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-indigo-600 text-white font-bold rounded-xl shadow-xs"
                        >
                          Lưu Thay Đổi
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {loadingTemplates ? (
                <p className="text-xs text-slate-400 py-6">Đang tải danh mục Remotion Templates...</p>
              ) : filteredTemplates.length === 0 ? (
                <p className="text-xs text-slate-400 py-6">Chưa có mẫu hoạt họa nào trong danh mục này.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2.5 pr-4">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('name')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Tên Mẫu Remotion Template</span>
                              {templateSortField === 'name' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('category')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Môn & Trụ Cột STEM</span>
                              {templateSortField === 'category' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('previewUrl')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Composition Binding</span>
                              {templateSortField === 'previewUrl' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">Props Schema</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('isActive')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Trạng thái</span>
                              {templateSortField === 'isActive' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-indigo-600" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-indigo-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 pl-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                      {paginatedTemplates.map((tpl) => {
                        const subjMeta =
                          SUBJECT_LABELS[tpl.category] || SUBJECT_LABELS.Physics;
                        return (
                          <tr key={tpl.id} className="hover:bg-slate-50/80">
                            <td className="py-3.5 pr-4 font-bold text-slate-900">
                              <div>{tpl.name}</div>
                              <div className="flex flex-wrap gap-1 mt-1 font-normal">
                                {tpl.defaultVisualTheme && (
                                  <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 text-[10px] font-mono border border-purple-200">
                                    Theme: {tpl.defaultVisualTheme}
                                  </span>
                                )}
                                {tpl.recommendedSubjects && tpl.recommendedSubjects.length > 0 && (
                                  <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 text-[10px] font-mono border border-blue-200">
                                    Môn: {tpl.recommendedSubjects.join(', ')}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${subjMeta.badgeClass}`}
                              >
                                {subjMeta.label} • {subjMeta.pillar}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 font-mono text-[11px] text-indigo-700 font-bold">
                              {tpl.previewUrl || 'ILLUSTRATED_EXPLAINER'}
                            </td>
                            <td className="py-3.5 px-3 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                              {tpl.propsSchema || '{}'}
                            </td>
                            <td className="py-3.5 px-3">
                              <button
                                onClick={() => void handleToggleTemplateActive(tpl)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                                  tpl.isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-300'
                                }`}
                              >
                                {tpl.isActive ? (
                                  <>
                                    <ToggleRight className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>ACTIVE</span>
                                  </>
                                ) : (
                                  <>
                                    <ToggleLeft className="w-3.5 h-3.5 text-slate-400" />
                                    <span>INACTIVE</span>
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="py-3.5 pl-3 text-right">
                              <button
                                onClick={() => setEditingTemplate(tpl)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition mr-1"
                                title="Sửa mẫu hoạt họa"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => void handleDeleteTemplate(tpl)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                                title="Xóa mẫu hoạt họa"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={templatePage}
                  totalPages={totalTemplatePages}
                  totalItems={sortedTemplates.length}
                  pageSize={templatePageSize}
                  onPageChange={setTemplatePage}
                  onPageSizeChange={setTemplatePageSize}
                  pageSizeOptions={[5, 8, 15, 30]}
                />
              </>
            )}
          </div>
        </div>
      )}
      </div>
      </fieldset>
      {selectedWsForVideos && (
        <WorkspaceVideosModal
          selectedWsForVideos={selectedWsForVideos}
          wsVideosList={wsVideosList}
          loadingWsVideos={loadingWsVideos}
          videoFilterTab={videoFilterTab}
          setVideoFilterTab={setVideoFilterTab}
          previewVideo={previewVideo}
          setPreviewVideo={setPreviewVideo}
          loadingPreviewUrl={loadingPreviewUrl}
          onPreviewVideo={(script) => void handlePreviewVideo(script)}
          onClose={() => {
            setSelectedWsForVideos(null);
            setPreviewVideo(null);
          }}
          dialogRef={wsVideosDialog}
        />
      )}
    </main>
  );
};
