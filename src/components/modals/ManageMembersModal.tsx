import React from 'react';
import { Building2, Users } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Select } from '../ui/Select';
import {
  useWorkspaceMembers,
  WorkspaceMembersBody,
  type WorkspaceItemSummary,
  type WorkspaceMembersProps,
} from '../views/Members/WorkspaceMembersView';

export type { WorkspaceItemSummary };

interface ManageMembersModalProps extends WorkspaceMembersProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Dialog wrapper around the workspace members management panel (kept for modal callers/tests).
 */
export const ManageMembersModal: React.FC<ManageMembersModalProps> = ({
  isOpen,
  onClose,
  ...rest
}) => {
  const state = useWorkspaceMembers({ ...rest, active: isOpen });
  if (!isOpen) return null;

  const { workspaceList, activeWorkspaceId, actionBusy, canManage, displayName, handleSwitchWorkspace } = state;

  return (
    <Dialog
      title={canManage ? 'Quản lý thành viên' : 'Thành viên'}
      label="Thành viên của không gian làm việc"
      icon={Users}
      size="lg"
      busy={actionBusy}
      onClose={onClose}
      closeLabel="Đóng danh sách thành viên"
      bodyClassName="space-y-5"
      description={
        canManage
          ? 'Bạn là Trưởng nhóm: thêm người bằng Gmail, tạm ngưng hoặc đưa ra khỏi không gian làm việc.'
          : 'Trưởng nhóm quản lý danh sách này.'
      }
      toolbar={
        workspaceList.length > 1 ? (
          <Select
            aria-label="Không gian làm việc đang xem"
            title="Chọn không gian khác thì cả ứng dụng cũng chuyển sang đó"
            value={activeWorkspaceId}
            disabled={actionBusy}
            onChange={(e) => handleSwitchWorkspace(e.target.value)}
            icon={<Building2 aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />}
          >
            {workspaceList.map((ws) => (
              <option key={ws.id} value={ws.id} data-hint={ws.department}>
                {ws.name}
              </option>
            ))}
          </Select>
        ) : (
          <p className="flex items-center gap-2 py-1 font-semibold text-slate-900">
            <Building2 aria-hidden="true" className="h-4 w-4 text-brand-600" />
            {displayName}
          </p>
        )
      }
    >
      <WorkspaceMembersBody state={state} />
    </Dialog>
  );
};
