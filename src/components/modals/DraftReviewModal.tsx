import React, { useState } from 'react';
import { PenLine, Sparkles } from 'lucide-react';
import type { SceneData } from '../../types/stem';
import { useActionGuard } from '../../hooks/useActionGuard';
import { notifyError } from '../../lib/toast';
import { getTemplateLabel } from '../../constants/templatesCatalog';
import { Dialog } from '../ui/Dialog';
import { Spinner } from '../ui/States';

export interface PendingDraft {
  title: string;
  scenes: SceneData[];
  approachName?: string;
  flow?: string[];
}

/**
 * The AI draft is a suggestion, as the proposal asks ("accept or ignore each
 * result"): the writer reads every scene before anything is saved, then either
 * starts from it or ignores it and writes the script themselves. The decision
 * is recorded only here, never automatically.
 */
export const DraftReviewModal: React.FC<{
  draft: PendingDraft;
  onAccept: () => Promise<void>;
  onIgnore: () => Promise<void>;
}> = ({ draft, onAccept, onIgnore }) => {
  const [busy, setBusy] = useState<'accept' | 'ignore' | null>(null);
  const actions = useActionGuard();
  const seconds = Math.round(draft.scenes.reduce((sum, s) => sum + (s.durationInFrames || 0), 0) / 30);

  const run = actions.wrap(async (which: 'accept' | 'ignore') => {
    setBusy(which);
    try {
      await (which === 'accept' ? onAccept() : onIgnore());
    } catch (err: any) {
      notifyError(err, 'Không tạo được dự án. Bản nháp vẫn còn, hãy thử lại.');
    } finally {
      setBusy(null);
    }
  });

  return (
    <Dialog title={`Bản nháp AI gợi ý: "${draft.title}"`} label="Bản nháp AI gợi ý" icon={Sparkles} size="lg" busy={busy !== null}
      description={`${draft.scenes.length} cảnh · khoảng ${seconds} giây${draft.approachName ? ` · dẫn dắt theo cách "${draft.approachName}"` : ''}. Chưa có gì được lưu: hãy đọc từng cảnh rồi quyết định.`}
      footer={<>
        <button type="button" onClick={() => void run('ignore')} className="btn btn-secondary">
          {busy === 'ignore' ? <Spinner /> : <PenLine aria-hidden="true" className="h-4 w-4" />} Bỏ qua, tôi tự viết
        </button>
        <button type="button" onClick={() => void run('accept')} className="btn btn-primary">
          {busy === 'accept' && <Spinner />} Dùng bản nháp này
        </button>
      </>}>
      <ol className="space-y-2">
        {draft.scenes.map((s, i) => (
          <li key={s.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-slate-900">{i + 1}. {s.title}</span>
              <span className="badge badge-neutral">{getTemplateLabel(s.type)}</span>
            </div>
            {s.narration && <p className="mt-1 leading-relaxed text-slate-700">{s.narration}</p>}
          </li>
        ))}
      </ol>
    </Dialog>
  );
};
