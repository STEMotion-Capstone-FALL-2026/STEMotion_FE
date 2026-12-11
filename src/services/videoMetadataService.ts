import { apiClient } from './apiClient';

/**
 * What a clip is: the lesson, the render behind the video the project shows now, and where it was
 * published. Render fields are null before the first completed render; fileSizeBytes is null when
 * the render worker could not be asked.
 */
export interface VideoMetadata {
  projectId: string;
  title: string | null;
  subject: string | null;
  gradeLevel: string | null;
  videoStatus: string | null;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  fileSizeBytes: number | null;
  renderedAt: string | null;
  renderSeconds: number | null;
  /** 1 for the project's first render job, counting failed ones. */
  renderAttempt: number | null;
  renderedByName: string | null;
  scriptVersionNo: number | null;
  compositionRevision: number | null;
  youtubeStatus: string | null;
  youtubeUrl: string | null;
  youtubePublishedAt: string | null;
  libraryPublishedAt: string | null;
}

export const videoMetadataService = {
  get(projectId: string): Promise<VideoMetadata> {
    return apiClient.get(`/scripts/${projectId}/video-metadata`);
  },
};
