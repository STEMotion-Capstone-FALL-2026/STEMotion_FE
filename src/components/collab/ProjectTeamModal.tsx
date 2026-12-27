import React, { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import {
  collabService, Contributions, CONTRIBUTION_LABELS, JoinRequest, Lease, LeaseType, ProjectMember, ProjectTeam,
} from '../../services/collabService';
import { workspaceService } from '../../services/workspaceService';
import { roleName } from '../../lib/roles';
import { notifyError, notifySuccess } from '../../lib/toast';
import { formatDateTime, formatHour } from '../../lib/format';
import { confirmAction } from '../ui/confirm';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Empty } from '../ui/States';

interface Props {
  isOpen: boolean;
  projectId: string;
  projectTitle?: string;
  workspaceId?: string;
  currentUserId: string;
  canManage: boolean;
  workspaceReadOnly?: boolean;
  onClose: () => void;
}

/**
 * UC-30 and UC-32: the project's members and missing roles, asking to join with one's workspace
 * role (BR-NEW-A: the project role is the workspace role), the
 * Leader's approval and revocation, and the contributions of each member.
 */
export const ProjectTeamModal: React.FC<Props> = ({ isOpen, projectId, projectTitle, workspaceId, currentUserId, canManage, workspaceReadOnly = false, onClose }) => {
  const [tab, setTab] = useState<'TEAM' | 'CONTRIBUTIONS'>('TEAM');
  const [team, setTeam] = useState<ProjectTeam | null>(null);
  const [wsMembers, setWsMembers] = useState<ProjectMember[]>([]);
  const [showAllWorkspace, setShowAllWorkspace] = useState(false);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [contributions, setContributions] = useState<Contributions | null>(null);
  const [busy, setBusy] = useState(false);
  /** Edit leases held by someone, shown to Leaders and Admins so they can release a stale one (force). */
  const [leases, setLeases] = useState<Lease[]>([]);

  const load = useCallback(async () => {
    try {
      const [t, r] = await Promise.all([
        collabService.team(projectId).catch(e => { if (e?.status === 403) return null; throw e; }),
        collabService.joinRequests(projectId),
      ]);
      setTeam(t);
      setRequests(r);
      if (t) setContributions(await collabService.contributions(projectId).catch(() => null));
      if (t && canManage) {
        const types: LeaseType[] = ['script-draft', 'composition'];
        const found = await Promise.all(types.map(type => collabService.lease(projectId, type).catch(() => null)));
        setLeases(found.filter((l): l is Lease => Boolean(l?.held && !l.mine)));
      } else {
        setLeases([]);
      }
      if (t && !t.usesProjectRoles && (!t.members || t.members.length === 0) && workspaceId) {
        const members = await workspaceService.getMembers(workspaceId).catch(() => []);
        setWsMembers(
          members.map((m) => ({
            userId: m.userId || m.id,
            name: m.name,
            role: m.role.toUpperCase() as ProjectMember['role'],
            status: m.status === 'ACTIVE' ? 'ACTIVE' : 'REVOKED',
          }))
        );
      } else {
        setWsMembers([]);
      }
    } catch (e) {
      notifyError(e, 'Không tải được thành viên dự án. Hãy thử lại.');
    }
  }, [projectId, workspaceId, canManage]);

  useEffect(() => { if (isOpen) void load(); }, [isOpen, load]);
  if (!isOpen) return null;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      notifySuccess(done);
      await load();
    } catch (e) {
      notifyError(e, 'Không thực hiện được. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const isMember = Boolean(team?.members.some(m => m.userId === currentUserId && m.status === 'ACTIVE'));
  const myPending = requests.find(r => r.userId === currentUserId && r.status === 'PENDING');
  const pending = requests.filter(r => r.status === 'PENDING');

  return (
    <Dialog title={`Thành viên dự án${projectTitle ? `: ${projectTitle}` : ''}`} label="Thành viên dự án" icon={Users} size="lg" onClose={onClose} closeLabel="Đóng thành viên dự án"
      toolbar={
        <div className="tabs" role="tablist">
          {(['TEAM', 'CONTRIBUTIONS'] as const).map(t => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} disabled={t === 'CONTRIBUTIONS' && !team} className="tab">
              {t === 'TEAM' ? 'Thành viên' : 'Đóng góp'}
            </button>
          ))}
        </div>
      }>
          {tab === 'TEAM' && (
            <>
              {team && !team.usesProjectRoles && (
                <Notice tone="info" action={wsMembers.length > 0 && (
                  <button type="button" onClick={() => setShowAllWorkspace((v) => !v)} className="btn btn-secondary btn-sm">
                    {showAllWorkspace ? 'Chỉ hiện người tham gia dự án' : `Xem cả không gian làm việc (${wsMembers.length})`}
                  </button>
                )}>
                  Danh sách này chỉ gồm người đã sửa, thẩm định hoặc dựng video cho dự án.
                </Notice>
              )}
              {team?.usesProjectRoles && team.missingRoles.length > 0 && (
                <Notice tone="warn">Cần thêm {team.missingRoles.map(r => roleName(r)).join(' và ')} trước khi nộp kịch bản.</Notice>
              )}
              {(() => {
                if (!team) return null;

                // For shared-workspace projects (usesProjectRoles === false), only show people
                // who actually contributed/interacted with this specific project (unless toggled).
                const contributorRows: (ProjectMember & { actionCount?: number })[] =
                  (contributions?.byMember ?? [])
                    .filter((c) => c.total > 0)
                    .map((c) => {
                      const wsMatch = wsMembers.find((w) => w.userId === c.actorId);
                      const evMatch = contributions?.events.find((ev) => ev.actorId === c.actorId);
                      const role = (
                        wsMatch?.role ||
                        (evMatch?.projectRole ? evMatch.projectRole.toUpperCase() : 'WRITER')
                      ) as ProjectMember['role'];
                      return {
                        userId: c.actorId,
                        name: c.actorName || wsMatch?.name || c.actorId,
                        role,
                        status: 'ACTIVE' as const,
                        actionCount: c.total,
                      };
                    });

                const displayedMembers: (ProjectMember & { actionCount?: number })[] =
                  team.usesProjectRoles
                    ? team.members
                    : team.members && team.members.length > 0
                    ? team.members
                    : showAllWorkspace
                    ? wsMembers
                    : contributorRows;

                if (displayedMembers.length === 0) {
                  return (
                    <Empty title="Chưa có ai sửa, thẩm định hoặc dựng video cho dự án này." />
                  );
                }

                return (
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Thành viên</th>
                          <th>Vai trò</th>
                          <th>{!team.usesProjectRoles && !showAllWorkspace ? 'Đóng góp' : 'Trạng thái'}</th>
                          {team.usesProjectRoles && canManage && <th />}
                        </tr>
                      </thead>
                      <tbody>
                        {displayedMembers.map(m => (
                          <tr key={m.userId}>
                            <td className="font-semibold text-slate-900">{m.name ?? m.userId}</td>
                            <td>{roleName(m.role)}</td>
                            <td>
                              {typeof m.actionCount === 'number'
                                ? `${m.actionCount} thao tác`
                                : m.status === 'ACTIVE'
                                ? 'Đang tham gia'
                                : 'Đã thu hồi'}
                            </td>
                            {team.usesProjectRoles && canManage && (
                              <td className="text-right">
                                {m.status === 'ACTIVE' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={async () => {
                                      const yes = await confirmAction({
                                        title: `Thu hồi "${m.name ?? m.userId}" (${roleName(m.role)}) khỏi dự án?`,
                                        message: 'Lịch sử đóng góp vẫn được giữ. Người này có thể xin tham gia lại với đúng vai trò này.',
                                        confirmLabel: 'Thu hồi', danger: true,
                                      });
                                      if (yes) void act(() => collabService.revoke(projectId, m.userId), `Đã thu hồi "${m.name ?? m.userId}" khỏi dự án.`);
                                    }}
                                    className="btn btn-danger btn-sm"
                                  >
                                    Thu hồi
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {!team && (
                <Notice tone="info">
                  {workspaceReadOnly
                    ? 'Bạn chưa thuộc dự án này. Không gian làm việc đang chỉ xem nên không thể xin tham gia.'
                    : 'Bạn chưa thuộc dự án này. Hãy xin tham gia, Trưởng nhóm sẽ duyệt yêu cầu.'}
                </Notice>
              )}
              {!workspaceReadOnly && team?.usesProjectRoles !== false && !isMember && (
                myPending
                  ? <Notice tone="info">Yêu cầu tham gia với vai trò {roleName(myPending.role)} đang chờ Trưởng nhóm duyệt.</Notice>
                  : (
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={busy} onClick={() => void act(() => collabService.requestJoin(projectId), canManage ? 'Bạn đã tham gia dự án.' : 'Đã gửi yêu cầu tham gia.')}
                        className="btn btn-primary">{canManage ? 'Tham gia dự án' : 'Xin tham gia'}</button>
                      <span className="text-[13px] text-slate-600">
                        Bạn tham gia với đúng vai trò của mình trong không gian làm việc.
                        {canManage ? ' Là Trưởng nhóm, bạn vẫn cần là thành viên dự án mới soạn, duyệt hay dựng được.' : ''}
                      </span>
                    </div>
                  )
              )}

              {canManage && leases.length > 0 && (
                <div className="space-y-2">
                  <h3 className="heading-section">Khóa chỉnh sửa đang giữ</h3>
                  {leases.map(l => {
                    // The back end names the resource SCRIPT_DRAFT or COMPOSITION; the URL uses script-draft or composition.
                    const type: LeaseType = l.resourceType.toUpperCase() === 'COMPOSITION' ? 'composition' : 'script-draft';
                    const what = type === 'composition' ? 'bản dựng video' : 'bản nháp kịch bản';
                    return (
                      <Notice key={l.resourceType} tone="warn" action={
                        <button type="button" disabled={busy} className="btn btn-danger btn-sm" onClick={async () => {
                          const yes = await confirmAction({
                            title: `Gỡ khóa ${what} của ${l.holderName ?? 'thành viên này'}?`,
                            message: 'Nếu người này vẫn đang mở trình chỉnh sửa, thay đổi chưa lưu của họ có thể không lưu được.',
                            confirmLabel: 'Gỡ khóa', danger: true,
                          });
                          if (yes) void act(() => collabService.releaseLease(projectId, type, true), 'Đã gỡ khóa chỉnh sửa.');
                        }}>Gỡ khóa</button>
                      }>
                        {l.holderName ?? 'Một thành viên'} đang giữ quyền chỉnh sửa {what}
                        {l.expiresAt ? ` (tự hết hạn lúc ${formatHour(l.expiresAt)} nếu họ rời đi)` : ''}.
                      </Notice>
                    );
                  })}
                </div>
              )}

              {canManage && pending.length > 0 && (
                <div className="space-y-2">
                  <h3 className="heading-section">Yêu cầu tham gia đang chờ</h3>
                  {pending.map(r => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                      <span>{r.userName ?? r.userId}: {roleName(r.role)}</span>
                      <span className="flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void act(() => collabService.rejectJoin(r.id), 'Đã từ chối yêu cầu tham gia.')} className="btn btn-danger btn-sm">Từ chối</button>
                        <button type="button" disabled={busy} onClick={() => void act(() => collabService.approveJoin(r.id), 'Đã duyệt yêu cầu tham gia.')} className="btn btn-primary btn-sm">Duyệt</button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'CONTRIBUTIONS' && contributions && (
            <>
              <p className="text-slate-600">Đóng góp chỉ dùng để ghi công và truy vết, không dùng để đánh giá thành viên.</p>
              <div className="overflow-x-auto">
              <table className="data-table">
                <thead><tr><th>Thành viên</th><th>Tổng</th><th>Chi tiết</th></tr></thead>
                <tbody>
                  {contributions.byMember.map(m => (
                    <tr key={m.actorId}>
                      <td className="font-semibold text-slate-900">{m.actorName ?? m.actorId}</td>
                      <td>{m.total}</td>
                      <td>{Object.entries(m.byType).map(([k, v]) => `${CONTRIBUTION_LABELS[k] ?? k}: ${v}`).join(' · ')}</td>
                    </tr>
                  ))}
                  {contributions.byMember.length === 0 && <tr><td colSpan={3}><Empty title="Chưa có đóng góp nào." className="py-4" /></td></tr>}
                </tbody>
              </table>
              </div>
              <ul className="space-y-1">
                {contributions.events.slice(0, 30).map(e => (
                  <li key={e.id} className="text-slate-700">{formatDateTime(e.occurredAt)} · {e.actorName ?? e.actorId} ({roleName(e.projectRole)}) · {CONTRIBUTION_LABELS[e.eventType] ?? e.eventType}</li>
                ))}
              </ul>
            </>
          )}
    </Dialog>
  );
};
