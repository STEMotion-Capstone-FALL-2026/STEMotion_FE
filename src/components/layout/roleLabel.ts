import { AppView } from '../../services';
import { ROLE_HINTS, roleName, type SeatRole } from '../../lib/roles';

const seat = (currentRole: AppView): SeatRole | null =>
  currentRole === 'writer' || currentRole === 'reviewer' || currentRole === 'producer' ? (currentRole.toUpperCase() as SeatRole) : null;

/** The working role as the shell shows it: "Writer · Trưởng nhóm". */
export const roleLabel = (accountRole: string, currentRole: AppView, isLeader: boolean): string => {
  if (accountRole === 'ADMIN') return roleName('ADMIN');
  const role = seat(currentRole);
  return [role ? roleName(role) : 'Chưa có vai trò', isLeader ? roleName('LEADER') : ''].filter(Boolean).join(' · ');
};

/** What that role does, in Vietnamese; empty when the person has none. */
export const roleHint = (accountRole: string, currentRole: AppView): string => {
  const role = seat(currentRole);
  return accountRole === 'ADMIN' || !role ? '' : ROLE_HINTS[role];
};
