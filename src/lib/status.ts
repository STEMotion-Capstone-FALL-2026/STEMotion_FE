import type { WorkspaceStatus } from '../types/stem';
import { pipelineStage, type PipelineStage } from './pipeline';

/** waiting on someone: warn; moving: brand; done: success; sent back or taken down: danger; not started or put away: neutral. */
export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warn' | 'danger';
export interface Status { label: string; tone: BadgeTone }

export const STAGE_STATUS: Record<PipelineStage, Status> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  SCRIPT_REVIEW: { label: 'Chờ duyệt kịch bản', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt kịch bản', tone: 'success' },
  IN_PRODUCTION: { label: 'Đang dựng video', tone: 'brand' },
  CLIP_REVIEW: { label: 'Chờ duyệt video', tone: 'warn' },
  PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
  WITHDRAWN: { label: 'Đã gỡ xuất bản', tone: 'danger' },
};
const CHANGES_WANTED: Status = { label: 'Cần sửa', tone: 'danger' };
const CLIP_APPROVED: Status = { label: 'Đã duyệt video', tone: 'success' };

/** What a project's status is called, and its colour, on every screen. */
export const projectStatus = (script: { scriptStatus?: string | null; videoStatus?: string | null }): Status => {
  if (script.scriptStatus === 'CHANGE_REQUESTED') return CHANGES_WANTED;
  if (script.scriptStatus === 'APPROVED' && script.videoStatus === 'APPROVED') return CLIP_APPROVED;
  return STAGE_STATUS[pipelineStage(script as Parameters<typeof pipelineStage>[0])];
};

export const WORKSPACE_STATUS: Record<WorkspaceStatus, Status> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  INACTIVE: { label: 'Tạm ngưng', tone: 'warn' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
};
export const ACCOUNT_STATUS: Record<'ACTIVE' | 'INACTIVE', Status> = {
  ACTIVE: { label: 'Đang hoạt động', tone: 'success' },
  INACTIVE: { label: 'Đã khóa', tone: 'danger' },
};

const RENDERING: Status = { label: 'Đang kết xuất', tone: 'brand' };
const WAITING: Status = { label: 'Đang chờ', tone: 'warn' };
const RENDER_STATUS: Record<string, Status> = {
  QUEUED: WAITING, PENDING: WAITING, PROCESSING: RENDERING, RENDERING,
  COMPLETED: { label: 'Hoàn tất', tone: 'success' },
  FAILED: { label: 'Thất bại', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};
/** One render job, in the Producer's history and on the Admin's table. */
export const renderStatus = (status?: string | null): Status => RENDER_STATUS[(status ?? '').toUpperCase()] ?? WAITING;
