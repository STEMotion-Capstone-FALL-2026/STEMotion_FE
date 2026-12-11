import { apiClient } from './apiClient';

/**
 * WITHDRAW_MANUAL_REQUIRED / WITHDRAWN (BR-NEW-E): the clip was withdrawn; its video on the channel
 * is still public because setting it to private failed (see uploadError), or it is private now /
 * nothing reached the channel.
 */
export type YouTubeUploadStatus = 'PENDING' | 'UPLOADING' | 'UPLOADED' | 'FAILED' | 'WITHDRAW_MANUAL_REQUIRED' | 'WITHDRAWN';
export type YouTubePrivacy = 'private' | 'unlisted' | 'public';

/**
 * Live progress of a YouTube upload, counted in real bytes by the server: QUEUED (waiting for a
 * free upload thread), FETCHING_VIDEO (reading the MP4 from the render worker), STARTING (opening
 * the upload on YouTube), SENDING (to YouTube) and PROCESSING (sent, waiting for YouTube).
 * bytesTotal and percent are null while the size is unknown.
 */
export type YouTubeUploadPhase = 'QUEUED' | 'FETCHING_VIDEO' | 'STARTING' | 'SENDING' | 'PROCESSING';

export interface YouTubeUploadProgress {
  phase: YouTubeUploadPhase;
  bytesDone: number;
  bytesTotal: number | null;
  percent: number | null;
}

export interface PublicationResponse {
  id: string;
  projectId: string;
  lmsEmbedCode: string | null;
  youtubeUrl: string | null;
  publishedAt: string;
  uploadStatus?: YouTubeUploadStatus | null;
  uploadError?: string | null;
  externalId?: string | null;
  /** BR-NEW-E: set once the clip was withdrawn (who, when, why); null before. */
  withdrawnAt?: string | null;
  withdrawnByName?: string | null;
  withdrawReason?: string | null;
  /** Set only while the upload runs on the server; null otherwise (also after a server restart). */
  uploadProgress?: YouTubeUploadProgress | null;
}

/** Prefix of uploadError when the YouTube channel must be connected again to hide the video. */
export const RECONNECT_REQUIRED = 'RECONNECT_REQUIRED';

/** One publication after a withdrawal (BR-NEW-E). */
export interface WithdrawnPublication {
  platform: 'INTERNAL_LIBRARY' | 'YOUTUBE';
  uploadStatus: YouTubeUploadStatus | null;
  externalUrl: string | null;
  /** The YouTube video is still public (or may still appear from an upload in flight). */
  manualActionRequired: boolean;
  uploadError?: string | null;
  /** The channel lacks the permission to change a video's privacy: connect it again. */
  reconnectRequired?: boolean;
}

/**
 * What became of one rendered file on the render worker: BLOCKED / NOT_FOUND (not served), SHARED
 * (kept: another clip uses it), EXTERNAL (object storage), NOT_CONFIGURED / FAILED (retry).
 */
export interface VideoFileResult {
  file: string;
  outcome: 'BLOCKED' | 'NOT_FOUND' | 'SHARED' | 'EXTERNAL' | 'NOT_CONFIGURED' | 'FAILED';
}

/** BR-NEW-E: the effects of a withdrawal outside the database (YouTube, render worker files). */
export interface WithdrawalEffects {
  projectId: string;
  /** No file is left to retry. */
  videoFilesSettled: boolean;
  videoFiles: VideoFileResult[];
  publications: WithdrawnPublication[];
}

export interface WithdrawResponse {
  projectId: string;
  videoStatus: 'WITHDRAWN';
  withdrawnAt: string;
  reason: string;
  publications: WithdrawnPublication[];
  /** Null when the effects could not run; they can be applied again. */
  videoFilesSettled?: boolean | null;
  videoFiles?: VideoFileResult[] | null;
}

export interface YouTubeMetadata {
  title: string;
  description?: string;
  tags?: string[];
  privacyStatus: YouTubePrivacy;
  selfDeclaredMadeForKids: boolean;
}

export interface YouTubePublishOptions {
  /**
   * Retry of a FAILED YouTube upload. The API only publishes a QA-approved clip, and the library
   * publication already exists, so the retry sends YOUTUBE alone; a first publish sends all three targets.
   */
  retryFailedUpload: boolean;
  idempotencyKey: string;
  legacyUnverifiedAcknowledged?: boolean;
  artifactExpectation?: import('../types/stem').StemArtifactExpectation;
}

export const publicationService = {
  publishInternal(projectId: string, title: string, options?:{legacyUnverifiedAcknowledged:boolean;artifactExpectation?:import('../types/stem').StemArtifactExpectation;idempotencyKey:string}): Promise<PublicationResponse> {
    return apiClient.post(`/scripts/${projectId}/publish`, {
      targets: ['INTERNAL_LIBRARY', 'LMS'], title,
      ...(options?{legacyUnverifiedAcknowledged:options.legacyUnverifiedAcknowledged,artifactExpectation:options.artifactExpectation,idempotencyKey:options.idempotencyKey}:{}),
    });
  },

  publishYoutube(projectId: string, metadata: YouTubeMetadata, options: YouTubePublishOptions): Promise<PublicationResponse> {
    const tags = (metadata.tags ?? []).map(tag => tag.trim()).filter(Boolean);
    return apiClient.post(`/scripts/${projectId}/publish`, {
      targets: options.retryFailedUpload ? ['YOUTUBE'] : ['INTERNAL_LIBRARY', 'LMS', 'YOUTUBE'],
      title: metadata.title.trim(),
      ...(metadata.description?.trim() ? { description: metadata.description.trim() } : {}),
      ...(tags.length ? { tags } : {}),
      privacyStatus: metadata.privacyStatus,
      selfDeclaredMadeForKids: metadata.selfDeclaredMadeForKids,
      idempotencyKey: options.idempotencyKey,
      ...(options.legacyUnverifiedAcknowledged !== undefined ? { legacyUnverifiedAcknowledged: options.legacyUnverifiedAcknowledged } : {}),
      ...(options.artifactExpectation ? { artifactExpectation: options.artifactExpectation } : {}),
    });
  },

  listPublications(projectId: string): Promise<PublicationResponse[]> {
    return apiClient.get(`/scripts/${projectId}/publications`);
  },

  /** BR-NEW-E: withdraw a published clip; final; reason required (Reviewer of the project, Leader, Admin). */
  withdraw(projectId: string, reason: string): Promise<WithdrawResponse> {
    return apiClient.post(`/scripts/${projectId}/withdraw`, { reason: reason.trim() });
  },

  /** BR-NEW-E: apply a withdrawn clip's effects again (hide the YouTube video, block the worker files). */
  applyWithdrawalEffects(projectId: string): Promise<WithdrawalEffects> {
    return apiClient.post(`/scripts/${projectId}/withdraw/effects`, {});
  },
};
