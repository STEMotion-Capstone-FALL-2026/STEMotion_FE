import { formatErrorForUser } from '../../../lib/errorMessages';
import type { AppToastType } from '../../../lib/toast';
import React, { useEffect, useState } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import { SceneData, STEMScript } from '../../../types/stem';
import { scriptService } from '../../../services/scriptService';
import {
  MetaphorOption,
  applyMetaphor,
  canTakeMetaphor,
  describeSceneForMetaphor,
  parseMetaphorOptions,
} from '../../../services/metaphor';
import { Disclosure } from '../../ui/Disclosure';
import { Spinner } from '../../ui/States';

const LAYOUT_NAMES: Record<string, string> = {
  focus: 'Tâm điểm',
  row: 'Quy trình',
  cluster: 'Nhóm',
  swarm: 'Đàn hạt',
  exchange: 'Tương tác',
  zoom: 'Phóng to dần',
};

/**
 * Asks the AI for three visual metaphors for the selected scene. The writer
 * compares them, sees where each comparison stops being accurate, and applies
 * one (visuals only, or visuals and narration). The last apply can be undone.
 */
export const MetaphorPanel: React.FC<{
  script: STEMScript;
  scene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  showToast: (message: string, type?: AppToastType) => void;
}> = ({ script, scene, updateSceneProperty, showToast }) => {
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<MetaphorOption[]>([]);
  const [previous, setPrevious] = useState<SceneData | null>(null);

  // Suggestions belong to one scene; switching scenes clears them.
  useEffect(() => {
    setOptions([]);
    setPrevious(null);
  }, [scene.id]);

  if (!canTakeMetaphor(scene)) return null;

  const suggest = async () => {
    if (loading) return;
    if (!scene.narration?.trim() && !scene.title?.trim()) {
      showToast('Cảnh cần có tiêu đề hoặc lời thoại để AI gợi ý ẩn dụ.', 'warn');
      return;
    }
    setLoading(true);
    try {
      const res = await scriptService.runAiAction(
        'metaphor',
        describeSceneForMetaphor(scene, script),
        script.subject,
        script.gradeLevel
      );
      const parsed = parseMetaphorOptions(res.result);
      setOptions(parsed);
      if (parsed.length === 0) showToast('AI chưa tìm được ẩn dụ phù hợp. Hãy thử lại.', 'warn');
    } catch (err: any) {
      showToast(formatErrorForUser(err, 'Không gọi được AI. Hãy thử lại.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const apply = (option: MetaphorOption, withNarration: boolean) => {
    setPrevious(scene);
    updateSceneProperty((s) => applyMetaphor(s, option, withNarration));
    showToast(`Đã dựng cảnh theo ẩn dụ "${option.name}". Producer chỉnh tiếp được hình ảnh.`, 'success');
  };

  const undo = () => {
    if (!previous) return;
    const snapshot = previous;
    updateSceneProperty(() => snapshot);
    setPrevious(null);
    showToast('Đã trả cảnh về như trước khi dùng ẩn dụ.', 'success');
  };

  return (
    <section aria-label="Ẩn dụ hình ảnh" className="panel space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Lightbulb aria-hidden="true" className="h-4 w-4 text-brand-600" /> Ẩn dụ hình ảnh cho cảnh này</h3>
          <p className="text-[13px] text-slate-600">AI đề xuất 3 cách ví von; bạn chọn cách giúp học sinh hiểu đúng nhất.</p>
        </div>
        <div className="flex gap-2">
          {previous && <button type="button" onClick={undo} className="btn btn-ghost btn-sm"><Undo2 aria-hidden="true" className="h-4 w-4" /> Hoàn tác</button>}
          <button type="button" onClick={suggest} disabled={loading} className="btn btn-secondary btn-sm">{loading && <Spinner />} {options.length ? 'Gợi ý lại' : 'Gợi ý ẩn dụ'}</button>
        </div>
      </div>
      {options.map((o, i) => (
        <article key={`${o.name}-${i}`} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-semibold text-slate-900">{String.fromCharCode(65 + i)}. {o.name}</h4>
            <span className="badge badge-neutral">{LAYOUT_NAMES[o.layout] ?? o.layout}</span>
          </div>
          <p>{o.idea}</p>
          {o.whyItHelps && <p><b>Vì sao dễ hiểu:</b> {o.whyItHelps}</p>}
          <p><b>Giới hạn của phép so sánh:</b> {o.limitation}</p>
          <div className="flex flex-wrap gap-1.5">{o.icons.map((ic, j) => <span key={j} className="badge badge-neutral">{ic.label || ic.name}</span>)}</div>
          <Disclosure summary="Lời thoại theo ẩn dụ này"><p className="mt-1 text-slate-700">{o.narration}</p></Disclosure>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => apply(o, false)} className="btn btn-secondary btn-sm">Chỉ dùng hình ảnh</button>
            <button type="button" onClick={() => apply(o, true)} className="btn btn-secondary btn-sm">Dùng cả lời thoại</button>
          </div>
        </article>
      ))}
    </section>
  );
};
