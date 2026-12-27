import type { AppToastType } from '../../lib/toast';
import React from 'react';
import { ProposeProjectModal } from '../collab/ProposeProjectModal';
import { ProjectTeamModal } from '../collab/ProjectTeamModal';
import { LeaderDashboardModal } from '../collab/LeaderDashboardModal';
import { ProfileSettingsModal } from '../modals/ProfileSettingsModal';
import { TemplateCatalogModal } from '../modals/TemplateCatalogModal';
import { PublishModal } from '../modals/PublishModal';
import { CreateProjectModal } from '../modals/CreateProjectModal';
import { ManageMembersModal } from '../modals/ManageMembersModal';
import { ChangePasswordModal } from '../modals/ChangePasswordModal';
import { DraftReviewModal, type PendingDraft } from '../modals/DraftReviewModal';
import { WorkspacePickerModal } from '../modals/WorkspacePickerModal';
import { VersionDiffModal } from '../modals/VersionDiffModal';
import { CreateWorkspaceModal } from '../modals/CreateWorkspaceModal';
import { YouTubeChannelModal } from '../youtube/YouTubeChannelModal';
import { authService, workspaceService, projectService, type AppView } from '../../services';
import type { WorkspaceSummary } from '../../services/workspaceService';
import type { CurriculumOutcome } from '../../services/curriculumService';
import type { STEMScript, SceneData } from '../../types/stem';

interface SessionModalsProps {
  script: STEMScript;
  setScript: React.Dispatch<React.SetStateAction<STEMScript>>;
  selectedScene: SceneData | undefined;
  currentRole: AppView;
  currentUser: ReturnType<typeof authService.getCurrentUser>;
  setCurrentUser: React.Dispatch<React.SetStateAction<ReturnType<typeof authService.getCurrentUser>>>;
  isLeader: boolean;
  workspaces: any[];
  activeGroup: { id?: string; name: string; code: string };
  setActiveGroup: React.Dispatch<React.SetStateAction<{ id?: string; name: string; code: string }>>;
  workspaceChoices: WorkspaceSummary[] | null;
  setWorkspaceChoices: React.Dispatch<React.SetStateAction<WorkspaceSummary[] | null>>;
  isProposeOpen: boolean;
  setIsProposeOpen: (open: boolean) => void;
  isLeaderDashboardOpen: boolean;
  setIsLeaderDashboardOpen: (open: boolean) => void;
  teamProject: { id: string; title: string } | null;
  setTeamProject: (p: { id: string; title: string } | null) => void;
  isCreateProjectModalOpen: boolean;
  setIsCreateProjectModalOpen: (open: boolean) => void;
  createProjectTopic?: string;
  isManageMembersModalOpen: boolean;
  setIsManageMembersModalOpen: (open: boolean) => void;
  youtubeModal: { workspaceId: string; announce: boolean } | null;
  setYoutubeModal: (m: { workspaceId: string; announce: boolean } | null) => void;
  isCreateWorkspaceModalOpen: boolean;
  setIsCreateWorkspaceModalOpen: (open: boolean) => void;
  pendingDraft: (PendingDraft & { outcome: CurriculumOutcome; requestId?: string }) | null;
  acceptDraft: () => Promise<void>;
  ignoreDraft: () => Promise<void>;
  isChangePasswordModalOpen: boolean;
  setIsChangePasswordModalOpen: (open: boolean) => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
  isPublishModalOpen: boolean;
  setIsPublishModalOpen: (open: boolean) => void;
  isSwapAssetModalOpen: boolean;
  setIsSwapAssetModalOpen: (open: boolean) => void;
  isVersionDiffModalOpen: boolean;
  setIsVersionDiffModalOpen: (open: boolean) => void;
  workspaceReadOnly?: boolean;
  onCreateProject: (
    title: string,
    outcome: CurriculumOutcome,
    useAi?: boolean,
    targetDurationSec?: number,
    approach?: string
  ) => Promise<void>;
  onAddNewScene: (
    typeOrTemplate: SceneData['type'] | import('../../lib/templateCatalog').ResolvedTemplateItem
  ) => Promise<void>;
  onOpenProject: (projectId: string) => Promise<void>;
  onRefreshProjectsList: () => Promise<void>;
  onBootstrapFromApi: () => Promise<void>;
  onLogout: () => void;
  showToast: (message: string, type?: AppToastType) => void;
}

export const SessionModals: React.FC<SessionModalsProps> = ({
  script,
  setScript,
  selectedScene,
  currentRole,
  currentUser,
  setCurrentUser,
  isLeader,
  workspaces,
  activeGroup,
  setActiveGroup,
  workspaceChoices,
  setWorkspaceChoices,
  isProposeOpen,
  setIsProposeOpen,
  isLeaderDashboardOpen,
  setIsLeaderDashboardOpen,
  teamProject,
  setTeamProject,
  isCreateProjectModalOpen,
  setIsCreateProjectModalOpen,
  createProjectTopic,
  isManageMembersModalOpen,
  setIsManageMembersModalOpen,
  youtubeModal,
  setYoutubeModal,
  isCreateWorkspaceModalOpen,
  setIsCreateWorkspaceModalOpen,
  pendingDraft,
  acceptDraft,
  ignoreDraft,
  isChangePasswordModalOpen,
  setIsChangePasswordModalOpen,
  profileOpen,
  setProfileOpen,
  isPublishModalOpen,
  setIsPublishModalOpen,
  isSwapAssetModalOpen,
  setIsSwapAssetModalOpen,
  isVersionDiffModalOpen,
  setIsVersionDiffModalOpen,
  workspaceReadOnly = false,
  onCreateProject,
  onAddNewScene,
  onOpenProject,
  onRefreshProjectsList,
  onBootstrapFromApi,
  onLogout,
  showToast,
}) => {
  const cachedWsId = workspaceService.getCachedWorkspaceId() || workspaces[0]?.id || '';

  return (
    <>
      <ProposeProjectModal
        isOpen={isProposeOpen}
        workspaceId={cachedWsId}
        onClose={() => setIsProposeOpen(false)}
        onProposed={() => showToast('Đã gửi đề xuất dự án cho Trưởng nhóm.', 'success')}
      />
      <LeaderDashboardModal
        isOpen={isLeaderDashboardOpen}
        onClose={() => setIsLeaderDashboardOpen(false)}
        currentUserId={currentUser.id}
        workspaceReadOnly={workspaceReadOnly}
        onChanged={() => void onRefreshProjectsList()}
        onOpenProject={(projectId) => {
          setIsLeaderDashboardOpen(false);
          void onOpenProject(projectId);
        }}
      />
      {teamProject && (
        <ProjectTeamModal
          isOpen
          projectId={teamProject.id}
          projectTitle={teamProject.title}
          workspaceId={cachedWsId}
          currentUserId={currentUser.id}
          canManage={!workspaceReadOnly && (isLeader || currentUser.systemRole === 'ADMIN')}
          workspaceReadOnly={workspaceReadOnly}
          onClose={() => setTeamProject(null)}
        />
      )}
      <CreateProjectModal
        isOpen={isCreateProjectModalOpen}
        onClose={() => setIsCreateProjectModalOpen(false)}
        onCreate={onCreateProject}
        initialTitle={createProjectTopic}
      />

      <ManageMembersModal
        isOpen={isManageMembersModalOpen}
        onClose={() => setIsManageMembersModalOpen(false)}
        workspaceId={cachedWsId}
        workspaceName={
          workspaces.find((w) => w.id === cachedWsId)?.name ||
          (activeGroup.name || workspaces[0]?.name || 'Không gian làm việc')
        }
        currentUserId={currentUser.id}
        isAdmin={currentUser.systemRole === 'ADMIN'}
        workspaceReadOnly={workspaceReadOnly}
        workspaces={workspaces}
        onSelectWorkspace={(newWsId) => {
          workspaceService.setActiveWorkspaceId(newWsId);
          const found = workspaces.find((w) => w.id === newWsId);
          if (found) {
            setActiveGroup({ id: found.id, name: found.name, code: found.id.slice(0, 6) });
          }
          void onBootstrapFromApi();
        }}
        onMembersUpdated={() => {
          void onBootstrapFromApi();
        }}
      />

      <YouTubeChannelModal
        isOpen={Boolean(youtubeModal)}
        onClose={() => setYoutubeModal(null)}
        workspaceId={youtubeModal?.workspaceId ?? ''}
        workspaceName={workspaces.find((w) => w.id === youtubeModal?.workspaceId)?.name}
        canManage={(() => {
          const targetWs = workspaces.find((w) => w.id === youtubeModal?.workspaceId);
          const targetReadOnly =
            targetWs?.status === 'INACTIVE' ||
            targetWs?.status === 'ARCHIVED' ||
            (youtubeModal?.workspaceId === cachedWsId && workspaceReadOnly);
          return !targetReadOnly && (currentUser.systemRole === 'ADMIN' || targetWs?.myRole === 'producer');
        })()}
        announceReturn={youtubeModal?.announce}
        onNotify={showToast}
      />

      <CreateWorkspaceModal
        isOpen={isCreateWorkspaceModalOpen}
        onClose={() => setIsCreateWorkspaceModalOpen(false)}
        onWorkspaceCreated={(created) => {
          workspaceService.setActiveWorkspaceId(created.id);
          void onBootstrapFromApi();
        }}
      />

      {pendingDraft && <DraftReviewModal draft={pendingDraft} onAccept={acceptDraft} onIgnore={ignoreDraft} />}

      {workspaceChoices && !isChangePasswordModalOpen && (
        <WorkspacePickerModal
          workspaces={workspaceChoices}
          onPick={(workspaceId) => {
            workspaceService.setActiveWorkspaceId(workspaceId);
            setWorkspaceChoices(null);
            void onBootstrapFromApi();
          }}
        />
      )}

      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onSuccess={() => {
          setIsChangePasswordModalOpen(false);
          setCurrentUser(authService.getCurrentUser());
          showToast('Đã đổi mật khẩu.', 'success');
          void onBootstrapFromApi();
        }}
        onLogout={onLogout}
      />

      {profileOpen && <ProfileSettingsModal onClose={() => setProfileOpen(false)} onUpdated={setCurrentUser} />}

      <PublishModal
        canPublish={!workspaceReadOnly && (currentRole === 'producer' || currentUser.systemRole === 'ADMIN')}
        onPublished={async () => {
          const published = await projectService.getProjectById(script.id);
          setScript((previous) => (previous.id === published.id ? published : previous));
        }}
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        script={script}
        onNotify={showToast}
        selectedScene={selectedScene}
      />

      <TemplateCatalogModal
        isOpen={isSwapAssetModalOpen}
        onClose={() => setIsSwapAssetModalOpen(false)}
        onSelectTemplate={(template) => {
          void onAddNewScene(template);
        }}
      />

      <VersionDiffModal
        projectId={script.id}
        isOpen={isVersionDiffModalOpen}
        onClose={() => setIsVersionDiffModalOpen(false)}
      />
    </>
  );
};
