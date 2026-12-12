import React from 'react';
import { useDialog } from '../../hooks/useDialog';
import { Building2, Crown } from 'lucide-react';
import type { WorkspaceSummary } from '../../services/workspaceService';
import type { WorkspaceRole } from '../../types/stem';

const ROLE_LABELS: Record<WorkspaceRole, string> = {
  writer: 'Biên kịch',
  reviewer: 'Kiểm duyệt',
  producer: 'Sản xuất',
};

/**
 * Shown after sign-in when the user belongs to several workspaces and has not
 * picked one on this device yet. Roles are per workspace, so each card says
 * what the user does there.
 */
export const WorkspacePickerModal: React.FC<{
  workspaces: WorkspaceSummary[];
  onPick: (workspaceId: string) => void;
}> = ({ workspaces, onPick }) => {
  const dialog = useDialog(true, 'Chọn tổ chuyên môn để làm việc');
  // BR-NEW-D: an archived workspace is not offered first; if every one is archived, all are shown.
  const open = workspaces.filter((w) => w.status !== 'ARCHIVED');
  const shown = open.length > 0 ? open : workspaces;
  return (
  <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
    <div ref={dialog} className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-[13px]">
      <div>
        <h3 className="text-[15px] font-bold text-slate-900 flex items-center gap-1.5">
          <Building2 className="w-[18px] h-[18px] text-brand-600" />
          Chọn tổ chuyên môn để làm việc
        </h3>
        <p className="text-[13px] text-slate-500 mt-1">
          Bạn thuộc {workspaces.length} tổ. Quyền của bạn tính riêng theo từng tổ; có thể đổi tổ sau ở thanh trên cùng.
        </p>
      </div>
      <div className="space-y-2 max-h-[60vh] overflow-y-auto">
        {shown.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => onPick(w.id)}
            className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-brand-400 hover:bg-brand-50/40 transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 text-[15px]">{w.name}</span>
              <span className="flex items-center gap-1">
                {w.status && w.status !== 'ACTIVE' && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                    {w.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Tạm ngưng'}
                  </span>
                )}
                {w.isLeader && (
                  <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                    <Crown className="w-3.5 h-3.5" /> Trưởng nhóm
                  </span>
                )}
                {w.myRole && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                    {ROLE_LABELS[w.myRole] ?? w.myRole}
                  </span>
                )}
              </span>
            </div>
            <div className="text-[13px] text-slate-500 mt-0.5">
              {w.department || 'Chưa ghi bộ môn'} · {w.membersCount} thành viên · {w.activeProjects} dự án
            </div>
          </button>
        ))}
      </div>
    </div>
  </div>
  );
};
