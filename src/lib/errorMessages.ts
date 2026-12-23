import { getSceneTypeLabel } from './sceneTypeLabels';

/** True when a text already contains Vietnamese diacritics. */
export function hasVietnameseChars(text?: string | null): boolean {
  return Boolean(text && /[À-ỹđĐ]/.test(text));
}

const ROLE_VI: Record<string, string> = {
  WRITER: 'Biên kịch',
  REVIEWER: 'Người duyệt',
  PRODUCER: 'Người sản xuất',
  ADMIN: 'Quản trị viên',
  LEADER: 'Trưởng nhóm',
};

const SCRIPT_STATUS_VI: Record<string, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Đang chờ duyệt',
  PENDING_REVIEW: 'Đang chờ duyệt',
  CHANGES_REQUESTED: 'Cần chỉnh sửa',
  APPROVED: 'Đã duyệt',
  ARCHIVED: 'Đã lưu trữ',
  PUBLISHED: 'Đã xuất bản',
};

const CLIP_STATUS_VI: Record<string, string> = {
  DRAFT: 'Đang dựng',
  NOT_STARTED: 'Chưa dựng',
  RENDERING: 'Đang kết xuất',
  IN_REVIEW: 'Đang chờ duyệt',
  IN_QA: 'Đang chờ duyệt',
  PENDING_REVIEW: 'Đang chờ duyệt',
  CHANGES_REQUESTED: 'Cần chỉnh sửa',
  APPROVED: 'Đã duyệt',
  PUBLISHED: 'Đã xuất bản',
  WITHDRAWN: 'Đã gỡ xuất bản',
  ARCHIVED: 'Đã lưu trữ',
};

const WORKSPACE_STATUS_VI: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Tạm ngưng',
  ARCHIVED: 'Đã lưu trữ',
};

const RESOURCE_VI: Record<string, string> = {
  User: 'người dùng',
  Workspace: 'không gian làm việc',
  WorkspaceMember: 'thành viên không gian làm việc',
  Script: 'kịch bản',
  ClipProject: 'dự án video',
  ScriptVersion: 'phiên bản kịch bản',
  'ScriptVersion for project': 'phiên bản kịch bản của dự án',
  Scene: 'phân cảnh',
  RenderJob: 'tác vụ kết xuất video',
  FeedbackComment: 'góp ý kiểm duyệt',
  Project: 'dự án',
  Proposal: 'đề xuất dự án',
  JoinRequest: 'yêu cầu tham gia dự án',
  ProjectMember: 'thành viên dự án',
  RemotionTemplate: 'mẫu phân cảnh',
  AiRequest: 'gợi ý AI',
  Whitelist: 'danh sách Google được phép',
  'STEM brief': 'hồ sơ STEM',
  'Library item': 'học liệu trong thư viện',
};

const VALIDATION_FIELD_VI: Record<string, string> = {
  topic: 'Chủ đề bài học',
  subject: 'Môn học',
  gradeLevel: 'Khối lớp',
  action: 'Thao tác AI',
  scriptText: 'Nội dung kịch bản',
  fullName: 'Họ và tên',
  username: 'Tên đăng nhập',
  email: 'Email',
  password: 'Mật khẩu',
  credential: 'Thông tin xác thực Google',
  currentPassword: 'Mật khẩu hiện tại',
  newPassword: 'Mật khẩu mới',
  baseRevision: 'Phiên bản dữ liệu',
  jobId: 'Mã tác vụ kết xuất',
  title: 'Tiêu đề',
  name: 'Tên',
  content: 'Nội dung',
  type: 'Loại phân cảnh',
  durationInFrames: 'Thời lượng phân cảnh',
  leaderUserId: 'Trưởng nhóm',
  status: 'Trạng thái',
  userId: 'Người dùng',
  role: 'Vai trò',
  scenes: 'Danh sách phân cảnh',
  narrativeBrief: 'Mô tả kịch bản',
  approach: 'Hướng dẫn dắt bài học',
  reason: 'Lý do',
  note: 'Ghi chú',
};

function translateRoleList(raw: string): string {
  return raw
    .replace(/[\[\]]/g, '')
    .split(',')
    .map((part) => {
      const key = part.trim().toUpperCase();
      return ROLE_VI[key] || part.trim();
    })
    .filter(Boolean)
    .join(', ');
}

function translateStatus(raw: string, map: Record<string, string>): string {
  const key = raw.trim().toUpperCase();
  return map[key] || raw.trim();
}

/**
 * Thông báo tiếng Việt theo mã lỗi nghiệp vụ / hệ thống chuẩn của Backend.
 * Các mã tổng quát (BAD_REQUEST, CONFLICT, FORBIDDEN, RESOURCE_NOT_FOUND, STEM_INVALID_FIELD...)
 * sẽ ưu tiên dịch theo nội dung thông báo cụ thể trước rồi mới rơi về mã tổng quát.
 */
export const ERROR_CODE_MESSAGES: Record<string, string> = {
  // Business rules (Workspace / Review / Withdrawal)
  ROLE_LOCKED:
    'Vai trò được cố định từ lúc vào không gian làm việc và không thể thay đổi; vai trò trong dự án luôn trùng vai trò này.',
  ROLE_HISTORY_CONFLICT:
    'Người này đã có hoạt động trong không gian làm việc với một vai trò khác, nên chỉ có thể được thêm lại với đúng vai trò đó.',
  SELF_REVIEW_FORBIDDEN:
    'Bạn đã tham gia soạn hoặc dựng nội dung này nên không thể tự duyệt. Một người duyệt khác cần ra quyết định.',
  PROJECT_BUSY: 'Dự án đang được xử lý bởi một thao tác khác. Vui lòng tải lại và thử lại.',
  WORKSPACE_READ_ONLY:
    'Không gian làm việc này đang tạm ngưng hoặc đã lưu trữ: chỉ xem được, không thay đổi được. Liên hệ Admin để kích hoạt lại.',
  WORKSPACE_RENDER_RUNNING:
    'Không gian làm việc đang có video được render. Hãy chờ render xong hoặc huỷ render trước khi tạm ngưng hay lưu trữ.',
  WORKSPACE_STATUS_REASON_REQUIRED: 'Cần nhập lý do cho thay đổi trạng thái này.',
  WORKSPACE_TRANSITION_NOT_ALLOWED:
    'Không thể chuyển sang trạng thái này. Được phép: Hoạt động ⇄ Tạm ngưng, Hoạt động/Tạm ngưng → Lưu trữ, Lưu trữ → Hoạt động.',
  PROJECT_WITHDRAWN:
    'Clip đã bị gỡ xuất bản: không render, duyệt hay xuất bản lại được. Muốn sửa, hãy lưu trữ dự án này và tạo dự án mới.',
  PROJECT_NOT_PUBLISHED: 'Chỉ gỡ được clip đang ở trạng thái đã xuất bản.',
  PROJECT_NOT_WITHDRAWN: 'Chỉ áp dụng được cho clip đang ở trạng thái đã gỡ xuất bản.',
  WITHDRAW_REASON_REQUIRED: 'Cần nhập lý do gỡ xuất bản (tối đa 2000 ký tự).',

  // Curriculum requirement of a project
  CURRICULUM_REQUIRED:
    'Cần chọn một yêu cầu cần đạt trong chương trình 2018. Nếu đây là đề xuất cũ chưa có, hãy từ chối và nhờ người viết đề xuất lại.',
  CURRICULUM_UNKNOWN: 'Yêu cầu cần đạt này không có trong chương trình 2018. Hãy tìm và chọn lại.',
  CURRICULUM_LOCKED: 'Lớp và môn theo yêu cầu cần đạt của dự án nên không đổi được.',

  // Auth & Access
  PASSWORD_CHANGE_REQUIRED: 'Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng hệ thống.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  ENDPOINT_NOT_FOUND: 'Không tìm thấy đường dẫn chức năng yêu cầu trên máy chủ.',
  METHOD_NOT_ALLOWED: 'Phương thức gửi yêu cầu không được máy chủ hỗ trợ.',
  UNSUPPORTED_MEDIA_TYPE: 'Định dạng dữ liệu gửi lên không được hỗ trợ.',
  INTERNAL_ERROR: 'Máy chủ đang gặp sự cố ngoài dự kiến. Vui lòng thử lại sau ít phút.',

  // Collaboration / Proposals / Edit Leases
  PROJECT_USES_WORKSPACE_ROLES:
    'Dự án này sử dụng trực tiếp vai trò của không gian làm việc và không cần phân công lại.',
  ALREADY_PROJECT_MEMBER: 'Bạn đã là thành viên của dự án này rồi.',
  JOIN_REQUEST_PENDING: 'Yêu cầu tham gia của bạn đang chờ Trưởng nhóm phê duyệt.',
  PROPOSAL_ALREADY_DECIDED: 'Đề xuất dự án này đã được xử lý trước đó. Vui lòng tải lại danh sách.',
  JOIN_REQUEST_ALREADY_DECIDED: 'Yêu cầu tham gia này đã được xử lý trước đó. Vui lòng tải lại danh sách.',
  PROJECT_ROLES_MISSING:
    'Dự án cần có đủ thành viên đang hoạt động cho các vai trò bắt buộc trước khi gửi duyệt kịch bản.',
  EDIT_LEASE_REQUIRED: 'Bạn cần bắt đầu phiên chỉnh sửa trước khi lưu thay đổi.',

  // Production / Render / TTS / Visual Theme
  INVALID_VISUAL_THEME: 'Phong cách hiển thị (Theme) đã chọn không hợp lệ.',
  TTS_EMPTY: 'Máy chủ giọng đọc không trả về dữ liệu âm thanh. Vui lòng thử lại.',
  SYNC_INVALID_RESPONSE: 'Máy chủ không trả về được thời lượng phân cảnh. Vui lòng thử lại.',
  RENDER_COMPUTE_FAILED: 'Xử lý âm thanh hoặc đồng bộ thời lượng thất bại. Vui lòng thử lại sau.',
  RENDER_NOT_CONFIGURED: 'Dịch vụ kết xuất video chưa được cấu hình trên hệ thống. Vui lòng liên hệ Quản trị viên.',
  RENDER_EMPTY_RESPONSE: 'Dịch vụ kết xuất video phản hồi trống. Vui lòng thử lại sau.',
  RENDER_ENQUEUE_FAILED: 'Không kết nối được tới dịch vụ kết xuất video. Vui lòng thử lại sau.',

  // Publish & YouTube OAuth
  PUBLISH_TARGET_UNAVAILABLE: 'Chức năng đăng lên YouTube chưa được cấu hình trên hệ thống.',
  YOUTUBE_NOT_CONNECTED: 'Không gian làm việc chưa kết nối kênh YouTube. Hãy kết nối kênh trước khi đăng.',
  RENDERED_VIDEO_UNAVAILABLE: 'Không đọc được video từ máy render (máy render có thể đang tắt), nên clip chưa đăng. Hãy bật máy render rồi bấm đăng lại.',
  MISSING_CODE: 'Thiếu mã xác thực từ Google/YouTube. Vui lòng thử kết nối lại.',
  TOKEN_EXCHANGE_FAILED: 'Không thể hoàn tất xác thực kênh YouTube. Vui lòng thử kết nối lại.',
  MISSING_REFRESH_TOKEN:
    'Google chưa cấp quyền duy trì kết nối cho kênh YouTube. Hãy gỡ quyền ứng dụng cũ và kết nối lại.',
  INVALID_STATE: 'Phiên kết nối YouTube không hợp lệ. Vui lòng thực hiện kết nối lại từ đầu.',
  STATE_EXPIRED: 'Phiên kết nối YouTube đã hết hạn. Vui lòng thực hiện kết nối lại.',

  // AI Services
  AI_NOT_CONFIGURED: 'Dịch vụ trợ lý AI chưa được cấu hình trên hệ thống. Vui lòng liên hệ Quản trị viên.',
  AI_SERVICE_UNAVAILABLE: 'Dịch vụ AI tạm thời không phản hồi. Vui lòng thử lại sau ít phút.',
  AI_INVALID_RESPONSE: 'Dịch vụ AI trả về dữ liệu không hợp lệ. Vui lòng thử lại.',
  AI_INVALID_OUTPUT: 'Gợi ý từ AI chưa đạt yêu cầu. Bạn có thể thử lại hoặc tiếp tục chỉnh sửa thủ công.',
  AI_EMPTY_RESPONSE: 'Dịch vụ AI không trả về nội dung. Vui lòng thử lại.',
  AI_INVALID_JSON: 'Dịch vụ AI trả về định dạng chưa hợp lệ. Vui lòng thử lại.',
  AI_CALL_FAILED: 'Không thể gọi dịch vụ AI lúc này. Vui lòng thử lại sau ít phút.',
  AI_INTERRUPTED: 'Yêu cầu tới dịch vụ AI bị gián đoạn. Vui lòng thử lại.',
  AI_ALIGNMENT_NOT_CONFIGURED: 'Dịch vụ căn khớp phụ đề tự động chưa được cấu hình trên hệ thống.',
  AI_ALIGNMENT_FAILED: 'Không thể căn khớp phụ đề với âm thanh. Vui lòng kiểm tra lời thoại và thử lại.',

  // STEM domain
  STEM_VALIDATION_FAILED: 'Hồ sơ STEM chưa đủ điều kiện để gửi duyệt.',
  STEM_RUBRIC_REQUIRED: 'Chế độ Bắt buộc yêu cầu thẩm định Rubric STEM đầy đủ trước khi duyệt.',
  STEM_IMMUTABLE: 'Hồ sơ STEM đã gửi duyệt nên không thể chỉnh sửa nữa.',
  STEM_IDEMPOTENCY_CONFLICT: 'Yêu cầu này đã được gửi trước đó với nội dung khác. Vui lòng tải lại trang.',
  STEM_RATE_LIMIT: 'Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.',
  STEM_FINGERPRINT_STALE: 'Nội dung đã thay đổi so với bản đang kiểm duyệt. Vui lòng tải lại bản mới nhất.',
  STEM_STALE_TARGET: 'Dữ liệu STEM vừa được cập nhật ở nơi khác. Vui lòng tải lại bản mới nhất.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.',
};

/**
 * Các mã lỗi có thông báo cố định ưu tiên cao hơn raw message từ BE
 * (nhưng vẫn chừa ngoại lệ cho EDIT_LEASE_HELD để giữ tên người đang sửa, và các mã chung).
 */
const CODE_OVERRIDES_MESSAGE = new Set<string>([
  'CURRICULUM_REQUIRED',
  'CURRICULUM_UNKNOWN',
  'CURRICULUM_LOCKED',
  'ROLE_LOCKED',
  'ROLE_HISTORY_CONFLICT',
  'SELF_REVIEW_FORBIDDEN',
  'PROJECT_BUSY',
  'WORKSPACE_READ_ONLY',
  'WORKSPACE_RENDER_RUNNING',
  'WORKSPACE_STATUS_REASON_REQUIRED',
  'WORKSPACE_TRANSITION_NOT_ALLOWED',
  'PROJECT_WITHDRAWN',
  'PROJECT_NOT_PUBLISHED',
  'PROJECT_NOT_WITHDRAWN',
  'WITHDRAW_REASON_REQUIRED',
  'PASSWORD_CHANGE_REQUIRED',
  'PROJECT_USES_WORKSPACE_ROLES',
  'ALREADY_PROJECT_MEMBER',
  'JOIN_REQUEST_PENDING',
  'PROPOSAL_ALREADY_DECIDED',
  'JOIN_REQUEST_ALREADY_DECIDED',
  'RENDER_NOT_CONFIGURED',
  'RENDER_EMPTY_RESPONSE',
  'RENDER_ENQUEUE_FAILED',
  'RENDER_COMPUTE_FAILED',
  'TTS_EMPTY',
  'SYNC_INVALID_RESPONSE',
  'PUBLISH_TARGET_UNAVAILABLE',
  'YOUTUBE_NOT_CONNECTED',
  'RENDERED_VIDEO_UNAVAILABLE',
  'AI_NOT_CONFIGURED',
  'AI_SERVICE_UNAVAILABLE',
  'AI_INVALID_RESPONSE',
  'AI_INVALID_OUTPUT',
  'AI_EMPTY_RESPONSE',
  'AI_INVALID_JSON',
  'AI_CALL_FAILED',
  'AI_INTERRUPTED',
  'AI_ALIGNMENT_NOT_CONFIGURED',
  'AI_ALIGNMENT_FAILED',
  'STEM_IMMUTABLE',
  'STEM_IDEMPOTENCY_CONFLICT',
  'STEM_RATE_LIMIT',
  'STEM_RUBRIC_REQUIRED',
  'STEM_VALIDATION_FAILED',
  'STEM_FINGERPRINT_STALE',
]);

/** Exact English messages returned by STEMotion_BE -> clear Vietnamese for end users. */
const EXACT_BE_MESSAGES: Record<string, string> = {
  // Network / fetch errors
  'Failed to fetch': 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau ít phút.',
  'Load failed': 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau ít phút.',
  'NetworkError when attempting to fetch resource.':
    'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau ít phút.',
  'API Request Failed': 'Yêu cầu tới máy chủ thất bại. Vui lòng thử lại.',
  'An unexpected error occurred': 'Máy chủ đang gặp sự cố ngoài dự kiến. Vui lòng thử lại sau ít phút.',
  'Authentication required': 'Bạn cần đăng nhập để thực hiện thao tác này.',
  'Authenticated user required': 'Bạn cần đăng nhập để thực hiện thao tác này.',
  'You do not have permission to perform this action': 'Bạn không có quyền thực hiện thao tác này.',
  'No endpoint matches this request': 'Không tìm thấy đường dẫn chức năng yêu cầu trên máy chủ.',
  'Request body is missing or not valid JSON': 'Dữ liệu gửi lên không đúng định dạng. Vui lòng kiểm tra lại.',
  'page must be 0 or more': 'Số trang phải lớn hơn hoặc bằng 0.',
  'size must be between 1 and 100': 'Số mục trên mỗi trang phải từ 1 đến 100.',

  // Auth & Password
  'Current password does not match': 'Mật khẩu hiện tại không chính xác.',
  'New password must be different from the current password': 'Mật khẩu mới phải khác với mật khẩu hiện tại.',
  'Public registration is disabled. Contact an administrator for an account':
    'Chức năng tự đăng ký đang tắt. Vui lòng liên hệ Quản trị viên để được cấp tài khoản.',
  'Password change is required before accessing other resources':
    'Bạn cần đổi mật khẩu lần đầu trước khi sử dụng hệ thống.',

  // Access control
  'Requires workspace leader or system administrator access':
    'Chỉ Trưởng nhóm hoặc Quản trị viên hệ thống mới có quyền thực hiện thao tác này.',
  'You do not have access to this workspace': 'Bạn không có quyền truy cập vào không gian làm việc này.',
  'Only members of this project can open it; ask to join the project':
    'Chỉ thành viên của dự án mới có thể mở. Hãy gửi yêu cầu tham gia dự án trước.',
  'You do not have the required role in this project':
    'Vai trò của bạn trong dự án không có quyền thực hiện thao tác này.',
  'You do not have the required role in this workspace':
    'Vai trò của bạn trong không gian làm việc không có quyền thực hiện thao tác này.',
  'Requires WRITER or PRODUCER membership in a workspace, or ADMIN role':
    'Chỉ Biên kịch, Người sản xuất hoặc Quản trị viên mới có quyền thực hiện thao tác này.',
  'Active user required for STEM': 'Tài khoản của bạn cần ở trạng thái đang hoạt động để thao tác với hồ sơ STEM.',
  'An Admin approves only as a Reviewer of this project (D-ADM)':
    'Quản trị viên chỉ được phê duyệt khi có vai trò Người duyệt (Reviewer) trong dự án này.',
  'Only a system administrator can change a member\'s status or leader designation':
    'Chỉ Quản trị viên hệ thống mới được thay đổi trạng thái hoặc quyền Trưởng nhóm.',
  'Your own request to join is decided by an Admin, not by yourself':
    'Yêu cầu tham gia của chính bạn do Quản trị viên duyệt, bạn không tự duyệt được.',
  'A workspace has exactly one Leader, given by leaderUserId; no other member may be marked as Leader':
    'Mỗi không gian làm việc chỉ có đúng 1 Trưởng nhóm (người được chọn ở ô Trưởng nhóm).',
  'Only an active member can be the Leader of the workspace':
    'Chỉ thành viên đang hoạt động (ACTIVE) mới có thể làm Trưởng nhóm.',
  'The dashboard is for workspace Leaders': 'Bảng điều phối chỉ dành cho Trưởng nhóm không gian làm việc.',
  'Only an Admin manages AI settings': 'Chỉ Quản trị viên mới được thay đổi cài đặt AI.',
  'Allow at least one AI provider': 'Cần bật ít nhất một nhà cung cấp AI.',
  'Only Admin assigns STEM framework': 'Chỉ Quản trị viên mới có quyền gán chính sách STEM cho không gian làm việc.',
  'Admin framework view required': 'Chỉ Quản trị viên mới có quyền xem khung cấu hình STEM hệ thống.',
  'Only System Admin can import STEM catalog': 'Chỉ Quản trị viên hệ thống mới có quyền nhập danh mục STEM.',

  // Workspace & Members
  'This user is already a member of this workspace': 'Người dùng này đã là thành viên của không gian làm việc.',
  'Every member needs a role': 'Mỗi thành viên cần được chọn một vai trò.',
  'Cannot remove or deactivate the last active leader of the workspace':
    'Không thể xóa hoặc vô hiệu hóa Trưởng nhóm đang hoạt động cuối cùng của không gian làm việc.',
  'Cannot delete the last active leader of the workspace':
    'Không thể xóa Trưởng nhóm đang hoạt động cuối cùng của không gian làm việc.',
  'You are not a member of this workspace': 'Bạn không phải là thành viên của không gian làm việc này.',
  'Joining a project needs an active seat in its workspace; the project role is the workspace role':
    'Để tham gia dự án, bạn cần đang hoạt động trong không gian làm việc chứa dự án này.',

  // Collaboration / Lease
  'A rejection needs a reason': 'Vui lòng nhập lý do khi từ chối.',
  'Lease type must be script-draft or composition': 'Loại phiên chỉnh sửa không hợp lệ.',
  'Only the editor holding the lease can release it':
    'Chỉ người đang giữ quyền chỉnh sửa mới có thể kết thúc phiên chỉnh sửa.',
  'Someone else has just started editing; try again':
    'Có thành viên khác vừa bắt đầu chỉnh sửa dự án này. Vui lòng thử lại sau.',
  'Start editing first: this project needs the edit lease before saving':
    'Bạn cần bắt đầu phiên chỉnh sửa trước khi lưu thay đổi.',

  // Script & Scene
  'baseRevision is required to save a draft': 'Thiếu mã phiên bản bản nháp. Vui lòng tải lại trang rồi lưu lại.',
  'Only a draft or returned script can be edited; submitted versions are immutable':
    'Chỉ có thể chỉnh sửa kịch bản ở trạng thái Bản nháp hoặc Cần chỉnh sửa.',
  'A script needs at least one scene before it can be reviewed':
    'Kịch bản cần có ít nhất 1 phân cảnh trước khi gửi duyệt.',
  'changeTarget only allowed on request-changes':
    'Chỉ được chọn phạm vi yêu cầu sửa khi trả bài về để chỉnh sửa.',
  'STEM is disabled': 'Tính năng kiểm định STEM hiện đang tắt ở không gian làm việc này.',
  'Assessment is not accepted on request-changes': 'Không thể gửi phiếu chấm duyệt đạt khi đang yêu cầu chỉnh sửa.',
  'Duplicate scene ID in draft': 'Danh sách phân cảnh bị trùng mã định danh. Vui lòng tải lại bản nháp.',
  'Scene ID does not belong to the current script version; reload the draft':
    'Có phân cảnh không thuộc phiên bản kịch bản hiện tại. Vui lòng tải lại bản nháp.',
  'Scene IDs are required when adding or removing scenes':
    'Thiếu mã định danh phân cảnh khi thêm hoặc xóa. Vui lòng tải lại trang.',
  'Scene occurs more than once in draft': 'Có phân cảnh xuất hiện trùng lặp trong bản nháp. Vui lòng tải lại.',
  'Cannot delete a scene with feedback; review history must be preserved':
    'Không thể xóa phân cảnh đã có góp ý của Reviewer để giữ lịch sử thẩm định.',
  'Only the project owner can submit this script for review':
    'Chỉ tác giả (Biên kịch) của dự án mới có thể gửi duyệt kịch bản này.',
  'The script entered review while measuring audio; reload before syncing':
    'Kịch bản vừa được gửi duyệt trong lúc đo âm thanh. Vui lòng tải lại trang.',
  'The current script version changed; reload before syncing':
    'Phiên bản kịch bản vừa thay đổi. Vui lòng tải lại trang trước khi đồng bộ.',
  'The script version changed while measuring audio; reload before syncing':
    'Phiên bản kịch bản đã thay đổi trong lúc đo âm thanh. Vui lòng tải lại trang trước khi đồng bộ.',
  'Cancel the running render before archiving this project':
    'Vui lòng hủy tác vụ kết xuất video đang chạy trước khi lưu trữ dự án.',
  'An archived project cannot be changed': 'Dự án đã được lưu trữ nên không thể thay đổi.',
  'Scene type is required': 'Mỗi phân cảnh cần chọn một loại mẫu (template).',
  'visualPlan requires ILLUSTRATED_EXPLAINER':
    'Kế hoạch hình ảnh minh họa chỉ áp dụng cho mẫu Hoạt họa Khái niệm.',

  // Review & QA
  'Only the author of a note can delete it': 'Chỉ người viết góp ý mới có quyền xóa góp ý này.',
  'Send-back accepts note only': 'Thao tác trả về sản xuất chỉ cần nhập ghi chú lý do.',
  'timestampSec cannot be negative': 'Mốc thời gian bình luận không được nhỏ hơn 0.',
  'The scene does not belong to this project': 'Phân cảnh được chọn không thuộc dự án này.',
  'A comment requires a scene or a timestamp': 'Góp ý cần gắn với một phân cảnh hoặc một mốc thời gian video.',
  'Only a project with an approved script can be sent for clip review':
    'Chỉ dự án đã được duyệt kịch bản mới có thể gửi duyệt video.',
  'A reply is not resolved on its own; resolve the note it answers':
    'Không thể đánh dấu đã xử lý cho phản hồi phụ; hãy đánh dấu ở góp ý chính.',

  // Production / Composition / Narration / Render / Publish
  'The project is archived': 'Dự án đã được lưu trữ nên không thể chỉnh sửa.',
  'A render is running; edit the composition after it finishes':
    'Video đang trong quá trình kết xuất. Vui lòng chờ hoàn tất rồi mới chỉnh sửa bản dựng.',
  'The clip is in review; it can change after the reviewer sends it back to production':
    'Video đang chờ kiểm duyệt; chỉ có thể chỉnh sửa nếu Người duyệt trả về sản xuất.',
  'The clip is approved; its composition is final': 'Video đã được phê duyệt chốt, không thể chỉnh sửa bản dựng nữa.',
  'The clip was withdrawn; archive this project and start a new one to fix it':
    'Video đã bị gỡ xuất bản. Hãy lưu trữ dự án này và tạo dự án mới để chỉnh sửa.',
  'The composition was just saved elsewhere; try again':
    'Bản dựng vừa được lưu ở một nơi khác. Vui lòng tải lại và thử lại.',
  'The script approval changed while measuring audio; reload before syncing':
    'Trạng thái duyệt kịch bản vừa thay đổi trong lúc đo âm thanh. Vui lòng tải lại.',
  'Give the text to read or a scene with narration': 'Vui lòng nhập lời thoại thuyết minh hoặc chọn phân cảnh có lời thoại.',
  'A preview reads at most 1500 characters; preview one scene at a time':
    'Nghe thử giọng đọc chỉ hỗ trợ tối đa 1.500 ký tự mỗi lần. Hãy nghe thử từng phân cảnh.',
  'baseRevision is required to sync a production composition':
    'Thiếu mã phiên bản bản dựng. Vui lòng tải lại trang rồi đồng bộ lại.',
  'The script is in review; sync durations on the draft or after approval':
    'Kịch bản đang chờ duyệt. Chỉ có thể đồng bộ thời lượng ở bản nháp hoặc sau khi kịch bản được duyệt.',
  'The script has no narrated scenes to time':
    'Kịch bản chưa có phân cảnh nào có lời thoại để đồng bộ thời lượng.',
  'The approved script has no scenes to render': 'Kịch bản chưa có phân cảnh nào để kết xuất video.',
  'A completed render must include its video URL': 'Tác vụ kết xuất hoàn tất bị thiếu đường dẫn video.',
  'Only a failed job can be retried': 'Chỉ có thể thử lại các tác vụ kết xuất đã thất bại.',
  'A completed render cannot be cancelled': 'Không thể hủy tác vụ kết xuất đã hoàn thành.',
  'Only a completed render with a video URL creates a Clip':
    'Chỉ video đã kết xuất hoàn tất mới có thể dùng để kiểm duyệt hoặc xuất bản.',
  'The clip is already published': 'Video này đã được xuất bản rồi.',
  'A render is already running for this project': 'Dự án này đang có một tác vụ kết xuất video đang chạy.',
  'No completed Clip matches the current script version and video URL':
    'Không tìm thấy bản kết xuất video khớp với phiên bản kịch bản hiện tại. Hãy kết xuất lại video.',
  'Multiple Clip artifacts match this video; select an artifact explicitly':
    'Có nhiều bản kết xuất trùng khớp. Vui lòng tải lại và chọn lại bản video cần dùng.',
  'The project has no rendered video to publish': 'Dự án chưa có video đã kết xuất để xuất bản.',
  'This project already has an INTERNAL_LIBRARY publication':
    'Video này đã được xuất bản lên Kho học liệu nội bộ rồi.',
  'A publication for this project and platform already exists':
    'Dự án này đã được xuất bản lên nền tảng này rồi.',
  'An LMS embed requires a public HTTPS video URL':
    'Mã nhúng LMS yêu cầu đường dẫn video công khai sử dụng giao thức HTTPS.',
  'Unknown template subject': 'Môn học của mẫu phân cảnh không hợp lệ.',
  'slots must be a JSON object': 'Cấu hình mặc định (slots) của mẫu phải là định dạng JSON hợp lệ.',
  'recommendedSubjects must be StemSubject names, e.g. Math, Physics':
    'Danh sách môn học gợi ý không hợp lệ.',
  'assetPack must contain a pinned semantic version': 'Gói tài nguyên (assetPack) cần có mã phiên bản hợp lệ.',

  // AI
  'Invalid STEM topic': 'Chủ đề chưa phù hợp với nội dung giáo dục STEM. Vui lòng nhập chủ đề STEM cụ thể hơn.',
  'Choose ACCEPTED or IGNORED': 'Vui lòng chọn Chấp nhận hoặc Bỏ qua gợi ý AI.',
  'Only the requester or admin can decide this suggestion':
    'Chỉ người tạo yêu cầu hoặc Quản trị viên mới có quyền xác nhận gợi ý AI này.',
  'Only successful suggestions can be decided': 'Chỉ có thể xác nhận các gợi ý AI đã tạo thành công.',
  'Suggestion already has a decision': 'Gợi ý AI này đã được xử lý trước đó.',
  'Unreadable AI request context': 'Không đọc được ngữ cảnh yêu cầu AI. Vui lòng tạo gợi ý mới.',
  'Video storyboard suggestions are disabled; configure and enable the integration first':
    'Tính năng gợi ý phân cảnh bằng AI đang tắt. Vui lòng bật trong cài đặt hệ thống.',
  'The script version changed; reload the source before requesting a storyboard':
    'Phiên bản kịch bản vừa thay đổi. Vui lòng tải lại trước khi gọi gợi ý AI.',
  'Storyboard suggestions require 1–100 source scenes':
    'Gợi ý dựng hình yêu cầu kịch bản có từ 1 đến 100 phân cảnh.',
  'The script exceeds the storyboard suggestion size limit':
    'Kịch bản vượt quá giới hạn độ dài để AI gợi ý dựng hình.',
  'AI storyboard does not match the source scenes': 'Kết quả AI không khớp danh sách phân cảnh hiện tại. Vui lòng thử lại.',
  'AI storyboard changed scene identity or order': 'Kết quả AI làm lệch thứ tự phân cảnh. Vui lòng thử lại.',
  'AI storyboard has invalid field types': 'Kết quả AI trả về sai kiểu dữ liệu. Vui lòng thử lại.',
  'AI storyboard has invalid review warnings': 'Kết quả AI trả về cảnh báo không hợp lệ. Vui lòng thử lại.',
  'Grounded target changed; reload and request a new suggestion':
    'Nội dung hồ sơ hoặc kịch bản vừa thay đổi. Vui lòng tải lại rồi gọi lại trợ lý AI.',
  'Grounding requires an editable current draft':
    'Chỉ có thể dùng AI gắn chuẩn STEM khi kịch bản đang ở bản nháp có thể chỉnh sửa.',
  'Create a draft STEM brief before grounded AI':
    'Hãy khởi tạo bản nháp Hồ sơ STEM trước khi dùng trợ lý AI gắn chuẩn STEM.',
  'Client grounding is not accepted; use the project grounded route':
    'Yêu cầu AI gắn chuẩn STEM cần thực hiện trực tiếp trong dự án.',

  // STEM domain — exact messages (including user's screenshot!)
  'Policy is not assigned':
    'Chính sách STEM đã chọn chưa được gán cho nhóm làm việc (Workspace) này. Vui lòng nhờ Quản trị viên gán chính sách ở mục Admin Portal → Chính sách STEM.',
  'Outcome grade mismatch':
    'Yêu cầu cần đạt đã chọn không khớp với lớp học hiện tại của hồ sơ STEM.',
  'Outcome subject mismatch':
    'Yêu cầu cần đạt đã chọn không khớp với môn học hiện tại của hồ sơ STEM.',
  'Outcome not selected in brief':
    'Mục tiêu học tập đang gắn với Yêu cầu cần đạt chưa được chọn ở mục Tổng quan.',
  'Context not in brief':
    'Nhiệm vụ học sinh đang chọn bối cảnh chưa được khai báo ở mục Bối cảnh sử dụng.',
  'Scene outside version':
    'Minh chứng đang trỏ tới phân cảnh không thuộc phiên bản kịch bản hiện tại.',
  'Evidence outside brief': 'Minh chứng không thuộc hồ sơ STEM hiện tại.',
  'Rubric does not match pinned policy':
    'Bộ Rubric thẩm định không khớp với Chính sách STEM đã gắn cho hồ sơ.',
  'Rubric required in STRICT mode': 'Chế độ Bắt buộc yêu cầu chọn và chấm đầy đủ bộ Rubric STEM.',
  'Rubric assessment required in STRICT mode': 'Chế độ Bắt buộc yêu cầu thẩm định Rubric STEM đầy đủ trước khi duyệt.',
  'Rationale required': 'Vui lòng nhập nhận xét/giải trình cho tiêu chí Rubric.',
  'Duplicate policy': 'Chính sách STEM bị chọn trùng lặp.',
  'Default must be assigned': 'Chính sách mặc định phải nằm trong danh sách chính sách đã gán cho nhóm.',
  'Duplicate criterion': 'Có tiêu chí Rubric bị đánh giá trùng lặp.',
  'Unknown judgment': 'Mức đánh giá tiêu chí Rubric không hợp lệ.',
  'Duplicate objective key': 'Có mã mục tiêu học tập bị trùng lặp.',
  'Duplicate task key': 'Có mã nhiệm vụ học sinh bị trùng lặp.',
  'Duplicate evidence': 'Có minh chứng STEM bị trùng lặp.',
  'Duplicate channel': 'Có kênh phổ biến học liệu bị chọn trùng lặp.',
  'Duplicate subject/outcome reference': 'Có môn học hoặc yêu cầu cần đạt bị chọn trùng lặp.',
  'Unknown distribution channel': 'Kênh phổ biến học liệu không hợp lệ.',
  'Unknown learning context; channels are separate': 'Bối cảnh học tập không hợp lệ.',
  'Unknown/duplicate component': 'Thành phần S/T/E/M bị trùng lặp hoặc không hợp lệ.',
  'Unknown task/objective reference': 'Đang tham chiếu đến nhiệm vụ hoặc mục tiêu không còn tồn tại trong hồ sơ.',
  'Unknown task': 'Đang tham chiếu đến nhiệm vụ học sinh không còn tồn tại trong hồ sơ.',
  'Unknown objective': 'Đang tham chiếu đến mục tiêu học tập không còn tồn tại trong hồ sơ.',
  'Scene or task required': 'Mỗi minh chứng cần gắn với ít nhất một phân cảnh hoặc nhiệm vụ học sinh.',
  'Expected S/T/E/M': 'Thành phần đóng góp phải là một trong 4 trụ cột S, T, E hoặc M.',
  'Expected OFF/ADVISORY/STRICT': 'Chế độ kiểm định STEM phải là Tắt, Gợi ý hoặc Bắt buộc.',
  'Expected SCRIPT/VIDEO': 'Giai đoạn thẩm định phải là Kịch bản hoặc Video.',
  'Missing or wrong catalog kind': 'Loại danh mục STEM không đúng hoặc bị thiếu.',
  'Brief already exists': 'Hồ sơ STEM cho phiên bản kịch bản này đã tồn tại. Vui lòng tải lại trang.',
  'Version changed': 'Phiên bản kịch bản vừa thay đổi ở nơi khác. Vui lòng tải lại trang.',
  'Version outside project': 'Phiên bản kịch bản không thuộc dự án này.',
  'Version is outside project': 'Phiên bản kịch bản không thuộc dự án này.',
  'STEM target changed; reload': 'Dữ liệu STEM vừa được cập nhật ở nơi khác. Vui lòng tải lại trang.',
  'Catalog revision stale': 'Danh mục STEM vừa được cập nhật ở nơi khác. Vui lòng tải lại trang.',
  'Referenced catalog edition is immutable': 'Phiên bản danh mục STEM đang tham chiếu đã khóa và không thể chỉnh sửa.',
  'Orphan evidence cannot be copied without correction':
    'Có minh chứng đang trỏ tới phân cảnh không còn tồn tại. Hãy chỉnh sửa minh chứng trước khi sao chép.',
  'Legacy mode conflict requires explicit selection':
    'Dự án cũ cần xác nhận rõ chế độ hồ sơ STEM trước khi tiếp tục.',
  'Artifact target changed or lacks required acknowledgement':
    'Video hoặc hồ sơ STEM vừa thay đổi, hoặc thiếu xác nhận cho dự án cũ. Vui lòng tải lại.',
  'STEM prerequisites not satisfied': 'Hồ sơ STEM chưa đủ điều kiện để gửi duyệt.',
  'Submitted brief is immutable': 'Hồ sơ STEM đã gửi duyệt nên không thể chỉnh sửa nữa.',
  'Maximum text4000': 'Nội dung nhập vượt quá giới hạn tối đa 4.000 ký tự.',
  'Maximum body262144bytes': 'Dữ liệu hồ sơ STEM vượt quá kích thước cho phép.',
  'Maximum request body262144bytes': 'Dữ liệu gửi lên vượt quá kích thước cho phép.',
  'Maximum JSON depth16': 'Cấu trúc dữ liệu gửi lên vượt quá độ sâu cho phép.',
  'Maximum array200': 'Danh sách mục nhập vượt quá giới hạn cho phép (tối đa 200 mục).',
  'Required key, maximum128': 'Mã mục nhập bắt buộc có độ dài từ 1 đến 128 ký tự.',
  'Expected stem.v1': 'Phiên bản cấu trúc hồ sơ STEM không đúng. Vui lòng tải lại trang.',
  'Malformed or unknown STEM field': 'Dữ liệu hồ sơ STEM có trường không hợp lệ. Vui lòng tải lại trang.',
  'Required context object': 'Thiếu thông tin mục Bối cảnh sử dụng.',
  'Invalid STEM JSON': 'Dữ liệu STEM gửi lên không đúng định dạng JSON.',

  // Library & Admin usage
  'grade and gradeLevel conflict': 'Bộ lọc cấp học và khối lớp đang xung đột nhau.',
  'STEM library projection is not enabled': 'Chế độ lọc thư viện theo chuẩn STEM hiện đang tắt.',
  'No artifact-backed INTERNAL_LIBRARY publication exists':
    'Chưa có bản xuất bản hợp lệ trong Kho học liệu nội bộ.',
  'Invalid usage filters/page; maximum date span is 366 days':
    'Bộ lọc thống kê không hợp lệ (khoảng thời gian tối đa là 366 ngày).',
  'Invalid usage range; maximum date span is 366 days':
    'Khoảng thời gian thống kê không hợp lệ (tối đa 366 ngày).',

  // RenderJob & YouTube async errors
  'Cancelled by user': 'Đã hủy bởi người dùng.',
  'Clip has no video URL': 'Video chưa có đường dẫn tệp MP4 để tải lên YouTube.',
  'Failed to decrypt channel credentials':
    'Không đọc được thông tin kết nối kênh YouTube. Hãy kết nối lại kênh.',
  'YouTube channel authorization revoked or expired (401)':
    'Quyền kết nối kênh YouTube đã hết hạn hoặc bị thu hồi. Vui lòng kết nối lại kênh.',
  'YouTube quota exceeded (quotaExceeded)':
    'Kênh YouTube đã vượt quá hạn mức tải lên trong ngày. Vui lòng thử lại vào ngày mai.',
  'YouTube publishing is not configured': 'Chức năng đăng lên YouTube chưa được cấu hình trên hệ thống.',
  'Upload failed': 'Tải video lên YouTube thất bại. Vui lòng thử đăng lại.',
  'interrupted, please republish': 'Quá trình tải video lên YouTube bị gián đoạn. Vui lòng thử đăng lại.',
};

/** Parse Spring Bean Validation `{field1=msg1, field2=msg2}` into a clean Vietnamese sentence. */
function translateBeanValidationMap(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}') || !trimmed.includes('=')) {
    return null;
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return null;

  const entries = inner.split(/,\s*(?=[a-zA-Z0-9_.\[\]]+=)/);
  const parts: string[] = [];

  for (const entry of entries) {
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const fieldKey = entry.slice(0, eq).trim();
    const msg = entry.slice(eq + 1).trim();
    const label = VALIDATION_FIELD_VI[fieldKey] || fieldKey;

    if (hasVietnameseChars(msg)) {
      parts.push(`${label}: ${msg}`);
    } else if (/is required|must not be blank|must not be null|must not be empty/i.test(msg)) {
      parts.push(`${label} không được để trống`);
    } else if (/scenes are required/i.test(msg)) {
      parts.push('Kịch bản cần có ít nhất 1 phân cảnh');
    } else if (/at least one target is required/i.test(msg)) {
      parts.push('Vui lòng chọn ít nhất một nền tảng xuất bản');
    } else if (/well-formed email/i.test(msg)) {
      parts.push(`${label} không đúng định dạng email`);
    } else if (/at least (\d+) characters/i.test(msg)) {
      const m = msg.match(/at least (\d+) characters/i);
      parts.push(`${label} phải có ít nhất ${m?.[1]} ký tự`);
    } else if (/at most (\d+) characters/i.test(msg)) {
      const m = msg.match(/at most (\d+) characters/i);
      parts.push(`${label} tối đa ${m?.[1]} ký tự`);
    } else if (/8 to 72 characters/i.test(msg)) {
      parts.push(`${label} phải có từ 8 đến 72 ký tự`);
    } else if (/size must be between (\d+) and (\d+)/i.test(msg)) {
      const m = msg.match(/size must be between (\d+) and (\d+)/i);
      parts.push(`${label} phải có độ dài từ ${m?.[1]} đến ${m?.[2]} ký tự`);
    } else if (/must not be negative|greater than or equal to 0/i.test(msg)) {
      parts.push(`${label} không được nhỏ hơn 0`);
    } else if (/greater than or equal to (\d+)/i.test(msg)) {
      const m = msg.match(/greater than or equal to (\d+)/i);
      parts.push(`${label} phải lớn hơn hoặc bằng ${m?.[1]}`);
    } else {
      parts.push(`${label} chưa hợp lệ`);
    }
  }

  return parts.length > 0 ? `Dữ liệu chưa hợp lệ: ${parts.join('; ')}.` : null;
}

/**
 * Pattern-based translator for parameterized English messages from STEMotion_BE,
 * browser network errors, RenderJob error messages, and YouTube upload errors.
 * Returns `null` when the message doesn't match any known backend/technical pattern.
 */
export function translateKnownBackendMessage(
  rawMessage?: string | null,
  code?: string | null,
  details?: any
): string | null {
  const msg = (rawMessage || '').trim();
  if (!msg) return null;

  // Clean up Vietnamese BE messages that contain a raw API URL hint
  if (/Xem GET \/api\/v1\//i.test(msg)) {
    return msg.replace(/Xem GET \/api\/v1\/[^\s.]+\.?/i, 'Vui lòng mở báo cáo kiểm tra chất lượng (QA) để xem chi tiết.');
  }

  if (Object.prototype.hasOwnProperty.call(EXACT_BE_MESSAGES, msg)) {
    return EXACT_BE_MESSAGES[msg];
  }

  // Specific render worker unreachable message must win over generic ECONNREFUSED
  if (/^Render worker unreachable:/i.test(msg) || /^Could not reach the render service/i.test(msg)) {
    return 'Không kết nối được máy chủ kết xuất video. Vui lòng thử lại sau ít phút.';
  }

  // Browser / network error variants
  if (
    /^(TypeError:\s*)?(Failed to fetch|Load failed|NetworkError|fetch failed)/i.test(msg) ||
    /connection refused|ECONNREFUSED|ERR_NETWORK|ERR_INTERNET_DISCONNECTED|net::ERR_/i.test(msg)
  ) {
    return ERROR_CODE_MESSAGES.NETWORK_ERROR;
  }

  // Bean validation map `{field=message, ...}`
  if (code === 'VALIDATION_FAILED' || (msg.startsWith('{') && msg.endsWith('}') && msg.includes('='))) {
    const parsedValidation = translateBeanValidationMap(msg);
    if (parsedValidation) return parsedValidation;
  }

  let m: RegExpMatchArray | null;

  // 1. Generic RESOURCE_NOT_FOUND: "<Resource> with id '<id>' not found"
  if ((m = msg.match(/^(.+?)\s+with id\s+'[^']+'\s+not found$/i))) {
    const resName = RESOURCE_VI[m[1].trim()] || 'dữ liệu yêu cầu';
    return `Không tìm thấy ${resName} (có thể đã bị xóa hoặc bạn không có quyền truy cập).`;
  }
  if (/^Project not found:/i.test(msg)) {
    return 'Không tìm thấy dự án (có thể đã bị xóa).';
  }

  // 2. Edit lease held by another user: "<holderName> is editing this now; ..."
  if ((m = msg.match(/^(.+?)\s+is editing this now;/i))) {
    return `${m[1].trim()} đang chỉnh sửa dự án này. Bạn chỉ có thể xem cho đến khi họ hoàn tất.`;
  }

  // 3. Workspace role coverage & membership rules
  if ((m = msg.match(/^This change would leave the workspace without an active \[([^\]]+)\]/i))) {
    return `Thay đổi này sẽ khiến không gian làm việc bị thiếu vai trò bắt buộc (${translateRoleList(m[1])}). Hãy thêm một thành viên có vai trò đó vào không gian làm việc trước (vai trò của thành viên hiện có không đổi được).`;
  }
  if ((m = msg.match(/^A workspace needs at least 3 different members/i))) {
    return 'Không gian làm việc cần tối thiểu 3 thành viên khác nhau cho đủ 3 vai trò (Biên kịch, Người duyệt và Người sản xuất).';
  }
  if ((m = msg.match(/^A workspace needs at least one WRITER, REVIEWER and PRODUCER;\s*missing\s+\[([^\]]+)\]/i))) {
    return `Không gian làm việc cần có đủ các vai trò bắt buộc; hiện đang thiếu: ${translateRoleList(m[1])}.`;
  }
  if ((m = msg.match(/^A workspace role must be WRITER, REVIEWER or PRODUCER/i))) {
    return 'Vai trò trong không gian làm việc phải là Biên kịch, Người duyệt hoặc Người sản xuất.';
  }
  if ((m = msg.match(/^User\s+(.+?)\s+is not active and cannot join a workspace$/i))) {
    return `Tài khoản ${m[1].trim()} hiện chưa hoạt động nên không thể thêm vào không gian làm việc.`;
  }
  if (/^User .+ is listed more than once$/i.test(msg)) {
    return 'Có thành viên bị chọn trùng lặp trong danh sách.';
  }
  if (/^Member .+ is not part of workspace/i.test(msg)) {
    return 'Thành viên này không thuộc không gian làm việc hiện tại.';
  }
  if ((m = msg.match(/^This workspace is (\w+):/i))) {
    return `Không gian làm việc đang ở trạng thái ${translateStatus(m[1], WORKSPACE_STATUS_VI)}: chỉ xem được, không thể chỉnh sửa.`;
  }

  // 4. Collaboration / Roles / Proposals / Join Requests
  if ((m = msg.match(/^The project needs an active (.+?) member before the script is submitted$/i))) {
    const missing = details?.missingRoles
      ? translateRoleList(Array.isArray(details.missingRoles) ? details.missingRoles.join(', ') : String(details.missingRoles))
      : translateRoleList(m[1]);
    return `Dự án cần có đủ thành viên hoạt động (${missing}) trước khi gửi duyệt kịch bản.`;
  }
  if ((m = msg.match(/^Only a (WRITER|PRODUCER|REVIEWER) of this project can edit it$/i))) {
    return `Chỉ thành viên giữ vai trò ${ROLE_VI[m[1].toUpperCase()] || m[1]} trong dự án này mới có thể chỉnh sửa.`;
  }
  if ((m = msg.match(/^Active (WRITER|REVIEWER|PRODUCER) (?:seat|role in this project) required for STEM$/i))) {
    return `Bạn cần có vai trò ${ROLE_VI[m[1].toUpperCase()] || m[1]} đang hoạt động để thao tác với hồ sơ STEM này.`;
  }
  if (/^This proposal was already/i.test(msg)) {
    return ERROR_CODE_MESSAGES.PROPOSAL_ALREADY_DECIDED;
  }
  if (/^This request was already/i.test(msg)) {
    return ERROR_CODE_MESSAGES.JOIN_REQUEST_ALREADY_DECIDED;
  }

  // 5. Stale revision / concurrent edits
  if (
    /^The (draft|composition|AI settings) (is now at revision|was just saved elsewhere|were changed elsewhere)/i.test(msg)
  ) {
    return 'Dữ liệu vừa được cập nhật ở nơi khác. Vui lòng tải lại bản mới nhất trước khi lưu.';
  }

  // 6. Script & Clip status transitions
  if ((m = msg.match(/^Script is (\w+);\s*only an approved script can be rendered$/i))) {
    return `Kịch bản đang ở trạng thái ${translateStatus(m[1], SCRIPT_STATUS_VI)}; chỉ kịch bản đã duyệt mới có thể kết xuất video.`;
  }
  if ((m = msg.match(/^Script is (\w+)(?:;|$)/i))) {
    return `Kịch bản đang ở trạng thái ${translateStatus(m[1], SCRIPT_STATUS_VI)}; không thể thực hiện thao tác này ở trạng thái hiện tại.`;
  }
  if ((m = msg.match(/^Only an approved script has a production composition \(script is (\w+)\)$/i))) {
    return `Chỉ kịch bản đã duyệt mới mở được bản dựng sản xuất (hiện tại: ${translateStatus(m[1], SCRIPT_STATUS_VI)}).`;
  }
  if ((m = msg.match(/^Clip is (\w+);\s*only a QA-approved clip can be published$/i))) {
    return `Video đang ở trạng thái ${translateStatus(m[1], CLIP_STATUS_VI)}; chỉ video đã được duyệt mới có thể xuất bản.`;
  }
  if ((m = msg.match(/^Clip is (\w+);\s*only a clip in QA can be approved$/i))) {
    return `Video đang ở trạng thái ${translateStatus(m[1], CLIP_STATUS_VI)}; chỉ có thể phê duyệt video đang chờ duyệt.`;
  }
  if ((m = msg.match(/^Clip is (\w+);\s*it is already in review or approved$/i))) {
    return `Video hiện đang ở trạng thái ${translateStatus(m[1], CLIP_STATUS_VI)} (đã gửi duyệt hoặc đã được phê duyệt).`;
  }
  if ((m = msg.match(/^Resolve the (\d+) open review note\(s\) before approving the clip$/i))) {
    return `Vui lòng xử lý hết ${m[1]} góp ý đang mở trước khi phê duyệt video.`;
  }
  if (/^Invalid state transition:/i.test(msg)) {
    return 'Không thể chuyển trạng thái dự án ở bước hiện tại. Vui lòng tải lại trang.';
  }
  if (/^Version .+ does not belong to project/i.test(msg)) {
    return 'Phiên bản kịch bản không thuộc dự án này.';
  }

  // 7. Composition & Scene props validation
  if (/^The composition must keep the \d+ scenes of the approved script/i.test(msg)) {
    return 'Bản dựng phải giữ nguyên số lượng phân cảnh của kịch bản đã duyệt. Muốn thêm/xóa cảnh, hãy tạo phiên bản kịch bản mới.';
  }
  if (/^Scene \d+ must be scene .+ of the approved script/i.test(msg)) {
    return 'Thứ tự hoặc mã phân cảnh trong bản dựng không khớp với kịch bản đã duyệt.';
  }
  if ((m = msg.match(/^Scene (\d+) keeps its approved template (\w+)$/i))) {
    return `Phân cảnh #${m[1]} phải giữ nguyên mẫu đã duyệt (${getSceneTypeLabel(m[2])}).`;
  }
  if ((m = msg.match(/^Scene (\d+) duration must be/i))) {
    return `Thời lượng của phân cảnh #${m[1]} vượt quá giới hạn cho phép (1–600 giây).`;
  }
  if ((m = msg.match(/^Scene of type (\w+) is missing required props:/i))) {
    return `Phân cảnh mẫu "${getSceneTypeLabel(m[1])}" đang thiếu dữ liệu bắt buộc. Vui lòng kiểm tra lại nội dung cảnh.`;
  }
  if (/^STEM_QUIZ options must be a list of at least two answers$/i.test(msg)) {
    return 'Cảnh Trắc nghiệm STEM cần có ít nhất 2 phương án trả lời.';
  }
  if (/^STEM_QUIZ correctIndex/i.test(msg)) {
    return 'Đáp án đúng của cảnh Trắc nghiệm STEM chưa hợp lệ.';
  }
  if (/^GEOMETRY_SPACE /i.test(msg)) {
    return 'Thông số hình học của cảnh Hình học & Tọa độ chưa hợp lệ.';
  }
  if (/^COMPARISON_SPLIT /i.test(msg)) {
    return 'Nội dung 2 cột của cảnh So sánh Đối chiếu chưa đầy đủ (cần tiêu đề, nhãn và các ý so sánh).';
  }
  if (/^ILLUSTRATED_EXPLAINER /i.test(msg)) {
    return 'Cấu hình biểu tượng hoặc bố cục của cảnh Hoạt họa Khái niệm chưa hợp lệ.';
  }
  if (/^COMPOSED /i.test(msg)) {
    return 'Cấu hình khối lắp ghép của cảnh Lắp ghép Tự do chưa hợp lệ. Vui lòng kiểm tra lại nội dung các khối.';
  }
  if (/^Scene Plan:/i.test(msg)) {
    return 'Kế hoạch dàn dựng phân cảnh chưa hợp lệ. Vui lòng kiểm tra lại cấu hình cảnh.';
  }

  // 8. Render & Template errors
  if ((m = msg.match(/^Render job has already used its (\d+) attempts$/i))) {
    return `Tác vụ kết xuất này đã dùng hết ${m[1]} lần thử lại tối đa. Hãy bấm kết xuất video mới.`;
  }
  if ((m = msg.match(/^Template name already exists:\s*(.+)$/i))) {
    return `Tên mẫu phân cảnh "${m[1].trim()}" đã tồn tại. Vui lòng chọn tên khác.`;
  }
  if (/^Render worker unreachable:/i.test(msg) || /^Could not reach the render service/i.test(msg)) {
    return 'Không kết nối được máy chủ kết xuất video. Vui lòng thử lại sau ít phút.';
  }
  if (/retry failed:/i.test(msg)) {
    return 'Thử lại tác vụ kết xuất video thất bại. Vui lòng thử lại sau ít phút.';
  }

  // 9. STEM rubric / catalog parameterized errors
  if ((m = msg.match(/^Criterion (.+?) is not in the chosen rubric$/i))) {
    return `Tiêu chí "${m[1].trim()}" không thuộc bộ Rubric đã chọn.`;
  }
  if ((m = msg.match(/^The chosen rubric's criterion (.+?) is not assessed$/i))) {
    return `Vẫn còn tiêu chí "${m[1].trim()}" trong bộ Rubric chưa được chấm đánh giá.`;
  }
  if (/^Catalog item conflicts with existing record:/i.test(msg)) {
    return 'Mục danh mục STEM này đã tồn tại với cùng mã và số phiên bản.';
  }
  if (/^Parent catalog item does not exist:/i.test(msg) || /^Source edition catalog item does not exist:/i.test(msg)) {
    return 'Mục danh mục STEM cha hoặc nguồn tham chiếu không tồn tại.';
  }
  if (/^Invalid catalog kind:/i.test(msg)) {
    return 'Loại danh mục STEM không hợp lệ.';
  }

  // 10. Malformed request / invalid parameter / missing parameter
  if ((m = msg.match(/^Field '([^']+)' has invalid value/i))) {
    const label = VALIDATION_FIELD_VI[m[1]] || m[1];
    return `Giá trị ở mục "${label}" không hợp lệ.`;
  }
  if ((m = msg.match(/^Parameter '([^']+)' has invalid value/i))) {
    const label = VALIDATION_FIELD_VI[m[1]] || m[1];
    return `Tham số "${label}" không hợp lệ.`;
  }
  if ((m = msg.match(/^Required (?:parameter|header) '([^']+)' is missing$/i))) {
    const label = VALIDATION_FIELD_VI[m[1]] || m[1];
    return `Thiếu thông tin bắt buộc (${label}).`;
  }

  // 11. YouTube async upload & withdrawal errors
  if (/^RECONNECT_REQUIRED:/i.test(msg)) {
    return 'Cần kết nối lại kênh YouTube do quyền truy cập đã hết hạn hoặc chưa đủ quyền thay đổi chế độ hiển thị video.';
  }
  if (/^Could not read the rendered video/i.test(msg)) {
    return 'Không đọc được tệp video đã kết xuất để gửi lên YouTube. Hãy kiểm tra lại video rồi đăng lại.';
  }
  if (/^YouTube upload initiation rejected|^Initiate upload failed|^Video upload rejected|^Video upload failed|^Upload error after|^Internal upload error/i.test(msg)) {
    return 'Quá trình tải video lên YouTube gặp lỗi từ phía YouTube. Vui lòng thử đăng lại sau ít phút.';
  }
  if (/^YouTube refused the change/i.test(msg)) {
    return 'YouTube từ chối thay đổi trạng thái video. Vui lòng kiểm tra trực tiếp trên kênh YouTube.';
  }
  if (/^Could not reach YouTube/i.test(msg)) {
    return 'Không kết nối được tới máy chủ YouTube. Vui lòng thử lại sau ít phút.';
  }
  if (/^The upload was interrupted, so the video id is unknown/i.test(msg)) {
    return 'Quá trình đăng lên YouTube bị gián đoạn nên chưa xác định được mã video. Vui lòng kiểm tra và gỡ thủ công trên kênh YouTube nếu cần.';
  }

  return null;
}

/**
 * Fallback tiếng Việt theo HTTP status khi máy chủ trả về chuỗi tiếng Anh lạ chưa có trong từ điển.
 */
export function fallbackMessageForStatus(status?: number): string {
  if (status === 0) return ERROR_CODE_MESSAGES.NETWORK_ERROR;
  if (status === 400) return 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại và thử lại.';
  if (status === 401) return 'Phiên đăng nhập đã hết hạn hoặc chưa hợp lệ. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu (có thể đã bị xóa).';
  if (status === 409) return 'Dữ liệu vừa thay đổi hoặc đang xung đột trạng thái. Vui lòng tải lại trang và thử lại.';
  if (status === 413) return 'Dữ liệu hoặc tệp tải lên vượt quá dung lượng cho phép.';
  if (status === 429) return 'Bạn thao tác quá nhanh hoặc hệ thống đang quá tải. Vui lòng đợi một chút rồi thử lại.';
  if (typeof status === 'number' && status >= 500) {
    return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.';
  }
  return 'Không thể thực hiện thao tác lúc này. Vui lòng thử lại.';
}

/**
 * Chuẩn hóa thông báo lỗi trả về từ Backend (dùng trực tiếp tại `apiClient.ts`).
 * Đảm bảo mọi lỗi từ Backend đều ra tiếng Việt chuẩn, dễ hiểu cho người dùng cuối.
 */
export function formatApiErrorMessage(
  rawMessage?: string | null,
  code?: string | null,
  status?: number,
  details?: any
): string {
  const normalizedCode = (code || '').trim();
  const trimmedRaw = (rawMessage || '').trim();

  // 1. Các mã nghiệp vụ có câu hướng dẫn cố định ưu tiên cao nhất
  if (normalizedCode && CODE_OVERRIDES_MESSAGE.has(normalizedCode) && ERROR_CODE_MESSAGES[normalizedCode]) {
    return ERROR_CODE_MESSAGES[normalizedCode];
  }

  // 2. Dịch chính xác thông báo tiếng Anh cụ thể của Backend (kể cả khi chứa tên tiếng Việt như tên mẫu/người dùng)
  const translated = translateKnownBackendMessage(trimmedRaw, normalizedCode, details);
  if (translated) {
    return translated;
  }

  // 3. Nếu thông báo đã là tiếng Việt tự nhiên từ Backend thì giữ nguyên
  if (hasVietnameseChars(trimmedRaw)) {
    return trimmedRaw;
  }

  // 4. Fallback theo mã lỗi đã biết
  if (normalizedCode && ERROR_CODE_MESSAGES[normalizedCode]) {
    return ERROR_CODE_MESSAGES[normalizedCode];
  }

  // 5. Fallback theo HTTP status (không bao giờ để lọt câu tiếng Anh raw từ Backend ra giao diện)
  return fallbackMessageForStatus(status);
}

/**
 * Chuẩn hóa thông báo lỗi bất kỳ (ApiError, Error, chuỗi raw từ BE) trước khi hiển thị ra UI.
 * Nếu là thông báo đã có tiếng Việt hoặc chuỗi kiểm thử ngắn không phải lỗi BE, giữ nguyên khi không khớp mẫu BE.
 */
export function formatErrorForUser(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  if (!error) return fallback;

  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (!trimmed) return fallback;
    return translateKnownBackendMessage(trimmed) ?? trimmed;
  }

  const errObj = error as { message?: string; code?: string; status?: number; details?: any };
  const raw = typeof errObj.message === 'string' ? errObj.message.trim() : '';

  if (errObj.code || typeof errObj.status === 'number') {
    return formatApiErrorMessage(raw, errObj.code, errObj.status, errObj.details);
  }

  if (!raw) return fallback;
  const translated = translateKnownBackendMessage(raw);
  return translated ?? raw;
}

/**
 * Dịch thông báo lỗi lưu trong `RenderJob.errorMessage` (trả về trong JSON status FAILED).
 */
export function translateRenderJobError(errorMessage?: string | null): string {
  const trimmed = (errorMessage || '').trim();
  if (!trimmed) return 'Kết xuất video thất bại. Vui lòng thử lại.';
  if (hasVietnameseChars(trimmed)) return trimmed;
  const translated = translateKnownBackendMessage(trimmed);
  if (translated) return translated;
  if (/timeout|timed out/i.test(trimmed)) {
    return 'Quá thời gian kết xuất video. Vui lòng thử lại hoặc rút gọn thời lượng phân cảnh.';
  }
  if (/out of memory|oom|heap/i.test(trimmed)) {
    return 'Máy chủ kết xuất thiếu bộ nhớ khi xử lý video. Vui lòng thử lại sau ít phút.';
  }
  if (/ffmpeg|chromium|browser|remotion|bundle|render/i.test(trimmed)) {
    return 'Quá trình kết xuất video gặp lỗi kỹ thuật trên máy chủ render. Vui lòng thử lại sau ít phút.';
  }
  return 'Kết xuất video thất bại. Vui lòng thử lại sau ít phút.';
}

/**
 * Dịch thông báo lỗi lưu trong `PublicationResponse.uploadError` (YouTube).
 */
export function translateYouTubeUploadError(uploadError?: string | null): string | null {
  const trimmed = (uploadError || '').trim();
  if (!trimmed) return null;
  if (hasVietnameseChars(trimmed)) return trimmed;
  return translateKnownBackendMessage(trimmed) ?? trimmed;
}
