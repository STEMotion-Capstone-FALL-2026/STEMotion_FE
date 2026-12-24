import { AppView } from '../../services';

/** The working role as the shell shows it: "Writer (Biên kịch) • Trưởng nhóm" and the like. */
export const roleLabel = (accountRole: string, currentRole: AppView, isLeader: boolean) =>
  (accountRole === 'ADMIN'
    ? 'Quản trị viên'
    : currentRole === 'producer'
    ? 'Producer (Dựng video)'
    : currentRole === 'writer'
    ? 'Writer (Biên kịch)'
    : currentRole === 'reviewer'
    ? 'Reviewer (Thẩm định)'
    : 'Chưa có vai trò') + (accountRole !== 'ADMIN' && isLeader ? ' • Trưởng nhóm' : '');
