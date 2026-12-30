import React, { useCallback, useEffect, useState } from 'react';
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
import { Notice } from '../../ui/Notice';
import { Spinner } from '../../ui/States';
import { PublishModal } from '../../modals/PublishModal';
import { Activity, Users, Layers, RefreshCw, Mail, Cpu, BookOpen, ClipboardList } from 'lucide-react';

interface AdminPortalProps {
  /** Members are added from existing accounts; there are no email invitations. */
  onOpenManageMembersModal: () => void;
  onWorkspaceCreated?: (workspace: { id: string }) => void;
}

export type { WorkspaceVideoStat } from './workspaceVideoStats';

const TABS = [
  { id: 'MONITORING', label: 'Giám sát', icon: Activity },
  { id: 'USERS', label: 'Người dùng', icon: Users },
  { id: 'APPLICATIONS', label: 'Đơn đăng ký', icon: ClipboardList },
  { id: 'GOOGLE_WHITELIST', label: 'Gmail được phép', icon: Mail },
  { id: 'TEMPLATES', label: 'Kho mẫu cảnh', icon: Layers },
  { id: 'AI_SETTINGS', label: 'Cấu hình AI', icon: Cpu },
  { id: 'STEM_POLICY', label: 'Danh mục STEM', icon: BookOpen },
] as const;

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
    loadingUsers,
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
      showAppToast('Đang lưu thay đổi…', 'info', {
        id: ADMIN_SAVING_TOAST_ID,
        loading: true,
        duration: Infinity,
      });
    } else {
      dismissAppToast(ADMIN_SAVING_TOAST_ID);
    }
    return () => dismissAppToast(ADMIN_SAVING_TOAST_ID);
  }, [actions.pending]);

  return (
    <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-slate-50 p-4 text-sm text-slate-900">
      <fieldset disabled={actions.pending} aria-busy={actions.pending} className="m-0 min-w-0 max-w-full border-0 p-0">
        <div className="mx-auto w-full max-w-7xl space-y-4 pb-10">
          <h1 className="sr-only">Quản trị hệ thống</h1>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Điều hướng quản trị" className="tabs min-w-0 flex-1 gap-1">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined} onClick={() => setActiveTab(id)} className="tab">
                  <Icon aria-hidden="true" className="h-4 w-4" /> {label}
                  {id === 'APPLICATIONS' && pendingApplications > 0 && <span className="badge badge-warn" title="Đơn đang chờ duyệt">{pendingApplications}</span>}
                </button>
              ))}
            </nav>
            <button type="button" disabled={isAnyLoading} onClick={refreshAll} className="btn btn-ghost btn-sm btn-icon ml-auto" aria-label="Làm mới số liệu" title="Làm mới số liệu">{isAnyLoading ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />}</button>
          </div>
          {Object.entries(loadErrors).filter(([, value]) => value).map(([key, value]) => (
            <Notice key={key} tone="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={refreshAll}>Tải lại</button>}>{value}</Notice>
          ))}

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
          onPublish={
            !selectedWsForVideos.workspaceStatus || selectedWsForVideos.workspaceStatus === 'ACTIVE'
              ? (script) => void handleOpenPublish(script)
              : undefined
          }
          loadingPublishId={loadingPublishId}
          onClose={() => {
            setSelectedWsForVideos(null);
            setPreviewVideo(null);
          }}
        />
      )}
      {publishTarget && (
        <PublishModal
          isOpen
          canPublish={!selectedWsForVideos?.workspaceStatus || selectedWsForVideos.workspaceStatus === 'ACTIVE'}
          script={publishTarget}
          onClose={handleClosePublish}
          onNotify={(message, type) => notify(message, type ?? 'info')}
          onPublished={handlePublished}
        />
      )}
    </main>
  );
};
