import { useState, useEffect, useRef, type MutableRefObject } from 'react';
import { scriptService } from '../services';
import { ERROR_CODE_MESSAGES, formatErrorForUser } from '../lib/errorMessages';
import { buildSegmentation, segmentationInput, segmentationChanged } from '../lib/segmentation';
import { sceneSaveQueue } from '../services/sceneSaveQueue';
import type { SceneData, STEMScript } from '../types/stem';

export interface AiAnalysisResultState {
  type: 'resegment' | 'grade' | 'extract' | 'terms' | null;
  title: string;
  details: string[];
  requestId?: string;
  decision?: string;
  proposal?: { scenes: SceneData[]; original: SceneData[]; revision?: number };
  applied?: boolean;
}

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

const INITIAL_AI_RESULT: AiAnalysisResultState = {
  type: null,
  title: 'AI Script Intelligence',
  details: ['Chọn một tác vụ AI bên dưới để phân tích kịch bản này.'],
};

interface UseAiScriptAssistantArgs {
  script: STEMScript;
  onSaved: (draft: STEMScript) => void;
  activeProjectIdRef: MutableRefObject<string>;
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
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
    setAiAnalysisResult({
      type: null,
      title: 'AI Script Intelligence',
      details: ['Chọn một tác vụ AI để phân tích kịch bản này.'],
    });
  }, [script.id]);

  const handleTriggerAiAction = async (action: 'resegment' | 'grade' | 'extract' | 'terms') => {
    if (aiPending.current || aiDecisionPending.current) return;
    aiPending.current = true;
    const projectId = script.id;
    setIsAiRunning(true);

    const rawScript = script.scenes
      .map((s, idx) => extractSceneAnalysisText(s, idx))
      .filter(Boolean)
      .join('\n');

    showToast(`Đang gửi kịch bản cho AI phân tích (${action})...`, 'info');

    try {
      if (action === 'resegment') await sceneSaveQueue.flush(projectId);
      const revision = sceneSaveQueue.getDraftRevision(projectId) ?? script.draftRevision;
      const input = action === 'resegment' ? segmentationInput(script) : rawScript;
      const res = await scriptService.runAiAction(action, input, script.subject, script.gradeLevel);
      if (activeProjectIdRef.current !== projectId) return;
      const response = res.result;
      const footer = `— ${res.model} · ${(res.elapsedMs / 1000).toFixed(1)}s`;

      if (action === 'resegment') {
        const scenes = buildSegmentation(script, response?.scenes);
        setAiAnalysisResult({
          requestId: res.requestId,
          type: 'resegment',
          title: 'Đề xuất phân cảnh',
          details: [footer],
          proposal: { scenes, original: script.scenes, revision },
        });
        if (segmentationChanged(script.scenes, scenes)) showToast('Đã có đề xuất phân cảnh để xem trước.', 'success');
      } else if (action === 'grade') {
        const details: string[] = [];
        if (response?.readabilityScore !== undefined) {
          details.push(`Điểm dễ đọc (Readability Score): ${response.readabilityScore}/100`);
        }
        if (response?.estimatedGrade) {
          details.push(
            `Cấp độ tiếp cận đánh giá: ${response.estimatedGrade} (${
              response.matchesTargetGrade ? 'Khớp chuẩn mục tiêu' : 'Cần tinh chỉnh'
            })`
          );
        }
        if (response?.verdict) {
          details.push(`Nhận định sư phạm: ${response.verdict}`);
        }
        if (Array.isArray(response?.suggestions) && response.suggestions.length > 0) {
          response.suggestions.forEach((sug: string) => details.push(`Gợi ý: ${sug}`));
        }
        details.push(footer);
        setAiAnalysisResult({
          requestId: res.requestId,
          type: 'grade',
          title: `Chấm Độ Khó Sư Phạm (${response?.readabilityScore ?? '?'}/100)`,
          details,
        });
        showToast('AI: Đã phân tích độ đọc dễ hiểu cho học sinh!', 'success');
      } else if (action === 'extract') {
        const concepts = response?.concepts || [];
        setAiAnalysisResult({
          requestId: res.requestId,
          type: 'extract',
          title: `Trích Xuất Khái Niệm STEM (${concepts.length} Khái niệm)`,
          details: [
            ...(concepts.length
              ? concepts.map(
                  (c: any) =>
                    `#${String(c.name || '').replace(/\s+/g, '')} [${c.category || 'STEM'}] - Mức độ: ${
                      c.importance || 'Quan trọng'
                    }`
                )
              : ['Không trích xuất được khái niệm nào.']),
            footer,
          ],
        });
        showToast('AI: Đã trích xuất các từ khóa khái niệm STEM cốt lõi!', 'success');
      } else if (action === 'terms') {
        const issues = response?.issues || [];
        setAiAnalysisResult({
          requestId: res.requestId,
          type: 'terms',
          title: `Rà Soát Tính Nhất Quán Thuật Ngữ (${issues.length} cảnh báo)`,
          details: [
            ...(issues.length
              ? issues.map(
                  (iss: any) =>
                    `[${iss.severity || 'Lưu ý'}] ${iss.term}: ${iss.issue}${
                      iss.suggestion ? ` (Gợi ý: ${iss.suggestion})` : ''
                    }`
                )
              : ['Không phát hiện mâu thuẫn thuật ngữ khoa học.']),
            footer,
          ],
        });
        showToast('AI: Đã quét tính nhất quán thuật ngữ khoa học!', 'success');
      }
    } catch (err: any) {
      console.error('AI action failed:', err);
      const message =
        err?.code === 'AI_NOT_CONFIGURED'
          ? ERROR_CODE_MESSAGES.AI_NOT_CONFIGURED
          : err?.code === 'AI_BUSY'
            ? 'Mô hình AI đang quá tải, vui lòng thử lại sau ít phút.'
            : formatErrorForUser(err, 'Không gọi được dịch vụ AI.');
      showToast('Lỗi AI: ' + message, 'warn');
    } finally {
      aiPending.current = false;
      setIsAiRunning(false);
    }
  };

  const handleAiDecision = async (decision: 'ACCEPTED' | 'IGNORED') => {
    if (!aiAnalysisResult.requestId || aiDecisionPending.current || aiPending.current || aiAnalysisResult.decision) return;
    aiDecisionPending.current = true;
    const { proposal, applied, requestId } = aiAnalysisResult;
    let scenesSaved = Boolean(applied);
    try {
      if (proposal && decision === 'ACCEPTED' && !applied) {
        if (!segmentationChanged(proposal.original, proposal.scenes)) return;
        if (JSON.stringify(script.scenes) !== JSON.stringify(proposal.original) ||
            sceneSaveQueue.isDirty(script.id) ||
            sceneSaveQueue.getDraftRevision(script.id) !== proposal.revision) {
          throw Error('Bản nháp đã thay đổi. Hãy lấy đề xuất mới trước khi áp dụng.');
        }
        const saved = await sceneSaveQueue.saveNow(script.id, proposal.scenes, proposal.revision);
        scenesSaved = true;
        if (activeProjectIdRef.current === script.id) {
          onSaved(saved);
          setAiAnalysisResult(prev => prev.requestId === requestId ? {...prev, applied: true} : prev);
        }
      }
      await scriptService.decideAiRequest(aiAnalysisResult.requestId, decision);
      setAiAnalysisResult((previous) =>
        previous.requestId === aiAnalysisResult.requestId ? { ...previous, decision } : previous
      );
      showToast(scenesSaved ? 'Đã áp dụng phân cảnh vào bản nháp.' : 'Đã lưu quyết định AI.', 'success');
    } catch (error: any) {
      showToast(scenesSaved ? 'Đã lưu phân cảnh. Hãy thử lại việc ghi nhận quyết định AI.' : formatErrorForUser(error, error.message || 'Không lưu được quyết định AI'), 'warn');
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
