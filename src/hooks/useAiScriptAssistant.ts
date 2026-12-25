import type { AppToastType } from '../lib/toast';
import { useState, useEffect, useRef, type MutableRefObject } from 'react';
import { scriptService } from '../services';
import { ERROR_CODE_MESSAGES, formatErrorForUser } from '../lib/errorMessages';
import { buildSegmentation, segmentationInput, segmentationChanged } from '../lib/segmentation';
import { sceneSaveQueue } from '../services/sceneSaveQueue';
import { readGeneratedScript } from '../services/generatedScript';
import type { GroundedAiResult, GroundedAiTarget, SceneData, STEMScript } from '../types/stem';

export type AiOperation = GroundedAiResult['operation'];

/** A sentence the grade would find hard. `sceneId` is set when the sentence is in that scene's narration. */
export interface HardSentence {
  sentence: string;
  reason: string;
  rewrite: string;
  sceneId?: string;
  sceneNo?: number;
}

export interface AiAnalysisResultState {
  type: AiOperation | null;
  title: string;
  details: string[];
  hardSentences?: HardSentence[];
  requestId?: string;
  decision?: string;
  proposal?: { scenes: SceneData[]; original: SceneData[]; revision?: number };
  applied?: boolean;
  /** Set when the answer was based on the saved STEM brief; the decision is recorded against the same version. */
  grounding?: { projectId: string; target: GroundedAiTarget; contextDigest: string };
}

const sentencePattern = (sentence: string) =>
  new RegExp(sentence.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'i');

/** The narration with the hard sentence replaced; the same text when the sentence is no longer there. */
export function replaceSentence(narration: string, item: Pick<HardSentence, 'sentence' | 'rewrite'>): string {
  return narration.replace(sentencePattern(item.sentence), () => item.rewrite.trim());
}

function readHardSentences(raw: unknown, scenes: SceneData[]): HardSentence[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x) => [x?.sentence, x?.reason, x?.rewrite].every((v) => typeof v === 'string' && v.trim()))
    .map((x) => {
      const at = scenes.findIndex((sc) => sentencePattern(x.sentence).test(sc.narration || ''));
      return {
        sentence: x.sentence.trim(),
        reason: x.reason.trim(),
        rewrite: x.rewrite.trim(),
        ...(at >= 0 ? { sceneId: scenes[at].id, sceneNo: at + 1 } : {}),
      };
    });
}

const SEVERITY: Record<string, string> = { HIGH: 'Sai kiến thức', MEDIUM: 'Nên sửa', LOW: 'Lưu ý' };

function extractSceneAnalysisText(scene: SceneData, index: number): string {
  const parts: string[] = [];
  if (scene.title?.trim()) parts.push(`[Cảnh ${index + 1}: ${scene.title.trim()}]`);
  if (scene.narration?.trim()) parts.push(scene.narration.trim());

  const anyScene = scene as Record<string, any>;
  for (const key of [
    'subtitle',
    'headline',
    'caption',
    'latex',
    'formulaLatex',
    'theoremName',
    'equation',
    'reactants',
    'products',
    'condition',
    'observation',
    'question',
    'explanation',
    'processTitle',
    'conclusion',
    'codeSnippet',
  ]) {
    const val = anyScene[key];
    if (typeof val === 'string' && val.trim()) parts.push(val.trim());
  }

  if (Array.isArray(anyScene.options)) {
    const opts = anyScene.options.filter((o: unknown) => typeof o === 'string' && o.trim());
    if (opts.length) parts.push(opts.join('; '));
  }
  if (Array.isArray(anyScene.steps)) {
    anyScene.steps.forEach((st: any) => {
      for (const k of ['label', 'latexSnippet', 'explanation', 'note', 'variableState']) {
        if (typeof st?.[k] === 'string' && st[k].trim()) parts.push(st[k].trim());
      }
    });
  }
  if (Array.isArray(anyScene.stages)) {
    anyScene.stages.forEach((st: any) => {
      if (st?.title) parts.push(String(st.title));
      if (st?.description) parts.push(String(st.description));
    });
  }
  if (anyScene.topicA?.title || Array.isArray(anyScene.topicA?.points)) {
    parts.push([anyScene.topicA.title, ...(anyScene.topicA.points || [])].filter(Boolean).join(': '));
  }
  if (anyScene.topicB?.title || Array.isArray(anyScene.topicB?.points)) {
    parts.push([anyScene.topicB.title, ...(anyScene.topicB.points || [])].filter(Boolean).join(': '));
  }
  if (scene.type === 'COMPOSED' && Array.isArray(scene.blocks)) {
    scene.blocks.forEach((b) => {
      if (b.hidden) return;
      if (b.text?.trim()) parts.push(b.text.trim());
      if (b.latex?.trim()) parts.push(b.latex.trim());
      if (b.question?.trim()) parts.push(b.question.trim());
      if (Array.isArray(b.items) && b.items.length) parts.push(b.items.filter(Boolean).join('; '));
      if (Array.isArray(b.options) && b.options.length) parts.push(b.options.filter(Boolean).join('; '));
    });
  }
  return parts.join(' ');
}

const INITIAL_AI_RESULT: AiAnalysisResultState = { type: null, title: '', details: [] };

interface UseAiScriptAssistantArgs {
  script: STEMScript;
  onSaved: (draft: STEMScript) => void;
  activeProjectIdRef: MutableRefObject<string>;
  showToast: (message: string, type?: AppToastType) => void;
}

export function useAiScriptAssistant({
  script,
  activeProjectIdRef,
  onSaved,
  showToast,
}: UseAiScriptAssistantArgs) {
  const [aiAnalysisResult, setAiAnalysisResult] = useState<AiAnalysisResultState>(INITIAL_AI_RESULT);
  const [isAiRunning, setIsAiRunning] = useState(false);
  const aiPending = useRef(false);
  const aiDecisionPending = useRef(false);

  useEffect(() => {
    setAiAnalysisResult(INITIAL_AI_RESULT);
  }, [script.id]);

  /**
   * The answer based on the STEM brief when the project has one saved, so the AI knows the requirement,
   * the tasks and the safety notes. Null when there is no brief (or no STEM module) to base it on.
   */
  const askWithBrief = async (projectId: string, operation: AiOperation) => {
    let target, brief;
    try {
      target = await scriptService.getStemTarget(projectId);
      brief = await scriptService.getStemBrief(projectId, target.versionId);
    } catch (error: any) {
      if (error?.status === 404) return null;
      throw error;
    }
    if (!brief.briefId) return null;
    const answer = await scriptService.getGroundedSuggestion(projectId, operation, {
      scriptVersionId: target.versionId,
      expectedScriptRevision: target.scriptRevision,
      expectedBriefRevision: brief.revision,
      expectedModeRevision: brief.modeRevision,
    });
    const { target: answered, contextDigest } = answer.grounding;
    return { result: answer.result as any, requestId: answer.requestId, grounding: { projectId, target: answered, contextDigest } };
  };

  const handleTriggerAiAction = async (action: AiOperation) => {
    if (aiPending.current || aiDecisionPending.current) return;
    aiPending.current = true;
    const projectId = script.id;
    setIsAiRunning(true);
    showToast('AI đang đọc kịch bản…', 'info');

    try {
      await sceneSaveQueue.flush(projectId);
      const revision = sceneSaveQueue.getDraftRevision(projectId) ?? script.draftRevision;
      // Splitting needs the scene numbers and the target length, which only the plain request carries.
      const grounded = action === 'resegment' ? null : await askWithBrief(projectId, action);
      if (!grounded && action === 'generate') {
        showToast('Hãy lưu hồ sơ STEM trước, AI viết nháp theo mục tiêu và nhiệm vụ trong hồ sơ.', 'warn');
        return;
      }
      const answer: { result: any; requestId?: string; grounding?: AiAnalysisResultState['grounding'] } =
        grounded ??
        (await scriptService.runAiAction(
          action as Exclude<AiOperation, 'generate'>,
          action === 'resegment'
            ? segmentationInput(script)
            : script.scenes.map((s, idx) => extractSceneAnalysisText(s, idx)).filter(Boolean).join('\n'),
          script.subject,
          script.gradeLevel
        ));
      if (activeProjectIdRef.current !== projectId) return;
      const response = answer.result;
      const base = { type: action, requestId: answer.requestId, grounding: answer.grounding };

      if (action === 'resegment' || action === 'generate') {
        const scenes =
          action === 'resegment'
            ? buildSegmentation(script, response?.scenes)
            : readGeneratedScript({ result: response }, script.title, script.subject, script.gradeLevel).scenes;
        setAiAnalysisResult({
          ...base,
          title: action === 'resegment' ? 'Đề xuất chia lại cảnh' : 'Bản nháp AI viết theo hồ sơ STEM',
          details: [],
          proposal: { scenes, original: script.scenes, revision },
        });
        if (segmentationChanged(script.scenes, scenes)) showToast('AI đã đề xuất xong. Hãy xem trước rồi quyết định.', 'success');
      } else if (action === 'grade') {
        const hardSentences = readHardSentences(response?.hardSentences, script.scenes);
        const details: string[] = [];
        if (response?.verdict) details.push(String(response.verdict));
        if (response?.estimatedGrade) details.push(`Lời thoại đang ở mức: ${response.estimatedGrade}`);
        if (Array.isArray(response?.suggestions)) details.push(...response.suggestions.map(String));
        setAiAnalysisResult({
          ...base,
          title: hardSentences.length ? `${hardSentences.length} câu khó hiểu với học sinh` : 'Không có câu nào cần viết lại',
          details,
          hardSentences,
        });
      } else if (action === 'extract') {
        const concepts = response?.concepts || [];
        setAiAnalysisResult({
          ...base,
          title: `Kịch bản đang dạy ${concepts.length} khái niệm`,
          details: concepts.length
            ? concepts.map((c: any) => [c.name, c.category].filter(Boolean).join(': '))
            : ['Không tìm thấy khái niệm nào.'],
        });
      } else if (action === 'terms') {
        const issues = response?.issues || [];
        setAiAnalysisResult({
          ...base,
          title: issues.length ? `${issues.length} thuật ngữ cần xem lại` : 'Không thấy thuật ngữ sai hoặc dùng không thống nhất',
          details: issues.map(
            (iss: any) =>
              `${SEVERITY[iss.severity] || 'Lưu ý'}: ${iss.term}. ${iss.issue}${iss.suggestion ? ` Nên dùng: ${iss.suggestion}` : ''}`
          ),
        });
      }
    } catch (err: any) {
      console.error('AI action failed:', err);
      const message =
        err?.code === 'AI_NOT_CONFIGURED'
          ? ERROR_CODE_MESSAGES.AI_NOT_CONFIGURED
          : err?.code === 'AI_BUSY'
            ? 'AI đang quá tải. Hãy thử lại sau ít phút.'
            : formatErrorForUser(err, 'Không gọi được AI. Hãy thử lại.');
      showToast(message, 'error');
    } finally {
      aiPending.current = false;
      setIsAiRunning(false);
    }
  };

  const handleAiDecision = async (decision: 'ACCEPTED' | 'IGNORED') => {
    if (!aiAnalysisResult.requestId || aiDecisionPending.current || aiPending.current || aiAnalysisResult.decision) return;
    aiDecisionPending.current = true;
    const { proposal, applied, requestId, grounding } = aiAnalysisResult;
    let scenesSaved = Boolean(applied);
    const patch = (change: Partial<AiAnalysisResultState>) =>
      setAiAnalysisResult((prev) => (prev.requestId === requestId ? { ...prev, ...change } : prev));
    try {
      const applies = proposal && decision === 'ACCEPTED' && !applied;
      if (applies) {
        if (!segmentationChanged(proposal.original, proposal.scenes)) return;
        if (JSON.stringify(script.scenes) !== JSON.stringify(proposal.original) ||
            sceneSaveQueue.isDirty(script.id) ||
            sceneSaveQueue.getDraftRevision(script.id) !== proposal.revision) {
          throw Error('Bản nháp đã thay đổi. Hãy lấy đề xuất mới trước khi áp dụng.');
        }
      }
      // A decision on an answer from the STEM brief is only accepted while the draft is the one it read,
      // so it goes before the save. Recording the same decision again is allowed, so a failed save can be retried.
      if (grounding) await scriptService.decideAiRequest(requestId, decision, grounding);
      if (applies) {
        const saved = await sceneSaveQueue.saveNow(script.id, proposal.scenes, proposal.revision);
        scenesSaved = true;
        if (activeProjectIdRef.current === script.id) {
          onSaved(saved);
          patch({ applied: true });
        }
      }
      if (!grounding) await scriptService.decideAiRequest(requestId, decision);
      patch({ decision });
      showToast(scenesSaved ? 'Đã đưa đề xuất vào bản nháp.' : 'Đã ghi lại lựa chọn của bạn.', 'success');
    } catch (error: any) {
      showToast(scenesSaved ? 'Đã lưu các cảnh, nhưng chưa ghi lại được lựa chọn. Hãy thử lại.' : formatErrorForUser(error, 'Không ghi lại được lựa chọn. Hãy thử lại.'), scenesSaved ? 'warn' : 'error');
    } finally {
      aiDecisionPending.current = false;
    }
  };

  return {
    aiAnalysisResult,
    isAiRunning,
    handleTriggerAiAction,
    handleAiDecision,
  };
}
