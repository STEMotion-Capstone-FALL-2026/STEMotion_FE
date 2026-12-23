import React, { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, X } from 'lucide-react';
import { blockerLabel, collabService, LeaderDashboard, ROLE_LABELS } from '../../services/collabService';
import { CurriculumCard } from '../curriculum/CurriculumCard';
import { StemWorkspaceSettings } from '../stem/StemWorkspaceSettings';
import { workspaceService } from '../../services/workspaceService';
import { formatSubjectByGrade } from '../../lib/stemCurriculum';
import { notifyError, notifySuccess } from '../../lib/toast';

const STAGES: { key: string; label: string }[] = [
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'SCRIPT_REVIEW', label: 'Chờ duyệt kịch bản' },
  { key: 'APPROVED', label: 'Đã duyệt' },
  { key: 'IN_PRODUCTION', label: 'Đang dựng' },
  { key: 'CLIP_REVIEW', label: 'Chờ duyệt video' },
  { key: 'PUBLISHED', label: 'Đã xuất bản' },
  { key: 'WITHDRAWN', label: 'Đã gỡ xuất bản' },
];

interface Props {
  isOpen: boolean;
  /** D12: a Leader's own join request is decided by an Admin (one Leader per workspace). */
  currentUserId?: string;
  onClose: () => void;
  onChanged?: () => void;
  onOpenProject?: (projectId: string) => void;
}

/** UC-33: the Leader's inbox (proposals, join requests) and the board of projects by stage with blockers. */
export const LeaderDashboardModal: React.FC<Props> = ({ isOpen, currentUserId, onClose, onChanged, onOpenProject }) => {
  const [data, setData] = useState<LeaderDashboard | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
  const [rejectingJoin, setRejectingJoin] = useState<{ id: string; reason: string } | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try { setData(await collabService.leaderDashboard()); }
    catch (e) { setLoadFailed(true); notifyError(e, 'Không tải được bảng điều phối'); }
  }, []);

  useEffect(() => { if (isOpen) void load(); }, [isOpen, load]);
  if (!isOpen) return null;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); notifySuccess(done); await load(); onChanged?.(); }
    catch (e) { notifyError(e, 'Thao tác không thành công'); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <div role="dialog" aria-label="Bảng điều phối của Leader" className="bg-white rounded-xl max-w-6xl w-full p-6 shadow-2xl space-y-4 text-[13px] max-h-[92vh] flex flex-col">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2"><LayoutDashboard className="w-[18px] h-[18px] text-brand-600" /><h3 className="font-extrabold text-[15px] text-slate-900">Bảng điều phối</h3></div>
          <button onClick={onClose} aria-label="Đóng bảng điều phối" className="p-1 rounded hover:bg-slate-100"><X className="w-[18px] h-[18px]" /></button>
        </div>
        {!data && !loadFailed && <p role="status">Đang tải…</p>}
        {data && (
          <div className="overflow-y-auto space-y-5">
            {workspaceService.getCachedWorkspaceId() && <StemWorkspaceSettings workspaceId={workspaceService.getCachedWorkspaceId()!} canChange />}
            <section className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800">Đề xuất dự án chờ duyệt ({data.pendingProposals.length})</h4>
                {data.pendingProposals.length === 0 && <p className="text-slate-500">Không có đề xuất nào.</p>}
                {data.pendingProposals.map(p => (
                  <div key={p.id} className="bg-slate-50 rounded p-2 space-y-1">
                    <p className="font-bold text-slate-900">{p.title}</p>
                    <p className="text-slate-600">{p.proposerName ?? p.proposerId}{p.curriculum ? '' : ` · ${formatSubjectByGrade(p.subject, p.gradeLevel)}${p.gradeLevel ? ` · ${p.gradeLevel}` : ''}`}</p>
                    <CurriculumCard outcome={p.curriculum} />
                    {rejecting?.id === p.id ? (
                      <div className="flex gap-2">
                        <input aria-label="Lý do từ chối" value={rejecting.reason} onChange={e => setRejecting({ id: p.id, reason: e.target.value })}
                          className="flex-1 border border-slate-300 rounded px-2 py-1" placeholder="Lý do từ chối" />
                        <button disabled={busy || !rejecting.reason.trim()} onClick={() => void act(async () => { await collabService.rejectProposal(p.id, rejecting.reason); setRejecting(null); }, `Đã từ chối đề xuất "${p.title}".`)}
                          className="text-rose-700 underline disabled:opacity-40">Gửi</button>
                        <button onClick={() => setRejecting(null)} className="underline">Huỷ</button>
                      </div>
                    ) : (
                      <div className="flex gap-3">
                        <button disabled={busy} onClick={() => {
                          if (!window.confirm(`Duyệt đề xuất "${p.title}"? Hệ thống sẽ tạo dự án ở trạng thái Bản nháp, người đề xuất là Biên kịch của dự án.`)) return;
                          void act(() => collabService.approveProposal(p.id), `Đã duyệt đề xuất và tạo dự án "${p.title}".`);
                        }} className="text-emerald-700 underline">Duyệt</button>
                        <button disabled={busy} onClick={() => setRejecting({ id: p.id, reason: '' })} className="text-rose-700 underline">Từ chối</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800">Yêu cầu tham gia dự án ({data.pendingJoinRequests.length})</h4>
                {data.pendingJoinRequests.length === 0 && <p className="text-slate-500">Không có yêu cầu nào.</p>}
                {data.pendingJoinRequests.map(r => {
                  const own = Boolean(currentUserId) && r.userId === currentUserId;
                  return (
                    <div key={r.id} className="bg-slate-50 rounded p-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span>{r.userName ?? r.userId} xin làm {ROLE_LABELS[r.role]} ở <b>{r.projectTitle}</b></span>
                        {rejectingJoin?.id !== r.id && (
                          <span className="flex gap-3 shrink-0">
                            <button disabled={busy || own} title={own ? 'Yêu cầu của chính bạn do Quản trị viên duyệt' : undefined}
                              onClick={() => void act(() => collabService.approveJoin(r.id), `Đã duyệt ${r.userName ?? 'thành viên'} vào "${r.projectTitle}".`)}
                              className="text-emerald-700 underline disabled:opacity-40 disabled:no-underline">Duyệt</button>
                            <button disabled={busy} onClick={() => setRejectingJoin({ id: r.id, reason: '' })} className="text-rose-700 underline">Từ chối</button>
                          </span>
                        )}
                      </div>
                      {rejectingJoin?.id === r.id && (
                        <div className="flex gap-2">
                          <input aria-label="Lý do từ chối yêu cầu tham gia" value={rejectingJoin.reason} onChange={e => setRejectingJoin({ id: r.id, reason: e.target.value })}
                            className="flex-1 border border-slate-300 rounded px-2 py-1" placeholder="Lý do từ chối (không bắt buộc)" />
                          <button disabled={busy} onClick={() => void act(async () => { await collabService.rejectJoin(r.id, rejectingJoin.reason.trim() || undefined); setRejectingJoin(null); }, 'Đã từ chối yêu cầu tham gia.')}
                            className="text-rose-700 underline disabled:opacity-40">Gửi</button>
                          <button onClick={() => setRejectingJoin(null)} className="underline">Huỷ</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <h4 className="font-bold text-slate-800">Tiến độ dự án</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                {STAGES.map(stage => (
                  <div key={stage.key} className="bg-slate-50 rounded-lg p-2 space-y-2 min-h-[80px]">
                    <p className="font-bold text-slate-700">{stage.label} ({(data.board[stage.key] ?? []).length})</p>
                    {(data.board[stage.key] ?? []).map(card => (
                      <button key={card.projectId} onClick={() => onOpenProject?.(card.projectId)}
                        className="w-full text-left bg-white border border-slate-200 rounded p-2 space-y-1 hover:border-brand-300">
                        <p className="font-bold text-slate-900 line-clamp-2">{card.title}</p>
                        <p className="text-slate-500">{card.ownerName ?? card.ownerId}</p>
                        {card.blockers.map(b => <p key={b} className="text-rose-700">{blockerLabel(b)}</p>)}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
