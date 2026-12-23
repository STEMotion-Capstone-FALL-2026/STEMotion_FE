import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { projectService, type SceneChange, type ScriptVersionInfo, type VersionDiff } from '../../services/projectService';
import { useDialog } from '../../hooks/useDialog';
import { changedFields, type FieldChange, type SceneField } from '../../lib/sceneContent';
import { wordDiff, type DiffPart } from '../../lib/wordDiff';
import { renderLatexToString } from '../../utils/latex';

const day = (iso: string) => new Date(iso).toLocaleString('vi-VN', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

/** When the version was sent and what came of it. */
function outcome(version: ScriptVersionInfo) {
  if (version.isCurrent && (version.status === 'DRAFT' || version.status === 'CHANGE_REQUESTED')) return 'Đang sửa, chưa gửi duyệt';
  const result = { APPROVED: 'Đã duyệt', CHANGE_REQUESTED: 'Yêu cầu sửa', IN_REVIEW: 'Đang chờ duyệt', DRAFT: 'Bản nháp' }[version.status];
  return version.submittedAt ? `Gửi ${day(version.submittedAt)} · ${result}` : result;
}

function Marked({ parts, as: Tag }: { parts: DiffPart[]; as: 'del' | 'ins' }) {
  const tone = Tag === 'del' ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900';
  return <>{parts.map((part, i) => (part.changed && part.text.trim()
    ? <Tag key={i} className={`${tone} no-underline rounded-sm`}>{part.text}</Tag>
    : <React.Fragment key={i}>{part.text}</React.Fragment>))}</>;
}

function FieldText({ field, parts, as }: { field?: SceneField; parts: DiffPart[]; as: 'del' | 'ins' }) {
  if (!field) return <p className="text-slate-400">Không có</p>;
  if (field.latex) {
    return <div className={`overflow-x-auto rounded ${as === 'del' ? 'bg-rose-50' : 'bg-emerald-50'}`}
      dangerouslySetInnerHTML={renderLatexToString(field.text)} />;
  }
  return <p className="whitespace-pre-wrap break-words"><Marked parts={parts} as={as} /></p>;
}

function FieldRow({ change }: { change: FieldChange }) {
  // A field that exists on one side only is new or gone as a whole; there is nothing to mark inside it.
  const parts = change.before && change.after
    ? wordDiff(change.before.text, change.after.text)
    : { before: [{ text: change.before?.text ?? '', changed: false }], after: [{ text: change.after?.text ?? '', changed: false }] };
  return (
    <div className="border-t border-slate-100 py-2">
      <p className="text-[13px] font-semibold text-slate-500">{change.label}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
        <FieldText field={change.before} parts={parts.before} as="del" />
        <FieldText field={change.after} parts={parts.after} as="ins" />
      </div>
    </div>
  );
}

function SceneCard({ change }: { change: SceneChange }) {
  const { before, after, beforeNo, afterNo, moved } = change;
  const fields = changedFields(before, after);
  const only = before && after ? null : (after ?? before);
  return (
    <li className="border border-slate-200 rounded-lg p-3 text-[15px]">
      <h3 className="font-bold text-slate-900">
        {only
          ? `Cảnh ${afterNo ?? beforeNo}: ${only.title} (${after ? 'cảnh mới' : 'đã bỏ'})`
          : `Cảnh ${afterNo}: ${after!.title}`}
      </h3>
      {moved && <p className="text-slate-700">Chuyển từ vị trí {beforeNo} sang vị trí {afterNo}.</p>}
      {only
        ? <dl className="mt-1 space-y-1">{fields.filter((f) => f.label !== 'Tiêu đề').map((f) => {
          const field = (f.after ?? f.before)!;
          return <div key={f.label}>
            <dt className="text-[13px] font-semibold text-slate-500">{f.label}</dt>
            <dd className="whitespace-pre-wrap break-words">
              {field.latex ? <div dangerouslySetInnerHTML={renderLatexToString(field.text)} /> : field.text}
            </dd>
          </div>;
        })}</dl>
        : fields.map((f) => <FieldRow key={f.label} change={f} />)}
      {!only && !moved && fields.length === 0 && <p className="text-slate-700">Chỉ thay đổi cách trình bày trên màn hình.</p>}
    </li>
  );
}

function VersionHeading({ version, side }: { version: ScriptVersionInfo; side: string }) {
  return (
    <div>
      <p className="font-bold text-slate-900">{side}: phiên bản {version.versionNo}</p>
      <p className="text-[13px] text-slate-600">{outcome(version)}</p>
    </div>
  );
}

/** Script history: what the reviewer asked for, and how the writer changed the scenes in answer. */
export const VersionDiffModal: React.FC<{ isOpen: boolean; onClose: () => void; projectId: string }> = ({ isOpen, onClose, projectId }) => {
  const dialog = useDialog(isOpen, 'Lịch sử phiên bản', onClose);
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 p-4 flex items-center justify-center">
      <div ref={dialog} className="bg-white rounded-xl p-5 w-full max-w-4xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex justify-between items-center gap-3">
          <h2 className="font-bold text-lg">Lịch sử phiên bản</h2>
          <button aria-label="Đóng lịch sử phiên bản" onClick={onClose}><X /></button>
        </div>
        {loading && <p role="status">Đang tải phiên bản…</p>}
        {error && <div role="alert"><p>{error}</p><button className="underline" onClick={() => setRetry((n) => n + 1)}>Thử tải lại</button></div>}
        {!loading && !error && versions.length === 1 && (
          <p>Phiên bản 1: {outcome(versions[0])}. Kịch bản chưa bị trả về lần nào nên chưa có gì để so sánh.</p>
        )}
        {versions.length > 2 && (
          <label className="block text-[13px] font-semibold text-slate-700">Chọn phiên bản
            <select className="block w-full border border-slate-300 p-2 rounded-lg text-[15px] font-normal" value={selected}
              onChange={(e) => setSelected(e.target.value)}>
              {versions.slice(0, -1).map((v) => <option key={v.id} value={v.id}>Phiên bản {v.versionNo} · {outcome(v)}</option>)}
            </select>
          </label>
        )}
        {diff && <>
          {(diff.left.reviewNote || diff.sceneNotes.length > 0) && (
            <section aria-label="Yêu cầu sửa của Reviewer" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[15px]">
              <h3 className="font-bold text-slate-900">Reviewer yêu cầu sửa</h3>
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
      </div>
    </div>
  );
};
