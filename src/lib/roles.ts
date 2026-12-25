/** One name per role on every screen. The Vietnamese meaning is the second line of a dropdown and of the account menu. */
export const WORKSPACE_ROLES = ['WRITER', 'REVIEWER', 'PRODUCER'] as const;
export type SeatRole = (typeof WORKSPACE_ROLES)[number];

const NAMES: Record<string, string> = {
  WRITER: 'Writer', REVIEWER: 'Reviewer', PRODUCER: 'Producer', LEADER: 'Trưởng nhóm',
  ADMIN: 'Quản trị viên', USER: 'Thành viên', MEMBER: 'Thành viên',
};
export const ROLE_HINTS: Record<SeatRole, string> = {
  WRITER: 'Soạn kịch bản', REVIEWER: 'Thẩm định kịch bản và video', PRODUCER: 'Dựng video',
};

export const roleName = (role?: string | null): string => (role ? NAMES[role.toUpperCase()] ?? role : '');
