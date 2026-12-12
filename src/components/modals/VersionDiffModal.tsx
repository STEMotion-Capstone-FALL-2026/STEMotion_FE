import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { projectService } from '../../services/projectService';
import { useDialog } from '../../hooks/useDialog';
import { notifyError } from '../../lib/toast';

type DiffStatus = 'ADDED' | 'REMOVED' | 'MODIFIED' | 'UNCHANGED';

interface SceneDiffMeta {
  status: DiffStatus;
  titleChanged?: boolean;
  narrationChanged?: boolean;
}

const STATUS_STYLE: Record<DiffStatus, { card: string; badge: string; label: string }> = {
  ADDED: {
    card: 'border-emerald-300 bg-emerald-50/70',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    label: 'Mới thêm',
  },
  REMOVED: {
    card: 'border-rose-300 bg-rose-50/70',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    label: 'Đã xóa',
  },
  MODIFIED: {
    card: 'border-amber-300 bg-amber-50/70',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    label: 'Đã sửa',
  },
  UNCHANGED: {
    card: 'border-slate-200 bg-white',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    label: 'Giữ nguyên',
  },
};

function computeSceneDiffs(leftScenes: any[] = [], rightScenes: any[] = []) {
  const leftById = new Map(leftScenes.map((s) => [s.id, s]));
  const rightById = new Map(rightScenes.map((s) => [s.id, s]));

  const leftMeta = new Map<string, SceneDiffMeta>();
  const rightMeta = new Map<string, SceneDiffMeta>();

  let added = 0;
  let removed = 0;
  let modified = 0;
  let unchanged = 0;

  for (const sc of leftScenes) {
    const match = rightById.get(sc.id);
    if (!match) {
      leftMeta.set(sc.id, { status: 'REMOVED' });
      removed += 1;
    } else {
      const titleChanged = (sc.title ?? '') !== (match.title ?? '');
      const narrationChanged = (sc.narration ?? '') !== (match.narration ?? '');
      const status: DiffStatus = titleChanged || narrationChanged ? 'MODIFIED' : 'UNCHANGED';
      leftMeta.set(sc.id, { status, titleChanged, narrationChanged });
    }
  }

  for (const sc of rightScenes) {
    const match = leftById.get(sc.id);
    if (!match) {
      rightMeta.set(sc.id, { status: 'ADDED' });
      added += 1;
    } else {
      const titleChanged = (match.title ?? '') !== (sc.title ?? '');
      const narrationChanged = (match.narration ?? '') !== (sc.narration ?? '');
      const status: DiffStatus = titleChanged || narrationChanged ? 'MODIFIED' : 'UNCHANGED';
      rightMeta.set(sc.id, { status, titleChanged, narrationChanged });
      if (status === 'MODIFIED') modified += 1;
      else unchanged += 1;
    }
  }

  return { leftMeta, rightMeta, summary: { added, removed, modified, unchanged } };
}

export const VersionDiffModal: React.FC<{ isOpen: boolean; onClose: () => void; projectId: string }> = ({ isOpen, onClose, projectId }) => {
  const dialog = useDialog(isOpen, 'So sánh lịch sử phiên bản', onClose);
  const [versions, setVersions] = useState<any[]>([]);
  const [loadedFor, setLoadedFor] = useState('');
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [diff, setDiff] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!isOpen || !projectId) return;
    let active = true;
    setVersions([]); setDiff(null); setError(''); setLoading(true); setLeft(''); setRight('');
    projectService.getVersions(projectId).then(rows => {
      if (!active) return;
      setVersions(rows);
      setLoadedFor(projectId);
      if (rows.length >= 2) { setLeft(rows[1].id); setRight(rows[0].id); }
    }).catch(err => {
      if (active) {
        const msg = err?.message || 'Không tải được lịch sử phiên bản.';
        setError(msg);
        notifyError(err, 'Không tải được lịch sử phiên bản.');
      }
    })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, projectId, retry]);
  useEffect(() => {
    if (!isOpen || loadedFor !== projectId || !left || !right) return;
    let active = true;
    setLoading(true); setError(''); setDiff(null);
    projectService.diffVersions(projectId, left, right).then(data => { if (active) setDiff(data); })
      .catch(err => {
        if (active) {
          const msg = err?.message || 'Không tải được nội dung so sánh.';
          setError(msg);
          notifyError(err, 'Không tải được nội dung so sánh.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isOpen, projectId, loadedFor, left, right]);

  const computed = useMemo(
    () => (diff ? computeSceneDiffs(diff.leftScenes, diff.rightScenes) : null),
    [diff]
  );

  if (!isOpen) return null;
  return <div className="fixed inset-0 z-50 bg-slate-900/50 p-4 flex items-center justify-center">
    <div ref={dialog} className="bg-white rounded-xl p-5 w-full max-w-4xl max-h-[90vh] overflow-y-auto space-y-4">
      <div className="flex justify-between items-center"><h2 className="font-bold">So sánh lịch sử phiên bản</h2><button aria-label="Đóng lịch sử phiên bản" onClick={onClose}><X /></button></div>
      {loading && <p role="status">Đang tải phiên bản…</p>}
      {error && <div role="alert"><p>{error}</p><button className="underline" onClick={() => setRetry(n => n + 1)}>Thử tải lại</button></div>}
      {!loading && !error && versions.length < 2 && <p>Cần ít nhất hai phiên bản đã lưu để so sánh.</p>}
      {computed && (
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            +{computed.summary.added} mới thêm
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            ~{computed.summary.modified} đã sửa
          </span>
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
            -{computed.summary.removed} đã xóa
          </span>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
            ={computed.summary.unchanged} giữ nguyên
          </span>
        </div>
      )}
      {versions.length >= 2 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(['left', 'right'] as const).map(side => <div key={side} className="space-y-2"><label>{side === 'left' ? 'Phiên bản trước' : 'Phiên bản đối chiếu'}
          <select aria-label={side === 'left' ? 'Phiên bản trước' : 'Phiên bản đối chiếu'} className="block w-full border p-2 rounded" value={side === 'left' ? left : right} onChange={e => (side === 'left' ? setLeft : setRight)(e.target.value)}>
            {versions.map(v => <option key={v.id} value={v.id}>v{v.versionNo} · {v.title}</option>)}
          </select></label>
          {diff && <ol className="space-y-3">{(side === 'left' ? diff.leftScenes : diff.rightScenes)?.map((scene: any, i: number) => {
            const meta = (side === 'left' ? computed?.leftMeta : computed?.rightMeta)?.get(scene.id);
            const style = STATUS_STYLE[meta?.status ?? 'UNCHANGED'];
            return (
              <li key={scene.id} className={`border p-3 rounded-lg text-[15px] whitespace-pre-wrap ${style.card}`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <b>{i + 1}. {scene.title}</b>
                  <span className={`px-1.5 py-0.5 rounded text-xs font-bold border shrink-0 ${style.badge}`}>
                    {style.label}
                  </span>
                </div>
                <p>{scene.narration || 'Chưa có lời dẫn.'}</p>
              </li>
            );
          })}</ol>}
        </div>)}
      </div>}
    </div>
  </div>;
};
