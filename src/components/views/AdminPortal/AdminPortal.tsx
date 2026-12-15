import React, { useCallback, useEffect, useState } from 'react';
import { WorkspaceSummary } from '../../../services/workspaceService';
import { dismissAppToast, showAppToast } from '../../../lib/toast';
import { GoogleWhitelistPanel } from './GoogleWhitelistPanel';
import { WorkspaceApplicationsPanel } from './WorkspaceApplicationsPanel';
import { workspaceApplicationService } from '../../../services/workspaceApplicationService';
import { AiSettingsPanel } from './AiSettingsPanel';
import { StemPolicyPanel } from './StemPolicyPanel';
import { WorkspaceVideosModal } from './WorkspaceVideosModal';
import { AdminMonitoringTab } from './AdminMonitoringTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminTemplatesTab } from './AdminTemplatesTab';
import { useAdminPortal } from './useAdminPortal';
import { PublishModal } from '../../modals/PublishModal';
import { UserPlus, Activity, Users, Layers, RefreshCw, Mail, Cpu, BookOpen, ClipboardList } from 'lucide-react';

interface AdminPortalProps {
  /** Members are added from existing accounts; there are no email invitations. */
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

export type { WorkspaceVideoStat } from './workspaceVideoStats';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onOpenManageMembersModal, onWorkspaceCreated }) => {
  const portal = useAdminPortal();
  /** Pending workspace applications, shown on their tab. */
  const [pendingApplications, setPendingApplications] = useState(0);
  const refreshPendingApplications = useCallback(() => {
    workspaceApplicationService.list('PENDING').then((rows) => setPendingApplications(rows.length)).catch(() => {});
  }, []);
  useEffect(() => { refreshPendingApplications(); }, [refreshPendingApplications]);
  const {
    actions,
    loadErrors,
    activeTab,
    setActiveTab,
    loadingOverview,
    users,
    loadingUsers,
    templates,
    loadingTemplates,
    loadingAiUsage,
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
    loadOverview,
    loadUsersAndMembers,
    loadTemplates,
    loadAiUsage,
    loadAiUsageSummary,
    handlePreviewVideo,
    publishTarget,
    loadingPublishId,
    handleOpenPublish,
    handleClosePublish,
    handlePublished,
    notify,
  } = portal;

  const isAnyLoading = loadingOverview || loadingUsers || loadingTemplates || loadingAiUsage;

  const refreshAll = () => {
    void loadOverview();
    void loadUsersAndMembers();
    void loadTemplates();
    void loadAiUsage();
    void loadAiUsageSummary();
  };

  useEffect(() => {
    const ADMIN_SAVING_TOAST_ID = 'stemotion-admin-saving';
    if (actions.pending) {
      showAppToast('Đang lưu thay đổi. Vui lòng chờ…', 'info', {
        id: ADMIN_SAVING_TOAST_ID,
        title: 'Đang xử lý',
        loading: true,
        duration: Infinity,
      });
    } else {
      dismissAppToast(ADMIN_SAVING_TOAST_ID);
    }
    return () => dismissAppToast(ADMIN_SAVING_TOAST_ID);
  }, [actions.pending]);

  return (
    <main className="flex-1 bg-slate-50 text-slate-900 p-4 sm:p-6 overflow-y-auto">
      {Object.entries(loadErrors)
        .filter(([, value]) => value)
        .map(([key, value]) => (
          <div
            key={key}
            role="alert"
            className="max-w-7xl mx-auto mb-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-4 py-3 rounded-xl text-[13px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3"
          >
            <p>{value}</p>
            <button
              className="underline font-bold shrink-0 cursor-pointer hover:text-amber-700 dark:hover:text-amber-100"
              onClick={refreshAll}
            >
              Thử tải lại dữ liệu
            </button>
          </div>
        ))}

      <fieldset disabled={actions.pending} aria-busy={actions.pending} className="min-w-0">
        <div className="max-w-7xl w-full mx-auto space-y-4 pb-10">
          {/* Bento Header Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 transition-colors">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-50 dark:bg-brand-950/70 text-brand-700 dark:text-brand-300 border border-brand-200/80 dark:border-brand-800/70">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
                  TRUNG TÂM QUẢN TRỊ HỆ THỐNG
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
                Bảng Quản Trị &amp; Giám Sát Vận Hành STEMotion
              </h1>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
                Quản lý người dùng &amp; phân quyền, kho mẫu hoạt họa Remotion STEM, ngân sách AI, danh mục chính sách STEM và giám sát hàng đợi kết xuất.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={isAnyLoading}
                onClick={refreshAll}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-xl text-[13px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isAnyLoading ? 'animate-spin text-brand-600 dark:text-brand-400' : ''}`} />
                <span>
                  {isAnyLoading ? 'Đang tải số liệu…' : 'Làm mới số liệu'}
                </span>
              </button>

              <button
                onClick={onOpenManageMembersModal}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-400 text-white rounded-xl text-[13px] font-bold flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Quản lý thành viên nhóm</span>
              </button>
            </div>
          </div>

          {/* Segmented Bento Navigation Tabs */}
          <nav
            aria-label="Điều hướng quản trị"
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-1.5 flex flex-wrap items-center gap-1.5"
          >
            <button
              onClick={() => setActiveTab('MONITORING')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'MONITORING'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <span className="truncate">Giám Sát Hệ Thống</span>
            </button>

            <button
              onClick={() => setActiveTab('USERS')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer tabular-nums ${
                activeTab === 'USERS'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate">Người Dùng &amp; Phân Quyền ({users.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('APPLICATIONS')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer tabular-nums ${
                activeTab === 'APPLICATIONS'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span className="truncate">Đơn đăng ký ({pendingApplications})</span>
            </button>

            <button
              onClick={() => setActiveTab('GOOGLE_WHITELIST')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'GOOGLE_WHITELIST'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">Whitelist Google</span>
            </button>

            <button
              onClick={() => setActiveTab('TEMPLATES')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer tabular-nums ${
                activeTab === 'TEMPLATES'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span className="truncate">Kho Mẫu Hoạt Họa ({templates.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('AI_SETTINGS')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'AI_SETTINGS'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Cpu className="w-4 h-4 shrink-0" />
              <span className="truncate">AI &amp; Ngân Sách</span>
            </button>

            <button
              onClick={() => setActiveTab('STEM_POLICY')}
              className={`py-2 px-3 rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'STEM_POLICY'
                  ? 'bg-brand-600 dark:bg-brand-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">Chính Sách STEM</span>
            </button>
          </nav>

          {/* Active Tab Content with smooth entry */}
          <div key={activeTab} className="bento-enter">
            {activeTab === 'GOOGLE_WHITELIST' && <GoogleWhitelistPanel />}
            {activeTab === 'APPLICATIONS' && <WorkspaceApplicationsPanel onChanged={refreshPendingApplications} onWorkspaceCreated={onWorkspaceCreated} />}
            {activeTab === 'AI_SETTINGS' && <AiSettingsPanel />}
            {activeTab === 'STEM_POLICY' && <StemPolicyPanel />}
            {activeTab === 'MONITORING' && <AdminMonitoringTab portal={portal} />}
            {activeTab === 'USERS' && (
              <AdminUsersTab
                portal={portal}
                onOpenManageMembersModal={onOpenManageMembersModal}
                onWorkspaceCreated={onWorkspaceCreated}
              />
            )}
            {activeTab === 'TEMPLATES' && <AdminTemplatesTab portal={portal} />}
          </div>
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
          onPublish={(script) => void handleOpenPublish(script)}
          loadingPublishId={loadingPublishId}
          onClose={() => {
            setSelectedWsForVideos(null);
            setPreviewVideo(null);
          }}
          dialogRef={wsVideosDialog}
        />
      )}
      {publishTarget && (
        <PublishModal
          isOpen
          canPublish
          script={publishTarget}
          onClose={handleClosePublish}
          onNotify={(message, type) => notify(message, type ?? 'info')}
          onPublished={handlePublished}
        />
      )}
    </main>
  );
};
