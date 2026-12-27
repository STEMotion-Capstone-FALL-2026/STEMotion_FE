import type { WorkspaceSummary } from '../../../services/workspaceService';
import type { STEMScript } from '../../../types/stem';
import { apiClient } from '../../../services/apiClient';

export interface WorkspaceVideoStat {
  workspaceId: string;
  workspaceName: string;
  workspaceStatus?: WorkspaceSummary['status'];
  department: string;
  membersCount: number;
  totalScripts: number;
  completedVideos: number;
  inProgressVideos: number;
  unrenderedScripts: number;
  completionRate: number;
  scripts?: STEMScript[];
}

export function isCompletedVideo(script: STEMScript): boolean {
  return script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED';
}

export async function loadWorkspaceVideoStat(ws: WorkspaceSummary): Promise<WorkspaceVideoStat> {
  const workspace = {
    workspaceId: ws.id,
    workspaceName: ws.name,
    workspaceStatus: ws.status,
    department: ws.department || 'Chung',
    membersCount: ws.membersCount || 0,
  };
  try {
    const response = await apiClient.get<STEMScript[]>(`/workspaces/${ws.id}/scripts`);
    const scripts = Array.isArray(response) ? response : [];
    const completedVideos = scripts.filter(isCompletedVideo).length;
    return {
      ...workspace,
      scripts,
      totalScripts: scripts.length,
      completedVideos,
      inProgressVideos: scripts.filter(s => s.videoStatus === 'RENDERING' || s.videoStatus === 'IN_QA').length,
      unrenderedScripts: scripts.filter(s => !s.videoStatus || s.videoStatus === 'NOT_RENDERED').length,
      completionRate: scripts.length ? Math.round(completedVideos * 100 / scripts.length) : 0,
    };
  } catch {
    const totalScripts = ws.activeProjects || 0;
    return { ...workspace, totalScripts, completedVideos: 0, inProgressVideos: 0, unrenderedScripts: totalScripts, completionRate: 0 };
  }
}
