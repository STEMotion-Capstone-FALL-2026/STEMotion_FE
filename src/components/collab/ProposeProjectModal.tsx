import React, { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { collabService, Proposal } from '../../services/collabService';
import { notifyError } from '../../lib/toast';
import type { CurriculumOutcome } from '../../services/curriculumService';
import { CurriculumPicker } from '../curriculum/CurriculumPicker';

interface Props {
  isOpen: boolean;
  workspaceId: string;
  onClose: () => void;
  onProposed?: (proposal: Proposal) => void;
}

/** UC-29: a Writer proposes a project; a Leader of the workspace approves it in the dashboard. */
export const ProposeProjectModal: React.FC<Props> = ({ isOpen, workspaceId, onClose, onProposed }) => {
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [outcome, setOutcome] = useState<CurriculumOutcome | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !title.trim() || !outcome) return;
    setBusy(true);
    try {
      const proposal = await collabService.propose(workspaceId, {
        title: title.trim(),
        curriculumCode: outcome.code,
      });
      onProposed?.(proposal);
      setTitle('');
      setQuery('');
      setOutcome(null);
      onClose();
    } catch (err) {
      notifyError(err, 'Không gửi được đề xuất');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <form onSubmit={submit} role="dialog" aria-label="Đề xuất dự án"
        className="bg-white rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4 text-[13px]">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-[18px] h-[18px] text-amber-500" />
            <h3 className="font-extrabold text-[15px] text-slate-900">Đề xuất dự án</h3>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng đề xuất dự án" className="p-1 rounded hover:bg-slate-100">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>
        <p className="text-slate-600">Leader của workspace sẽ duyệt đề xuất. Khi được duyệt, dự án được tạo ở trạng thái bản nháp và bạn là Biên kịch của dự án.</p>
        <fieldset disabled={busy} className="space-y-3">
          <CurriculumPicker value={outcome} onChange={setOutcome} query={query} onQueryChange={setQuery} />
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Tên dự án</span>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={255} required
              className="w-full border border-slate-300 rounded-lg px-3 py-2" placeholder="Ví dụ: Bình giữ nhiệt mini" />
          </label>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 rounded-lg border border-slate-300">Huỷ</button>
          <button type="submit" disabled={busy || !title.trim() || !outcome} className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-50">
            {busy ? 'Đang gửi…' : 'Gửi đề xuất'}
          </button>
        </div>
      </form>
    </div>
  );
};
