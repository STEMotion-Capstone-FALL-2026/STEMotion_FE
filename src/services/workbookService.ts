import { apiClient } from './apiClient';
import type { SceneChange } from './projectService';
import type { StemValidationFinding } from '../types/stem';

/** What an Excel file changes in the script and the STEM brief, or did change once applied. */
export interface WorkbookImport {
  applied: boolean;
  /** Mistakes with their sheet and row. While there is one, nothing can be applied. */
  errors: string[];
  warnings: string[];
  sceneCount: number;
  totalDurationSeconds: number | null;
  sceneChanges: SceneChange[];
  briefChanges: { label: string; before: string | null; after: string | null }[];
  /** What the STEM brief would still need before the script can be sent for review. */
  stemMissing: StemValidationFinding[];
  scriptRevision: number;
  briefRevision: number | null;
}

export const WORKBOOK_EXTENSIONS = ['.xlsx'];
export const MAX_WORKBOOK_BYTES = 2 * 1024 * 1024;

const form = (file: File) => {
  const data = new FormData();
  data.append('file', file);
  return data;
};

export const workbookService = {
  template: (projectId: string) => apiClient.getFile(`/scripts/${projectId}/workbook`),

  preview: (projectId: string, file: File) =>
    apiClient.postForm<WorkbookImport>(`/scripts/${projectId}/workbook/preview`, form(file)),

  /** The revisions come from the preview: anything saved since then is a conflict, never overwritten. */
  apply(projectId: string, file: File, preview: WorkbookImport) {
    const query = new URLSearchParams({ scriptRevision: String(preview.scriptRevision) });
    if (preview.briefRevision !== null) query.set('briefRevision', String(preview.briefRevision));
    return apiClient.postForm<WorkbookImport>(`/scripts/${projectId}/workbook?${query}`, form(file));
  },
};
