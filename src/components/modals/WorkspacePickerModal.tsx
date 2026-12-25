import React from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import type { WorkspaceSummary } from '../../services/workspaceService';
import { roleName } from '../../lib/roles';
import { WORKSPACE_STATUS } from '../../lib/status';
import { Dialog } from '../ui/Dialog';
import { StatusBadge } from '../ui/StatusBadge';

/**
 * Shown after sign-in when the user belongs to several workspaces and has not
 * picked one on this device yet. Roles are per workspace, so each card says
 * what the user does there.
 */
export const WorkspacePickerModal: React.FC<{
  workspaces: WorkspaceSummary[];
  onPick: (workspaceId: string) => void;
}> = ({ workspaces, onPick }) => {
  // BR-NEW-D: an archived workspace is not offered first; if every one is archived, all are shown.
  const open = workspaces.filter((w) => w.status !== 'ARCHIVED');
  const shown = open.length > 0 ? open : workspaces;
  return (
    <Dialog title="Chọn không gian làm việc" icon={Building2} bodyClassName="space-y-2"
      description={`Bạn thuộc ${workspaces.length} không gian làm việc, mỗi nơi có thể một vai trò khác nhau. Đổi lại được ở menu bên trái.`}>
      {shown.map((w) => (
        <button key={w.id} type="button" onClick={() => onPick(w.id)}
          className="card-link">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 flex-1 break-words text-base font-semibold text-slate-900">{w.name}</span>
            {w.status && w.status !== 'ACTIVE' && <StatusBadge status={WORKSPACE_STATUS[w.status]} />}
            {w.isLeader && <span className="badge badge-warn"><ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" /> Trưởng nhóm</span>}
            {w.myRole && <span className="badge badge-brand">{roleName(w.myRole)}</span>}
          </span>
          <span className="mt-0.5 block text-[13px] text-slate-600">{[w.department, `${w.membersCount} thành viên`, `${w.activeProjects} dự án`].filter(Boolean).join(' · ')}</span>
        </button>
      ))}
    </Dialog>
  );
};
