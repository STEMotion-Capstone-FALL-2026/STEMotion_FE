import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { projectService, type ScriptVersionInfo, type VersionDiff } from '../../services/projectService';
import { formatDateTime } from '../../lib/format';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Select } from '../ui/Select';
import { Loading } from '../ui/States';
import { FieldRow, SceneCard } from './SceneChanges';

/** When the version was sent and what came of it. */
function outcome(version: ScriptVersionInfo) {
  if (version.isCurrent && (version.status === 'DRAFT' || version.status === 'CHANGE_REQUESTED')) return 'Đang sửa, chưa gửi duyệt';
  const result = { APPROVED: 'Đã duyệt', CHANGE_REQUESTED: 'Cần sửa', IN_REVIEW: 'Chờ duyệt', DRAFT: 'Bản nháp' }[version.status];
  return version.submittedAt ? `Gửi ${formatDateTime(version.submittedAt)} · ${result}` : result;
}

function VersionHeading({ version, side }: { version: ScriptVersionInfo; side: string }) {
  return (
    <div>
      <p className="font-semibold text-slate-900">{side}: phiên bản {version.versionNo}</p>
      <p className="text-[13px] text-slate-600">{outcome(version)}</p>
    </div>
  );
}

/** Script history: what the reviewer asked for, and how the writer changed the scenes in answer. */
export const VersionDiffModal: React.FC<{ isOpen: boolean; onClose: () => void; projectId: string }> = ({ isOpen, onClose, projectId }) => {
  const [versions, setVersions] = useState<ScriptVersionInfo[]>([]);
  const [selected, setSelected] = useState('');
  const [diff, setDiff] = useState<VersionDiff | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!isOpen || !projectId) return;
    let active = true;
    setVersions([]); setSelected(''); setDiff(null); setError(''); setLoading(true);
    projectService.getVersions(projectId)
      .then((rows) => { if (active) { setVersions(rows); setSelected(rows.length > 1 ? rows[0].id : ''); } })
      .catch((err) => { if (active) setError(err?.message || 'Không tải được lịch sử phiên bản.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, projectId, retry]);

  // Newest first, so the version before a row is the next one.
  const previous = versions[versions.findIndex((v) => v.id === selected) + 1];
  useEffect(() => {
    if (!isOpen || !selected || !previous) return;
    let active = true;
    setDiff(null); setError(''); setLoading(true);
    projectService.diffVersions(projectId, previous.id, selected)
      .then((data) => { if (active) setDiff(data); })
      .catch((err) => { if (active) setError(err?.message || 'Không tải được nội dung so sánh.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, projectId, selected, previous]);

  if (!isOpen) return null;
  const renamed = diff && diff.left.title !== diff.right.title;
  return (
    <Dialog title="Lịch sử phiên bản" icon={History} size="xl" onClose={onClose} closeLabel="Đóng lịch sử phiên bản"
      toolbar={versions.length > 2 && (
        <label className="flex items-center gap-2">
          <span className="shrink-0 font-semibold text-slate-800">Chọn phiên bản</span>
          <Select aria-label="Chọn phiên bản" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {versions.slice(0, -1).map((v) => <option key={v.id} value={v.id} data-hint={outcome(v)}>Phiên bản {v.versionNo}</option>)}
          </Select>
        </label>
      )}>
        {loading && <Loading what="lịch sử phiên bản" />}
        {error && <Notice tone="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>Thử lại</button>}>{error}</Notice>}
        {!loading && !error && versions.length === 1 && (
          <p>Phiên bản 1: {outcome(versions[0])}. Kịch bản chưa bị trả về lần nào nên chưa có gì để so sánh.</p>
        )}
        {diff && <>
          {(diff.left.reviewNote || diff.sceneNotes.length > 0) && (
            <section aria-label="Yêu cầu sửa của Reviewer" className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <h3 className="heading-section">Reviewer yêu cầu sửa</h3>
              {diff.left.reviewNote && <p className="whitespace-pre-wrap">{diff.left.reviewNote}</p>}
              {diff.sceneNotes.length > 0 && <ul className="mt-1 list-disc pl-5">
                {diff.sceneNotes.map((note, i) => <li key={i}>Cảnh {note.sceneNo}: {note.content}</li>)}
              </ul>}
            </section>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-3">
            <VersionHeading version={diff.left} side="Trước" />
            <VersionHeading version={diff.right} side="Sau" />
          </div>
          {renamed && <div className="px-3"><FieldRow change={{
            label: 'Tên kịch bản',
            before: { label: 'Tên kịch bản', text: diff.left.title },
            after: { label: 'Tên kịch bản', text: diff.right.title },
          }} /></div>}
          {diff.changes.length > 0
            ? <ol className="space-y-3">{diff.changes.map((c) => <SceneCard key={(c.after ?? c.before)!.id} change={c} />)}</ol>
            : <p className="px-3">Nội dung các cảnh không thay đổi so với phiên bản trước.</p>}
        </>}
    </Dialog>
  );
};
