import React from 'react';
import { WorkspaceSummary } from '../../../services/workspaceService';
import { GoogleWhitelistPanel } from './GoogleWhitelistPanel';
import { AiSettingsPanel } from './AiSettingsPanel';
import { StemPolicyPanel } from './StemPolicyPanel';
import { WorkspaceVideosModal } from './WorkspaceVideosModal';
import { AdminMonitoringTab } from './AdminMonitoringTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminTemplatesTab } from './AdminTemplatesTab';
import { useAdminPortal } from './useAdminPortal';
import { useDashboardTheme } from '../../../hooks/useDashboardTheme';
import { UserPlus, Activity, Users, Layers, RefreshCw, Mail, Cpu, BookOpen, Sun, Moon } from 'lucide-react';

interface AdminPortalProps {
  /** Members are added from existing accounts; there are no email invitations. */
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

export type { WorkspaceVideoStat } from './workspaceVideoStats';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onOpenManageMembersModal, onWorkspaceCreated }) => {
  const portal = useAdminPortal();
  const { isDark, toggleTheme } = useDashboardTheme();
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
    toastMsg,
    setToastMsg,
    loadOverview,
    loadUsersAndMembers,
    loadTemplates,
    loadAiUsage,
    loadAiUsageSummary,
    handlePreviewVideo,
  } = portal;

  const isAnyLoading = loadingOverview || loadingUsers || loadingTemplates || loadingAiUsage;

  const refreshAll = () => {
    void loadOverview();
    void loadUsersAndMembers();
    void loadTemplates();
    void loadAiUsage();
    void loadAiUsageSummary();
  };

  return (
    <main className="flex-1 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6 overflow-y-auto transition-colors duration-200">
      {actions.pending && (
        <p role="status" className="sticky top-0 z-50 mb-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800 px-4 py-2.5 text-xs font-semibold text-indigo-900 dark:text-indigo-200">
          Đang lưu thay đổi. Vui lòng chờ…
        </p>
      )}
      {Object.entries(loadErrors)
        .filter(([, value]) => value)
        .map(([key, value]) => (
          <div
            key={key}
            role="alert"
            className="max-w-7xl mx-auto mb-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-4 py-3 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3"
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
          {toastMsg && (
            <div
              role="status"
              className="fixed bottom-5 right-5 max-w-[calc(100vw-2.5rem)] z-50 bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2.5 toast-anim"
            >
              <span aria-hidden="true" className="text-indigo-400">ℹ</span>
              <span>{toastMsg}</span>
              <button
                type="button"
                aria-label="Đóng thông báo Admin"
                onClick={() => setToastMsg(null)}
                className="ml-1 text-slate-400 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* Bento Header Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4 transition-colors">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  TRUNG TÂM QUẢN TRỊ HỆ THỐNG
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
                Bảng Quản Trị &amp; Giám Sát Vận Hành STEMotion
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
                Quản lý người dùng &amp; phân quyền, kho mẫu hoạt họa Remotion STEM, ngân sách AI, danh mục chính sách STEM và giám sát hàng đợi kết xuất.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              <button
                disabled={isAnyLoading}
                onClick={refreshAll}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnyLoading ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''}`} />
                <span>
                  {isAnyLoading ? 'Đang tải số liệu…' : 'Làm mới số liệu'}
                </span>
              </button>

              <button
                onClick={onOpenManageMembersModal}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Quản lý thành viên nhóm</span>
              </button>
            </div>
          </div>

          {/* Segmented Bento Navigation Tabs */}
          <nav
            aria-label="Điều hướng quản trị"
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1.5 shadow-xs grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-1.5"
          >
            <button
              onClick={() => setActiveTab('MONITORING')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'MONITORING'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Giám Sát Hệ Thống</span>
            </button>

            <button
              onClick={() => setActiveTab('USERS')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer tabular-nums ${
                activeTab === 'USERS'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Người Dùng &amp; Phân Quyền ({users.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('GOOGLE_WHITELIST')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'GOOGLE_WHITELIST'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Whitelist Google</span>
            </button>

            <button
              onClick={() => setActiveTab('TEMPLATES')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer tabular-nums ${
                activeTab === 'TEMPLATES'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Kho Mẫu Hoạt Họa ({templates.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('AI_SETTINGS')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'AI_SETTINGS'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">AI &amp; Ngân Sách</span>
            </button>

            <button
              onClick={() => setActiveTab('STEM_POLICY')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                activeTab === 'STEM_POLICY'
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Chính Sách STEM</span>
            </button>
          </nav>

          {/* Active Tab Content with smooth entry */}
          <div key={activeTab} className="bento-enter">
            {activeTab === 'GOOGLE_WHITELIST' && <GoogleWhitelistPanel />}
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
