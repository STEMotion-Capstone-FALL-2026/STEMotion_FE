import React, { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { blockerLabel, collabService, LeaderDashboard } from '../../services/collabService';
import { CurriculumCard } from '../curriculum/CurriculumCard';
import { StemWorkspaceSettings } from '../stem/StemWorkspaceSettings';
import { workspaceService } from '../../services/workspaceService';
import { formatGradeDisplay, formatSubjectByGrade } from '../../lib/stemCurriculum';
import { roleName } from '../../lib/roles';
import { STAGE_STATUS } from '../../lib/status';
import { notifyError, notifySuccess } from '../../lib/toast';
import { confirmAction } from '../ui/confirm';
import { Dialog } from '../ui/Dialog';
import { Empty, Loading } from '../ui/States';

const STAGES = (['DRAFT', 'SCRIPT_REVIEW', 'APPROVED', 'IN_PRODUCTION', 'CLIP_REVIEW', 'PUBLISHED', 'WITHDRAWN'] as const)
  .map((key) => ({ key: key as string, label: STAGE_STATUS[key].label }));

/** Asks for the reason in place, then sends the refusal. */
const RejectRow: React.FC<{ label: string; placeholder: string; reason: string; required?: boolean; busy: boolean; onChange: (reason: string) => void; onSend: () => void; onCancel: () => void }> =
  ({ label, placeholder, reason, required = false, busy, onChange, onSend, onCancel }) => (
    <div className="flex flex-wrap gap-2">
      <input aria-label={label} value={reason} onChange={e => onChange(e.target.value)} className="field w-auto min-w-40 flex-1" placeholder={placeholder} />
      <button type="button" onClick={onCancel} className="btn btn-secondary btn-sm">Hủy</button>
      <button type="button" disabled={busy || (required && !reason.trim())} onClick={onSend} className="btn btn-danger btn-sm">Từ chối</button>
    </div>
  );

interface Props {
  isOpen: boolean;
  /** D12: a Leader's own join request is decided by an Admin (one Leader per workspace). */
  currentUserId?: string;
  /** BR-NEW-D: read-only when the active workspace is INACTIVE or ARCHIVED. */
  workspaceReadOnly?: boolean;
  onClose: () => void;
  onChanged?: () => void;
  onOpenProject?: (projectId: string) => void;
}

/** UC-33: the Leader's inbox (proposals, join requests) and the board of projects by stage with blockers. */
export const LeaderDashboardModal: React.FC<Props> = ({ isOpen, currentUserId, workspaceReadOnly = false, onClose, onChanged, onOpenProject }) => {
  const [data, setData] = useState<LeaderDashboard | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
  const [rejectingJoin, setRejectingJoin] = useState<{ id: string; reason: string } | null>(null);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try { setData(await collabService.leaderDashboard()); }
    catch (e) { setLoadFailed(true); notifyError(e, 'Không tải được bảng điều phối. Hãy thử lại.'); }
  }, []);

  useEffect(() => { if (isOpen) void load(); }, [isOpen, load]);
  if (!isOpen) return null;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); notifySuccess(done); await load(); onChanged?.(); }
    catch (e) { notifyError(e, 'Không thực hiện được. Hãy thử lại.'); }
    finally { setBusy(false); }
  };

  const filled = STAGES.filter(stage => (data?.board[stage.key] ?? []).length > 0);
  const empty = STAGES.filter(stage => !filled.includes(stage));

  return (
    <Dialog title="Bảng điều phối" label="Bảng điều phối của Trưởng nhóm" icon={LayoutDashboard} size="full" onClose={onClose} closeLabel="Đóng bảng điều phối" bodyClassName="space-y-6">
      {!data && !loadFailed && <Loading what="bảng điều phối" />}
      {data && (
        <>
          <section className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <h3 className="heading-section">Đề xuất dự án chờ duyệt ({data.pendingProposals.length})</h3>
              {data.pendingProposals.length === 0 && <Empty title="Chưa có đề xuất nào." className="py-4" />}
              {data.pendingProposals.map(p => (
                <div key={p.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                  <div>
                    <p className="font-semibold text-slate-900">{p.title}</p>
                    <p className="text-[13px] text-slate-600">{p.proposerName ?? p.proposerId}{p.curriculum ? '' : ` · ${formatSubjectByGrade(p.subject, p.gradeLevel)}${p.gradeLevel ? ` · ${formatGradeDisplay(p.gradeLevel)}` : ''}`}</p>
                  </div>
                  <CurriculumCard outcome={p.curriculum} />
                  {!workspaceReadOnly && (
                    rejecting?.id === p.id ? (
                      <RejectRow label="Lý do từ chối" placeholder="Lý do từ chối" reason={rejecting.reason} required busy={busy}
                        onChange={reason => setRejecting({ id: p.id, reason })} onCancel={() => setRejecting(null)}
                        onSend={() => void act(async () => { await collabService.rejectProposal(p.id, rejecting.reason); setRejecting(null); }, `Đã từ chối đề xuất "${p.title}".`)} />
                    ) : (
                      <div className="flex justify-end gap-2">
                        <button type="button" disabled={busy} onClick={() => setRejecting({ id: p.id, reason: '' })} className="btn btn-danger btn-sm">Từ chối</button>
                        <button type="button" disabled={busy} className="btn btn-primary btn-sm" onClick={async () => {
                          const yes = await confirmAction({
                            title: `Duyệt đề xuất "${p.title}"?`,
                            message: 'Hệ thống sẽ tạo dự án ở dạng bản nháp. Người đề xuất là Writer của dự án.',
                            confirmLabel: 'Duyệt đề xuất',
                          });
                          if (yes) void act(() => collabService.approveProposal(p.id), `Đã duyệt đề xuất và tạo dự án "${p.title}".`);
                        }}>Duyệt</button>
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h3 className="heading-section">Yêu cầu tham gia dự án ({data.pendingJoinRequests.length})</h3>
              {data.pendingJoinRequests.length === 0 && <Empty title="Chưa có yêu cầu nào." className="py-4" />}
              {data.pendingJoinRequests.map(r => {
                const own = Boolean(currentUserId) && r.userId === currentUserId;
                return (
                  <div key={r.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                    <p>{r.userName ?? r.userId} xin làm {roleName(r.role)} ở <b>{r.projectTitle}</b></p>
                    {!workspaceReadOnly && (
                      rejectingJoin?.id === r.id ? (
                        <RejectRow label="Lý do từ chối yêu cầu tham gia" placeholder="Lý do từ chối, có thể để trống" reason={rejectingJoin.reason} busy={busy}
                          onChange={reason => setRejectingJoin({ id: r.id, reason })} onCancel={() => setRejectingJoin(null)}
                          onSend={() => void act(async () => { await collabService.rejectJoin(r.id, rejectingJoin.reason.trim() || undefined); setRejectingJoin(null); }, 'Đã từ chối yêu cầu tham gia.')} />
                      ) : (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {own && <p className="mr-auto text-[13px] text-slate-600">Yêu cầu của chính bạn do Quản trị viên duyệt.</p>}
                          <button type="button" disabled={busy || own} title={own ? 'Yêu cầu của chính bạn do Quản trị viên duyệt' : undefined}
                            onClick={() => setRejectingJoin({ id: r.id, reason: '' })} className="btn btn-danger btn-sm">Từ chối</button>
                          <button type="button" disabled={busy || own} title={own ? 'Yêu cầu của chính bạn do Quản trị viên duyệt' : undefined}
                            onClick={() => void act(() => collabService.approveJoin(r.id), `Đã duyệt ${r.userName ?? 'thành viên'} vào "${r.projectTitle}".`)}
                            className="btn btn-primary btn-sm">Duyệt</button>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="heading-section">Tiến độ dự án</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
              {filled.map(stage => (
                <div key={stage.key} className="space-y-2 rounded-lg bg-slate-50 p-2.5">
                  <p className="font-semibold text-slate-900">{stage.label} ({data.board[stage.key].length})</p>
                  {data.board[stage.key].map(card => (
                    <button type="button" key={card.projectId} onClick={() => onOpenProject?.(card.projectId)}
                      className="card-link">
                      <p className="break-words font-semibold text-slate-900">{card.title}</p>
                      <p className="text-[13px] text-slate-600">{card.ownerName ?? card.ownerId}</p>
                      {card.blockers.map(b => <p key={b} className="text-[13px] font-medium text-rose-700">{blockerLabel(b)}</p>)}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            {empty.length > 0 && <p className="text-[13px] text-slate-600">Chưa có dự án ở: {empty.map(stage => stage.label.toLowerCase()).join(', ')}.</p>}
          </section>

          {workspaceService.getCachedWorkspaceId() && <StemWorkspaceSettings workspaceId={workspaceService.getCachedWorkspaceId()!} canChange={!workspaceReadOnly} />}
        </>
      )}
    </Dialog>
  );
};
