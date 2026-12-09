import { useState, useEffect, useRef, type MutableRefObject } from 'react';
import { scriptService } from '../services';
import { ERROR_CODE_MESSAGES, formatErrorForUser } from '../lib/errorMessages';
import type { STEMScript } from '../types/stem';

export interface AiAnalysisResultState {
  type: 'resegment' | 'grade' | 'extract' | 'terms' | null;
  title: string;
  details: string[];
  requestId?: string;
  decision?: string;
}

const INITIAL_AI_RESULT: AiAnalysisResultState = {
  type: null,
  title: 'AI Script Intelligence',
  details: ['Chọn một tác vụ AI bên dưới để phân tích kịch bản này.'],
};

interface UseAiScriptAssistantArgs {
  script: STEMScript;
  activeProjectIdRef: MutableRefObject<string>;
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
}

export function useAiScriptAssistant({
  script,
  activeProjectIdRef,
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
    if (aiPending.current) return;
    aiPending.current = true;
    const projectId = script.id;
    setIsAiRunning(true);

    const rawScript = script.scenes
      .map((s) => s.narration || (s as any).latex || (s as any).question || '')
      .join(' ');

    showToast(`Đang gửi kịch bản cho AI phân tích (${action})...`, 'info');

    try {
      const res = await scriptService.runAiAction(action, rawScript, script.subject, script.gradeLevel);
      if (activeProjectIdRef.current !== projectId) return;
      const response = res.result;
      const footer = `— ${res.model} · ${(res.elapsedMs / 1000).toFixed(1)}s`;

      if (action === 'resegment') {
        const scenesList = response?.scenes || [];
        setAiAnalysisResult({
          requestId: res.requestId,
          type: 'resegment',
          title: `Phân Cảnh Tự Động (${scenesList.length} Scenes)`,
          details: [
            ...(scenesList.length
              ? scenesList.map(
                  (s: any, idx: number) =>
                    `Scene ${idx + 1} (${s.type || s.templateType || 'Scene'}, ${s.suggestedDurationSec || 15}s): ${
                      s.title ? s.title + ' - ' : ''
                    }${s.narration || s.narrationText || 'Phân cảnh tiêu chuẩn'}`
                )
              : ['AI không đề xuất phân cảnh nào.']),
            footer,
          ],
        });
        showToast('AI: Đã tối ưu hóa phân cảnh thành công!', 'success');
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
    if (!aiAnalysisResult.requestId || aiDecisionPending.current) return;
    aiDecisionPending.current = true;
    try {
      await scriptService.decideAiRequest(aiAnalysisResult.requestId, decision);
      setAiAnalysisResult((previous) =>
        previous.requestId === aiAnalysisResult.requestId ? { ...previous, decision } : previous
      );
      showToast('Đã lưu quyết định AI; nội dung kịch bản chưa thay đổi.', 'success');
    } catch (error: any) {
      showToast(error.message || 'Không lưu được quyết định AI', 'warn');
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
