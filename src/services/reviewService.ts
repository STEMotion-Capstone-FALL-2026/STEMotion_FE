import { roleName } from '../lib/roles';
import { stemAssessmentPayload, stemChangePayload } from './stemClient';
import { apiClient } from './apiClient';
import { FeedbackComment, STEMScript, StemAssessment, StemChangeTarget } from '../types/stem';
import { projectService } from './projectService';
import { workspaceService } from './workspaceService';
import type { CompositionSaver } from './compositionService';

function toComment(c: any): FeedbackComment {
  return {
    id: c.id,
    author: c.author,
    avatar: c.avatar,
    // The server knows only the account type here; "Thành viên" after every name would say nothing.
    role: c.systemRole === 'ADMIN' ? roleName('ADMIN') : undefined,
    timestampSec: c.timestampSec ?? 0,
    // A returned script has new scene ids; the server says which current scene the note belongs to.
    sceneId: c.currentSceneId ?? c.sceneId ?? undefined,
    content: c.content,
    status: c.status,
    createdAt: c.createdAt,
    clipId: c.clipId ?? undefined,
    parentId: c.parentId ?? undefined,
    resolvedByName: c.resolvedByName ?? undefined,
    resolvedAt: c.resolvedAt ?? undefined,
    attachment: c.attachment ?? null,
  };
}

/** The comment as JSON, plus its file as a second part when there is one. */
function sendComment(endpoint: string, body: object, file?: File | null): Promise<any> {
  if (!file) return apiClient.post<any>(endpoint, body);
  const form = new FormData();
  form.append('comment', new Blob([JSON.stringify(body)], { type: 'application/json' }));
  form.append('file', file, file.name);
  return apiClient.postForm<any>(endpoint, form);
}

export function groupCommentsWithReplies(comments: FeedbackComment[]): FeedbackComment[] {
  const rootComments: (FeedbackComment & { replies: FeedbackComment[] })[] = [];
  const replyMap = new Map<string, FeedbackComment[]>();

  for (const c of comments) {
    if (c.parentId) {
      if (!replyMap.has(c.parentId)) {
        replyMap.set(c.parentId, []);
      }
      replyMap.get(c.parentId)!.push(c);
    }
  }

  for (const c of comments) {
    if (!c.parentId) {
      rootComments.push({
        ...c,
        replies: replyMap.get(c.id) || [],
      });
    }
  }

  return rootComments;
}

export interface ReviewHistoryEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: 'APPROVE' | 'REJECT';
  targetType: 'SCRIPT' | 'CLIP' | 'COMPOSITION';
  scriptVersionNo?: number | null;
  clipId?: string | null;
  compositionRevision?: number | null;
  note?: string | null;
  createdAt: string;
}

export type QaSeverity = 'PASS' | 'WARN' | 'FAIL';

export type QaCheck =
  | 'DURATION_BOUNDS'
  | 'NARRATION_PACING'
  | 'ON_SCREEN_TEXT_OVERFLOW'
  | 'CONTRAST_READABILITY'
  | 'SCENE_STRUCTURE'
  | 'RENDER_FRESHNESS'
  | 'CAPTION_SYNC';

export interface QaFinding {
  check: QaCheck;
  severity: QaSeverity;
  sceneId?: string | null;
  message: string;
  suggestion?: string | null;
}

export interface QaReport {
  projectId: string;
  passed: boolean;
  failCount: number;
  warnCount: number;
  findings: QaFinding[];
  evaluatedAgainst?: {jobId?:string;snapshotId?:string;inputHash?:string;assurance?:string}|null;
}

export interface ReviewQueueItem {
  id: string;
  title: string;
  subject: string;
  gradeLevel: string;
  totalDurationSeconds: number;
  sceneCount: number;
  scriptStatus: string;
  videoStatus: string;
  ownerName?: string;
  workspaceName?: string;
  updatedAt: string;
}

/** The server's check results still say "clip" and an old button name; the interface has one word for each. */
const sayVideo = (text: string) => text.replace(/\bClip\b/g, 'Video').replace(/\bclip\b/g, 'video')
  .replace(/Đồng bộ thời lượng theo giọng đọc( lại)?/g, 'Khớp lại giọng đọc và phụ đề');

/** Only server-confirmed decisions and comments are reflected in the studio. */
export const reviewService = {
  async getComments(projectId: string): Promise<FeedbackComment[]> {
    return (await apiClient.get<any[]>(`/scripts/${projectId}/qa-comments`)).map(toComment);
  },

  async getReviewHistory(projectId: string): Promise<ReviewHistoryEntry[]> {
    const res = await apiClient.get<ReviewHistoryEntry[]>(`/scripts/${projectId}/review-history`);
    return Array.isArray(res) ? res : [];
  },

  async submitReviewDecision(
    projectId: string,
    decision: 'APPROVED' | 'CHANGE_REQUESTED',
    feedbackNote?: string,
    stemAssessment?: StemAssessment,
    changeTarget?: StemChangeTarget
  ): Promise<STEMScript> {
    const path = decision === 'APPROVED' ? 'approve' : 'request-changes';
    const payload: Record<string, any> = { note: feedbackNote || undefined };
    if (decision === 'APPROVED' && stemAssessment) {
      payload.stemAssessment = stemAssessmentPayload(stemAssessment);
    }
    if (decision === 'CHANGE_REQUESTED' && changeTarget) {
      payload.changeTarget = stemChangePayload(changeTarget);
    }
    return apiClient.post<STEMScript>(`/scripts/${projectId}/${path}`, payload);
  },

  async submitVideoForReview(projectId: string): Promise<STEMScript> {
    const updated = await apiClient.post<STEMScript>(`/scripts/${projectId}/submit-video-review`, {});
    return updated;
  },

  /** Freeze only the draft whose pending edits have finished saving. */
  async submitSavedVideoForReview(projectId: string, saver: CompositionSaver,
      isCurrent: () => boolean): Promise<STEMScript | null> {
    await saver.flush();
    if (!isCurrent()) return null;
    return this.submitVideoForReview(projectId);
  },

  async approveVideo(projectId: string, note?: string, stemAssessment?: StemAssessment): Promise<STEMScript> {
    const payload: Record<string, any> = {};
    if (note) payload.note = note;
    if (stemAssessment) payload.stemAssessment = stemAssessmentPayload(stemAssessment);
    await apiClient.post(`/scripts/${projectId}/approve-video`, payload);
    return projectService.getProjectById(projectId);
  },

  async sendBackVideo(projectId: string, note?: string): Promise<STEMScript> {
    await apiClient.post(`/scripts/${projectId}/send-back`, { note: note || undefined });
    const project = await projectService.getProjectById(projectId);
    if (note) {
      (project as any).videoReviewNote = note;
    }
    return project;
  },

  async addComment(projectId: string, comment: Omit<FeedbackComment, 'id' | 'attachment'>, file?: File | null): Promise<FeedbackComment> {
    const saved = await sendComment(`/scripts/${projectId}/qa-comments`, {
      timestampSec: comment.sceneId ? null : comment.timestampSec,
      sceneId: comment.sceneId, content: comment.content,
    }, file);
    return toComment(saved);
  },

  async replyComment(commentId: string, content: string, file?: File | null): Promise<FeedbackComment> {
    return toComment(await sendComment(`/qa-comments/${commentId}/replies`, { content }, file));
  },

  getAttachment(commentId: string): Promise<Blob> {
    return apiClient.getFile(`/qa-comments/${commentId}/attachment`);
  },

  async resolveComment(_projectId: string, commentId: string): Promise<FeedbackComment> {
    return toComment(await apiClient.put(`/qa-comments/${commentId}/resolve`, {}));
  },

  async reopenComment(commentId: string): Promise<FeedbackComment> {
    return toComment(await apiClient.put(`/qa-comments/${commentId}/reopen`, {}));
  },

  async deleteComment(commentId: string): Promise<boolean> {
    await apiClient.delete(`/qa-comments/${commentId}`);
    return true;
  },

  async getQaReport(projectId: string): Promise<QaReport> {
    const report = await apiClient.get<QaReport>(`/scripts/${projectId}/qa-report`);
    return report && { ...report, findings: (report.findings ?? []).map((finding) => ({ ...finding, message: sayVideo(finding.message), suggestion: finding.suggestion && sayVideo(finding.suggestion) })) };
  },

  /** Everything waiting for the reviewer. `/scripts/review-queue` lists the scripts only, so the videos come from the project lists. */
  async getReviewQueue(): Promise<ReviewQueueItem[]> {
    const [scripts, workspaces] = await Promise.all([
      apiClient.get<ReviewQueueItem[]>('/scripts/review-queue'),
      workspaceService.getMyWorkspaces(),
    ]);
    // The active workspace is there for an Admin, who reviews without being a member.
    const workspaceIds = new Set(workspaces.filter((w) => w.myRole === 'reviewer').map((w) => w.id));
    const active = workspaceService.getCachedWorkspaceId();
    if (active) workspaceIds.add(active);
    const lists = await Promise.all([...workspaceIds].map((id) => apiClient.get<ReviewQueueItem[]>(`/workspaces/${id}/scripts`)));
    const queue = new Map((Array.isArray(scripts) ? scripts : []).map((item) => [item.id, item]));
    for (const item of lists.flat()) if (item?.videoStatus === 'IN_QA') queue.set(item.id, item);
    return [...queue.values()];
  },
};

