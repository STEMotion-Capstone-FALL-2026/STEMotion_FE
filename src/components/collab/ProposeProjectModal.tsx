import React, { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { collabService, Proposal } from '../../services/collabService';
import { notifyError } from '../../lib/toast';
import type { CurriculumOutcome } from '../../services/curriculumService';
import { CurriculumPicker } from '../curriculum/CurriculumPicker';
import { Dialog } from '../ui/Dialog';
import { Missing } from '../ui/Missing';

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
      notifyError(err, 'Không gửi được đề xuất. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title="Đề xuất dự án" icon={Lightbulb} onClose={onClose} closeLabel="Đóng đề xuất dự án" busy={busy} onSubmit={submit}
      description="Trưởng nhóm duyệt đề xuất. Khi được duyệt, dự án được tạo ở dạng bản nháp và bạn là Writer của dự án."
      footer={<>
        <Missing items={[!outcome && 'yêu cầu cần đạt', !title.trim() && 'tên dự án']} />
        <button type="button" onClick={onClose} className="btn btn-secondary">Hủy</button>
        <button type="submit" disabled={!title.trim() || !outcome} className="btn btn-primary">{busy ? 'Đang gửi…' : 'Gửi đề xuất'}</button>
      </>}>
      <CurriculumPicker value={outcome} onChange={setOutcome} query={query} onQueryChange={setQuery} />
      <label className="block">
        <span className="field-label field-required">Tên dự án</span>
        <input value={title} onChange={e => setTitle(e.target.value)} maxLength={255} required className="field" placeholder="Ví dụ: Bình giữ nhiệt mini" />
      </label>
    </Dialog>
  );
};
