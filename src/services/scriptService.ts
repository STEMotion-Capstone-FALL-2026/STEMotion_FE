import { createScene } from '../lib/createScene';
import { buildSceneFromTemplate, type ResolvedTemplateItem } from '../lib/templateCatalog';
import type { GroundedAiResult, GroundedAiTarget } from '../types/stem';
/**
 * STEMotion Front-End - Script & Scene Service
 * Handles AI generation and scene mutations
 */

import { apiClient, ApiError } from './apiClient';
import { stemSavePayload, checkStemPayload, workspaceModeFromWire } from './stemClient';
import { STEMScript, STEMSubject, SceneData, SceneType, StemBrief, StemCreateRequest, StemSaveRequest, StemValidateRequest, StemViewResponse, WorkspaceStemSettings, WorkspaceStemSettingsWire, WorkspaceStemSettingsRequest, StemTarget, CatalogVersionEntry } from '../types/stem';
import { sceneSaveQueue } from './sceneSaveQueue';
import { readGeneratedScript } from './generatedScript';

export type AiAction = 'resegment' | 'grade' | 'extract' | 'terms' | 'metaphor';

/** Raw payload the AI endpoint returns, plus the metadata the UI shows. */
export interface AiActionResult {
  action: AiAction;
  result: any;
  model: string;
  elapsedMs: number;
  requestId?: string;
}

/** One way to lead a video through a lesson, as suggested by the AI. */
export interface LessonApproach {
  name: string;
  hook: string;
  flow: string[];
  whyItFits: string;
}

/** The text sent as the chosen approach when drafting. */
export const describeApproach = (a: LessonApproach): string =>
  [a.name, a.hook && `Mở đầu: ${a.hook}`, a.flow.length ? `Mạch: ${a.flow.join(' → ')}` : '']
    .filter(Boolean)
    .join('. ')
    .slice(0, 800);

export const scriptService = {
  /** Kept for callers that only want the segmentation analysis. */
  async segmentScript(
    rawScript: string,
    subject?: STEMSubject,
    gradeLevel?: string
  ): Promise<AiActionResult> {
    return this.runAiAction('resegment', rawScript, subject, gradeLevel);
  },

  /**
   * Runs one of the four on-demand analyses on the backend.
   *
   * Results are advisory: the caller shows them to the writer, who decides
   * whether to act on them. Nothing is written to the script here.
   */
  async runAiAction(
    action: AiAction,
    scriptText: string,
    subject?: STEMSubject,
    gradeLevel?: string
  ): Promise<AiActionResult> {

const res = await apiClient.post<any>('/ai/script/action', {
      action,
      scriptText,
      subject: subject || 'Math',
      gradeLevel: gradeLevel || 'Đại chúng',
    });
    return {
      action,
      result: res?.result ?? res,
      model: res?.model ?? 'unknown',
      elapsedMs: res?.elapsedMs ?? 0,
      requestId: res?.requestId,
    };
  },

  async getGroundedSuggestion(projectId: string, operation: GroundedAiResult['operation'], target: GroundedAiTarget): Promise<GroundedAiResult> {
    return apiClient.post<GroundedAiResult>(`/ai/scripts/${encodeURIComponent(projectId)}/grounded`, {schemaVersion:'stem-ai.v1',operation,...target});
  },

  async decideAiRequest(requestId: string, decision: 'ACCEPTED' | 'IGNORED', grounding?: {projectId: string;target: GroundedAiTarget;contextDigest: string}): Promise<void> {
    await apiClient.put(`/ai/requests/${encodeURIComponent(requestId)}/decision`, {decision, ...(grounding ? {grounding} : {})});
  },

  /**
   * Asks for three different ways to lead a video through the lesson. The
   * writer picks one, edits it or writes their own before drafting.
   */
  async suggestApproaches(topic: string, subject: STEMSubject, gradeLevel: string): Promise<LessonApproach[]> {
    const res = await apiClient.post<any>('/ai/script/approaches', { topic, subject, gradeLevel });
    const options = (res?.result ?? res)?.options;
    return (Array.isArray(options) ? options : [])
      .filter((o: any) => typeof o?.name === 'string' && o.name.trim())
      .map((o: any) => ({
        name: o.name.trim(),
        hook: typeof o.hook === 'string' ? o.hook : '',
        flow: Array.isArray(o.flow) ? o.flow.filter((s: unknown) => typeof s === 'string') : [],
        whyItFits: typeof o.whyItFits === 'string' ? o.whyItFits : '',
      }));
  },

  async generateScriptWithAI(
    topic: string,
    subject: STEMSubject,
    gradeLevel: string,
    targetDurationSec: number = 0,
    approach?: string
  ): Promise<STEMScript & {aiRequestId?: string; approachName?: string; flow?: string[]}> {
    const res = await apiClient.post<any>('/ai/script/generate', {
      topic,
      subject,
      gradeLevel,
      targetDurationSec,
      ...(approach?.trim() ? { approach: approach.trim() } : {}),
    });
    return readGeneratedScript(res, topic, subject, gradeLevel);
  },

  async updateScene(
    currentScript: STEMScript,
    sceneId: string,
    updater: (scene: SceneData) => SceneData
  ): Promise<STEMScript> {
    const updatedScenes = currentScript.scenes.map((sc) => {
      if (sc.id === sceneId) {
        return updater(sc);
      }
      return sc;
    });

    const updatedScript: STEMScript = {
      ...currentScript,
      scenes: updatedScenes,
    };

    // Debounced and serialised: one save per pause in editing, never two at once.
    sceneSaveQueue.schedule(currentScript.id, updatedScenes);
    return updatedScript;
  },

  async addScene(
    currentScript: STEMScript,
    typeOrTemplate: SceneType | ResolvedTemplateItem = 'MATH_FORMULA'
  ): Promise<{ updatedScript: STEMScript; newScene: SceneData }> {
    const newScene =
      typeof typeOrTemplate === 'string'
        ? createScene(currentScript, typeOrTemplate)
        : buildSceneFromTemplate(currentScript, typeOrTemplate);
    const updatedScenes = [...currentScript.scenes, newScene];
    const totalDurationSeconds = Math.round(
      updatedScenes.reduce((sum, s) => sum + (s.durationInFrames || 150), 0) / 30
    );

    const updatedScript: STEMScript = {
      ...currentScript,
      scenes: updatedScenes,
      totalDurationSeconds,
    };

    const saved = await sceneSaveQueue.saveNow(currentScript.id, updatedScript.scenes);
    const persistedScene = saved.scenes.find(scene => scene.id === sceneSaveQueue.resolveId(currentScript.id, newScene.id));
    if (!persistedScene) throw new Error('Máy chủ không trả lại phân cảnh mới.');
    return { updatedScript: saved, newScene: persistedScene };
  },

  async deleteScene(
    currentScript: STEMScript,
    sceneId: string
  ): Promise<STEMScript> {
    if (currentScript.scenes.length <= 1) {
      return currentScript;
    }

    const filtered = currentScript.scenes.filter((s) => s.id !== sceneId);
    const totalDurationSeconds = Math.round(
      filtered.reduce((sum, s) => sum + (s.durationInFrames || 150), 0) / 30
    );

    const updatedScript: STEMScript = {
      ...currentScript,
      scenes: filtered,
      totalDurationSeconds,
    };

    return sceneSaveQueue.saveNow(currentScript.id, filtered);
  },

  // ==========================================
  // STEM Track API Methods (Contract Delta P3)
  // ==========================================

  async getStemBrief(projectId: string, versionId: string): Promise<StemViewResponse> {
    return apiClient.get<StemViewResponse>(`/scripts/${projectId}/versions/${versionId}/stem`);
  },

  async createStemBrief(projectId: string, versionId: string, req: StemCreateRequest): Promise<StemViewResponse> {
    return apiClient.post<StemViewResponse>(`/scripts/${projectId}/versions/${versionId}/stem`, {schemaVersion:req.schemaVersion,expectedScriptRevision:req.expectedScriptRevision,idempotencyKey:req.idempotencyKey});
  },

  async saveStemBrief(projectId: string, versionId: string, req: StemSaveRequest): Promise<StemViewResponse> {
    const payload=stemSavePayload(req);checkStemPayload(payload);
    return apiClient.put<StemViewResponse>(`/scripts/${projectId}/versions/${versionId}/stem`, payload);
  },

  async validateStem(projectId: string, versionId: string, req: StemValidateRequest): Promise<StemViewResponse> {
    return apiClient.post<StemViewResponse>(`/scripts/${projectId}/versions/${versionId}/stem/validate`, {expectedBriefRevision:req.expectedBriefRevision,expectedScriptRevision:req.expectedScriptRevision,phase:req.phase,expectedCompositionRevision:req.expectedCompositionRevision??null});
  },

  async getWorkspaceStemSettings(workspaceId: string): Promise<WorkspaceStemSettings> {
    return workspaceModeFromWire(await apiClient.get<WorkspaceStemSettingsWire>(`/workspaces/${workspaceId}/stem-settings`));
  },

  async saveWorkspaceStemSettings(workspaceId: string, request: WorkspaceStemSettingsRequest): Promise<WorkspaceStemSettings> {
    // Approved G06 alias: SAME workspace counter, never a brief/script revision.
    const {modeRevision,baseRevision,mode,policyVersionIds,defaultPolicyVersionId,idempotencyKey,legacyModeSelection}=request;
    const payload={baseRevision:baseRevision??modeRevision,mode,policyVersionIds:[...policyVersionIds],defaultPolicyVersionId:defaultPolicyVersionId??null,idempotencyKey,legacyModeSelection:legacyModeSelection??null};
    return workspaceModeFromWire(await apiClient.put<WorkspaceStemSettingsWire>(`/workspaces/${workspaceId}/stem-settings`,payload));
  },

  async getStemTarget(projectId: string): Promise<StemTarget> {
    const meta=await apiClient.get<STEMScript>(`/scripts/${projectId}`);
    const history=await apiClient.get<Array<{id:string;versionNo:number;isCurrent:boolean}>>(`/scripts/${projectId}/versions`);
    const selected=Array.isArray(history)?history.filter(v=>v.isCurrent===true):[];
    if(selected.length!==1||!selected[0].id||!meta.workspaceId||!Number.isInteger(meta.draftRevision))throw new ApiError('Không xác định được đúng phiên bản script hiện tại.','FE_STEM_TARGET',409);
    return {versionId:selected[0].id,scriptRevision:meta.draftRevision!,versionNo:selected[0].versionNo,workspaceId:meta.workspaceId};
  },

  async getCatalog(kind?: string, page = 0, size = 20): Promise<CatalogVersionEntry[]> {
    const params = new URLSearchParams();
    if (kind) params.append('kind', kind);
    params.append('page', String(page));
    params.append('size', String(size));
    return apiClient.get<CatalogVersionEntry[]>(`/stem/catalog?${params.toString()}`);
  },
};
