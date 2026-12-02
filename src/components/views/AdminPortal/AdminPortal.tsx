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
import { UserPlus, Activity, Users, Layers, RefreshCw } from 'lucide-react';

interface AdminPortalProps {
  /** Members are added from existing accounts; there are no email invitations. */
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: WorkspaceSummary) => void;
}

export type { WorkspaceVideoStat } from './workspaceVideoStats';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onOpenManageMembersModal, onWorkspaceCreated }) => {
  const portal = useAdminPortal();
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

  return (
    <main className="flex-1 bg-slate-50 p-6 overflow-y-auto">
      {actions.pending && (
        <p role="status" className="sticky top-0 z-50 bg-indigo-50 p-3 text-sm text-indigo-900">
          Đang lưu thay đổi. Vui lòng chờ…
        </p>
      )}
      {Object.entries(loadErrors)
        .filter(([, value]) => value)
        .map(([key, value]) => (
          <div key={key} role="alert" className="bg-amber-50 border border-amber-200 p-3 rounded text-sm">
            <p>{value}</p>
            <button
              className="underline"
              onClick={() => {
                void loadOverview();
                void loadUsersAndMembers();
                void loadTemplates();
                void loadAiUsage();
                void loadAiUsageSummary();
              }}
            >
              Thử tải lại dữ liệu
            </button>
          </div>
        ))}
      <fieldset disabled={actions.pending} aria-busy={actions.pending} className="min-w-0">
        <div className="max-w-7xl w-full mx-auto space-y-6 pb-10">
          {toastMsg && (
            <div
              role="status"
              className="fixed bottom-5 right-5 max-w-[calc(100vw-2.5rem)] z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2"
            >
              <span aria-hidden="true">ℹ</span>
              <span>{toastMsg}</span>
              <button type="button" aria-label="Đóng thông báo Admin" onClick={() => setToastMsg(null)}>
                ×
              </button>
            </div>
          )}

          {/* Header Banner */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  ADMIN CONTROL CENTER
                </span>
                <span className="text-[11px] text-slate-400 font-mono">FE-15 • FE-16 • FE-17</span>
              </div>
              <h1 className="text-xl font-extrabold text-slate-900 mt-1">
                Bảng Quản Trị Hệ Thống & Giám Sát Vận Hành STEMotion
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Quản lý người dùng & phân quyền RBAC (FE-15), Thư viện mẫu hoạt họa Remotion STEM (FE-16), Giám sát
                hàng đợi Render & Chi phí AI (FE-17).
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
                <span>
                  {loadingOverview || loadingUsers || loadingTemplates || loadingAiUsage
                    ? 'Đang tải số liệu…'
                    : 'Làm mới số liệu'}
                </span>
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

          {/* Navigation Tabs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap gap-1.5">
            <button
              onClick={() => setActiveTab('MONITORING')}
              className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                activeTab === 'MONITORING' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>FE-17: Giám Sát Render Queue & AI Cost</span>
            </button>

            <button
              onClick={() => setActiveTab('USERS')}
              className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                activeTab === 'USERS' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>FE-15: Người Dùng & Phân Quyền RBAC ({users.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('GOOGLE_WHITELIST')}
              className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${
                activeTab === 'GOOGLE_WHITELIST' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Whitelist Google
            </button>

            <button
              onClick={() => setActiveTab('TEMPLATES')}
              className={`flex-1 min-w-[220px] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                activeTab === 'TEMPLATES' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>FE-16: Quản Lý Kho Remotion Templates ({templates.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('AI_SETTINGS')}
              className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${
                activeTab === 'AI_SETTINGS' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              AI &amp; ngân sách
            </button>

            <button
              onClick={() => setActiveTab('STEM_POLICY')}
              className={`flex-1 min-w-[180px] py-2.5 px-4 rounded-xl text-xs font-bold ${
                activeTab === 'STEM_POLICY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Chính sách STEM
            </button>
          </div>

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
