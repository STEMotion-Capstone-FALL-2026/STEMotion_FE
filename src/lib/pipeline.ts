import type { STEMScript, AppView } from '../types/stem';

/**
 * The content lifecycle of the proposal: Draft → Script Review → Approved →
 * In Production → Clip Review → Published, and Published → Withdrawn (BR-NEW-E, final). Mirrors
 * ClipProject.getPipelineStatus in STEMotion_BE so the board and the status history agree.
 * WITHDRAWN is a state, not a step of the stepper, so PIPELINE_STAGES keeps the six steps.
 */
export type PipelineStage = 'DRAFT' | 'SCRIPT_REVIEW' | 'APPROVED' | 'IN_PRODUCTION' | 'CLIP_REVIEW' | 'PUBLISHED' | 'WITHDRAWN';

export const PIPELINE_STAGES: { id: PipelineStage; label: string; owner: string }[] = [
  { id: 'DRAFT', label: 'Bản nháp', owner: 'Writer' },
  { id: 'SCRIPT_REVIEW', label: 'Duyệt kịch bản', owner: 'Reviewer' },
  { id: 'APPROVED', label: 'Đã duyệt', owner: 'Producer' },
  { id: 'IN_PRODUCTION', label: 'Đang sản xuất', owner: 'Producer' },
  { id: 'CLIP_REVIEW', label: 'Duyệt clip', owner: 'Reviewer' },
  { id: 'PUBLISHED', label: 'Đã xuất bản', owner: '—' },
];

type StatusPair = Pick<STEMScript, 'scriptStatus' | 'videoStatus'>;

export const pipelineStage = ({ scriptStatus, videoStatus }: StatusPair): PipelineStage => {
  if (scriptStatus === 'IN_REVIEW') return 'SCRIPT_REVIEW';
  // CHANGE_REQUESTED stays on the writer board (DRAFT), matching ClipProject.getPipelineStatus.
  if (scriptStatus !== 'APPROVED') return 'DRAFT';
  switch (videoStatus) {
    case 'RENDERING':
      return 'IN_PRODUCTION';
    case 'IN_QA':
    case 'APPROVED':
      return 'CLIP_REVIEW';
    case 'PUBLISHED':
      return 'PUBLISHED';
    case 'WITHDRAWN':
      return 'WITHDRAWN';
    default:
      return 'APPROVED';
  }
};

/** What the status is called on every screen. */
export const pipelineLabel = (script: StatusPair): string => {
  if (script.scriptStatus === 'CHANGE_REQUESTED') return 'Cần chỉnh sửa';
  const stage = pipelineStage(script);
  return PIPELINE_STAGES.find((s) => s.id === stage)?.label ?? 'Đã gỡ khỏi thư viện';
};

export const isChangeRequested = (script: StatusPair) => script.scriptStatus === 'CHANGE_REQUESTED';

/**
 * Dashboard list: each workspace role sees the work that is theirs to do (admin/writer see all).
 * Drafts stay visible to reviewers and producers: a project made from a proposal needs them to ask
 * to join it before its script can be submitted (ProjectTeamRules.REQUIRED_BEFORE_SUBMIT), and the
 * dashboard card is where they ask. Opening the draft itself is still refused (canRoleOpenProject).
 */
export function canRoleSeeProject(role: AppView, script: StatusPair): boolean {
  if (role === 'admin' || role === 'writer' || role === 'library') return true;
  const stage = pipelineStage(script);
  if (role === 'producer') {
    return stage === 'DRAFT' || stage === 'APPROVED' || stage === 'IN_PRODUCTION' || stage === 'CLIP_REVIEW'
      || stage === 'PUBLISHED' || stage === 'WITHDRAWN';
  }
  if (role === 'reviewer') {
    return (
      stage === 'DRAFT' ||
      stage === 'SCRIPT_REVIEW' ||
      stage === 'APPROVED' ||
      stage === 'IN_PRODUCTION' ||
      stage === 'CLIP_REVIEW' ||
      stage === 'PUBLISHED' ||
      stage === 'WITHDRAWN'
    );
  }
  return true;
}

/** Opening a project in studio: producer cannot start from a draft; reviewer cannot open an unsubmitted draft. */
export function canRoleOpenProject(role: AppView, script: StatusPair): { allowed: boolean; message?: string } {
  const stage = pipelineStage(script);
  if (role === 'admin') return { allowed: true };
  if (role === 'producer' && (stage === 'DRAFT' || stage === 'SCRIPT_REVIEW')) {
    return {
      allowed: false,
      message: 'Kịch bản chưa được duyệt. Producer dựng video sau khi Reviewer duyệt kịch bản.',
    };
  }
  if (role === 'reviewer' && stage === 'DRAFT' && !isChangeRequested(script)) {
    return {
      allowed: false,
      message: 'Kịch bản này còn đang là Bản nháp của tác giả, chưa gửi duyệt.',
    };
  }
  return { allowed: true };
}

/** A withdrawn clip went through every step, so the stepper shows it past PUBLISHED. */
export const stageIndex = (stage: PipelineStage) =>
  stage === 'WITHDRAWN' ? PIPELINE_STAGES.length : PIPELINE_STAGES.findIndex((s) => s.id === stage);
