import React from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { replaceSentence, type AiAnalysisResultState, type AiOperation, type HardSentence } from '../../../hooks/useAiScriptAssistant';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import { sceneChanged, segmentationChanged } from '../../../lib/segmentation';
import type { SceneData } from '../../../types/stem';

const TOOLS: { action: AiOperation; label: string; help: string }[] = [
  { action: 'grade', label: 'Tìm câu khó hiểu', help: 'Chỉ ra câu quá dài hoặc quá sức học sinh, kèm cách viết lại.' },
  { action: 'terms', label: 'Soát thuật ngữ', help: 'Tìm thuật ngữ sai hoặc mỗi cảnh gọi một kiểu.' },
  { action: 'extract', label: 'Liệt kê khái niệm', help: 'Đối chiếu với yêu cầu cần đạt xem đã dạy đủ chưa.' },
  { action: 'resegment', label: 'Chia lại cảnh', help: 'Tách cảnh nhiều ý, gộp cảnh lặp ý, giữ tổng thời lượng.' },
];
const DRAFT_TOOL = {
  action: 'generate' as const,
  label: 'Viết nháp theo hồ sơ STEM',
  help: 'Viết lại toàn bộ cảnh theo mục tiêu và nhiệm vụ đã lưu trong hồ sơ.',
};

const seconds = (scenes: SceneData[]) => Math.round(scenes.reduce((n, s) => n + s.durationInFrames, 0) / 30);
const SMALL_BUTTON = 'px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[13px] cursor-pointer';
const MAIN_BUTTON = 'px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-[13px] cursor-pointer';

interface AiAssistantPanelProps {
  scenes: SceneData[];
  result: AiAnalysisResultState;
  /** False once the script is submitted: the tools only help while writing. */
  isDraft: boolean;
  canEdit: boolean;
  isRunning: boolean;
  /** The project has a STEM module, so a draft can be written from the saved profile. */
  hasStemBrief: boolean;
  onRun: (action: AiOperation) => void;
  onDecide: (decision: 'ACCEPTED' | 'IGNORED') => Promise<void>;
  onOpenScene: (sceneId: string) => void;
  onReplaceSentence: (item: HardSentence) => void;
}

/** The only AI area of the script: the writer runs a tool, reads the suggestion and decides. Nothing changes by itself. */
export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  scenes, result, isDraft, canEdit, isRunning, hasStemBrief, onRun, onDecide, onOpenScene, onReplaceSentence,
}) => {
  const tools = hasStemBrief ? [...TOOLS, DRAFT_TOOL] : TOOLS;
  const { proposal, applied, decision } = result;
  const hasChanges = proposal && segmentationChanged(proposal.original, proposal.scenes);

  return (
    <aside className="w-80 bg-white border-l border-slate-200 p-5 space-y-4 overflow-y-auto custom-scrollbar text-[13px] h-full min-h-0 shrink-0">
      <div className="pb-3 border-b border-slate-100">
        <h3 className="flex items-center gap-2 font-bold text-[15px] text-slate-900">
          <Sparkles className="w-[18px] h-[18px] text-brand-600" /> Trợ lý AI
        </h3>
        <p className="text-slate-600 mt-1">AI chỉ gợi ý. Kịch bản chỉ đổi khi bạn bấm áp dụng.</p>
      </div>

      {!isDraft ? (
        <p className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 leading-relaxed">
          Kịch bản đang khóa nên tạm ẩn trợ lý AI. Trợ lý mở lại khi Reviewer yêu cầu sửa.
        </p>
      ) : (
        <div className="space-y-2" aria-busy={isRunning}>
          {tools.map((tool) => (
            <button
              key={tool.action}
              type="button"
              disabled={isRunning || !canEdit}
              onClick={() => onRun(tool.action)}
              className={`w-full p-2.5 rounded-lg border text-left transition-colors ${
                result.type === tool.action ? 'border-brand-400 bg-brand-50' : 'border-slate-200 hover:border-brand-400 hover:bg-brand-50/50'
              }`}
            >
              <span className="block font-bold text-slate-800">{tool.label}</span>
              <span className="block text-xs text-slate-600 mt-0.5">{tool.help}</span>
            </button>
          ))}
          {isRunning && (
            <p role="status" className="flex items-center gap-2 text-slate-700">
              <Loader2 className="w-[18px] h-[18px] animate-spin" /> AI đang đọc kịch bản…
            </p>
          )}
        </div>
      )}

      {result.type && !isRunning && (
        <section aria-label="Kết quả của AI" className="p-3.5 rounded-xl bg-brand-50 border border-brand-200 space-y-2.5">
          <h4 className="font-bold text-brand-900">{result.title}</h4>

          {proposal && !hasChanges && (
            <p role="status">AI đề xuất giữ nguyên {proposal.original.length} cảnh ({seconds(proposal.original)}s). Không có thay đổi để áp dụng.</p>
          )}
          {proposal && hasChanges && (
            <details open key={result.requestId} className="space-y-2 bg-white p-3 rounded-lg border border-brand-200">
              <summary className="cursor-pointer font-semibold text-brand-950">
                Xem thay đổi · {proposal.original.length} cảnh ({seconds(proposal.original)}s) → {proposal.scenes.length} cảnh ({seconds(proposal.scenes)}s)
              </summary>
              {proposal.scenes.map((scene, i) => {
                if (!sceneChanged(proposal.original[i], scene)) return null;
                const previousIndex = proposal.original.findIndex((s) => s.id === scene.id);
                const old = proposal.original[previousIndex];
                return (
                  <div key={scene.id} className="border-t border-slate-200 pt-1.5 space-y-0.5">
                    <strong>{i + 1}. {scene.title} · {scene.durationInFrames / 30}s</strong>
                    {!old && <p className="text-emerald-700 font-medium">Cảnh mới · {getSceneTypeLabel(scene.type)}</p>}
                    {old && previousIndex !== i && <p>Vị trí: cảnh {previousIndex + 1} → cảnh {i + 1}</p>}
                    {old && old.title !== scene.title && <p>Tiêu đề cũ: {old.title}</p>}
                    {old && old.durationInFrames !== scene.durationInFrames && <p>Thời lượng: {old.durationInFrames / 30}s → {scene.durationInFrames / 30}s</p>}
                    {old && old.narration !== scene.narration && <p className="text-slate-500">Lời cũ: {old.narration}</p>}
                    {old?.narration !== scene.narration && <p className="text-slate-900">Lời đề xuất: {scene.narration}</p>}
                  </div>
                );
              })}
              {proposal.original.filter((old) => !proposal.scenes.some((s) => s.id === old.id)).map((old) => (
                <p key={old.id} className="text-amber-800 font-medium">
                  Sẽ bỏ cảnh “{old.title}” cùng nội dung mẫu {getSceneTypeLabel(old.type)}. Hãy xem lại minh chứng STEM đang trỏ tới cảnh này.
                </p>
              ))}
            </details>
          )}

          {result.hardSentences?.map((item, i) => {
            const scene = item.sceneId ? scenes.find((s) => s.id === item.sceneId) : undefined;
            const replaceable = Boolean(scene && replaceSentence(scene.narration, item) !== scene.narration);
            return (
              <div key={i} className="bg-white p-3 rounded-lg border border-brand-200 space-y-1.5">
                <p className="text-slate-900">“{item.sentence}”</p>
                <p className="text-amber-900"><b>Vì sao khó:</b> {item.reason}</p>
                <p className="text-slate-900"><b>Có thể viết:</b> {item.rewrite}</p>
                {scene && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button type="button" className={SMALL_BUTTON} onClick={() => onOpenScene(scene.id)}>Mở cảnh {item.sceneNo}</button>
                    {replaceable ? (
                      <button type="button" disabled={!canEdit} className={MAIN_BUTTON} onClick={() => onReplaceSentence(item)}>Thay câu này</button>
                    ) : (
                      <span className="py-1.5 font-semibold text-emerald-700">Câu này đã được sửa</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {result.details.length > 0 && (
            <ul className="text-slate-800 space-y-1 pl-4 list-disc">
              {result.details.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
          )}

          {isDraft && result.requestId && !decision && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {proposal && hasChanges && (
                <button type="button" disabled={!canEdit} className={MAIN_BUTTON} onClick={() => void onDecide('ACCEPTED')}>
                  {applied ? 'Ghi lại lựa chọn' : `Áp dụng ${proposal.scenes.length} cảnh vào bản nháp`}
                </button>
              )}
              {!proposal && (
                <button type="button" disabled={!canEdit} className={MAIN_BUTTON} onClick={() => void onDecide('ACCEPTED')}>Có ích</button>
              )}
              {!applied && (
                <button type="button" disabled={!canEdit} className={SMALL_BUTTON} onClick={() => void onDecide('IGNORED')}>Không dùng</button>
              )}
            </div>
          )}
          {applied ? (
            <p className="text-emerald-800 font-semibold">Đã đưa đề xuất vào bản nháp.</p>
          ) : decision && (
            <p className="text-slate-600">Đã ghi lại: {decision === 'ACCEPTED' ? 'có ích' : 'không dùng'}.</p>
          )}
        </section>
      )}
    </aside>
  );
};
