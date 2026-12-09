import { apiClient } from './apiClient';
import { formatApiErrorMessage } from '../lib/errorMessages';
import type { CompositionSaver } from './compositionService';

export interface SyncDurationsResponse {
  target: 'SCRIPT' | 'COMPOSITION';
  revision?: number | null;
  totalDurationSeconds: number;
  scenes: {
    id: string;
    durationInFrames?: number;
    captionWords?: any[];
  }[];
  captionSync?: any;
}

export const narrationService = {
  async syncCompositionDurations(projectId: string, saver: CompositionSaver): Promise<SyncDurationsResponse> {
    const revision = await saver.flush();
    return narrationService.syncDurations(projectId, revision);
  },
  /**
   * Fetches synthesized TTS audio stream from BE proxy.
   * Uses Authorization header with JWT and returns a playable Blob Object URL.
   */
  async getTtsPreview(projectId: string, text?: string, sceneId?: string): Promise<string> {
    const baseUrl = apiClient.getBaseUrl();
    const token = apiClient.getAuthToken();
    const params = new URLSearchParams();
    if (text) params.append('text', text);
    if (sceneId) params.append('sceneId', sceneId);

    const response = await fetch(`${baseUrl}/scripts/${projectId}/tts-preview?${params.toString()}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      let parsed: any = null;
      try {
        parsed = errText ? JSON.parse(errText) : null;
      } catch {
        parsed = null;
      }
      const code = parsed?.error?.code || parsed?.code || `HTTP_${response.status}`;
      const rawMessage = parsed?.error?.message || parsed?.message || errText || response.statusText;
      throw new Error(formatApiErrorMessage(rawMessage, code, response.status));
    }

    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  /**
   * Times scenes accurately using real TTS and Whisper forced alignment.
   * If baseRevision is provided (Producer Studio), saves a new composition revision.
   */
  async syncDurations(projectId: string, baseRevision?: number): Promise<SyncDurationsResponse> {
    const payload = baseRevision !== undefined ? { baseRevision } : {};
    return apiClient.post<SyncDurationsResponse>(`/scripts/${projectId}/sync-durations`, payload);
  },
};
