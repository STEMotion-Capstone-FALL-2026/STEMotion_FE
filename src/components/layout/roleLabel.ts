import { AppView } from '../../services';

/** The working role as the shell shows it: "Writer (Biên kịch) • Trưởng nhóm" and the like. */
export const roleLabel = (accountRole: string, currentRole: AppView, isLeader: boolean) =>
  (accountRole === 'ADMIN'
    ? 'Admin (Quản trị)'
    : currentRole === 'producer'
    ? 'Producer (Dựng Video)'
    : currentRole === 'writer'
    ? 'Writer (Biên kịch)'
    : currentRole === 'reviewer'
    ? 'Reviewer (Thẩm định)'
    : 'User (Chưa có vai trò workspace)') + (accountRole !== 'ADMIN' && isLeader ? ' • Trưởng nhóm' : '');
