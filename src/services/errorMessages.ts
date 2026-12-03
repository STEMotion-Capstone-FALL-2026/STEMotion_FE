/**
 * What the user reads when a request fails.
 *
 * The API's own error text is written for developers (mostly English, with ids,
 * field paths and enum names), so it never reaches the screen. It is logged to
 * the console for debugging and kept on ApiError.serverMessage; the UI shows a
 * Vietnamese sentence chosen from the error code, a known server sentence, or
 * the HTTP status. A server sentence already written in Vietnamese is meant for
 * users and is shown as is.
 */

export const isVietnameseText = (text?: string | null) => Boolean(text && /[À-ỹđĐ]/.test(text));

export const GENERIC_ERROR_MESSAGE = 'Đã có lỗi xảy ra. Vui lòng thử lại.';
export const NETWORK_ERROR_MESSAGE = 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';

const BY_CODE: Record<string, string> = {
  // STEM
  STEM_VALIDATION_FAILED: 'Hồ sơ STEM chưa đủ điều kiện để gửi duyệt.',
  STEM_RUBRIC_REQUIRED: 'Chế độ Bắt buộc yêu cầu thẩm định Rubric STEM đầy đủ trước khi duyệt.',
  STEM_INVALID_FIELD: 'Dữ liệu STEM chưa hợp lệ.',
  STEM_STALE_TARGET: 'Dữ liệu STEM vừa được cập nhật ở nơi khác.',
  STEM_IDEMPOTENCY_CONFLICT: 'Yêu cầu này đã được gửi với nội dung khác.',
  STEM_IMMUTABLE: 'Hồ sơ STEM đã gửi duyệt nên không sửa được nữa.',
  STEM_FINGERPRINT_STALE: 'Nội dung đã thay đổi so với bản đang chấm.',
  STEM_RATE_LIMIT: 'Bạn thao tác quá nhanh, hãy đợi một chút rồi thử lại.',
  // Concurrency and state
  STALE_REVISION: 'Dữ liệu vừa được cập nhật ở nơi khác. Hãy tải lại để lấy bản mới nhất.',
  CONCURRENT_UPDATE: 'Dữ liệu vừa được cập nhật ở nơi khác. Hãy tải lại để lấy bản mới nhất.',
  INVALID_STATE: 'Trạng thái hiện tại không cho phép thao tác này. Hãy tải lại trang.',
  // Access
  PASSWORD_CHANGE_REQUIRED: 'Bạn cần đổi mật khẩu trước khi tiếp tục.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  EDIT_LEASE_REQUIRED: 'Hãy bấm bắt đầu chỉnh sửa trước khi lưu.',
  EDIT_LEASE_HELD: 'Người khác đang chỉnh sửa dự án này. Hãy thử lại sau.',
  // Collaboration
  ALREADY_PROJECT_MEMBER: 'Bạn đã là thành viên của dự án này.',
  JOIN_REQUEST_PENDING: 'Yêu cầu tham gia của bạn đang chờ Leader duyệt.',
  JOIN_REQUEST_ALREADY_DECIDED: 'Yêu cầu này đã được xử lý.',
  PROPOSAL_ALREADY_DECIDED: 'Đề xuất này đã được xử lý.',
  PROJECT_ROLES_MISSING: 'Dự án cần có đủ thành viên các vai trò bắt buộc trước khi gửi kịch bản.',
  // Publishing
  YOUTUBE_NOT_CONNECTED: 'Workspace chưa kết nối kênh YouTube.',
  PUBLISH_TARGET_UNAVAILABLE: 'Chưa cấu hình xuất bản lên YouTube.',
  // AI, render, voice
  AI_NOT_CONFIGURED: 'Dịch vụ AI chưa được cấu hình.',
  AI_SERVICE_UNAVAILABLE: 'Dịch vụ AI đang không phản hồi. Hãy thử lại sau.',
  AI_EMPTY_RESPONSE: 'AI không trả về kết quả. Hãy thử lại.',
  AI_INVALID_RESPONSE: 'AI trả về kết quả không đọc được. Hãy thử lại.',
  AI_INVALID_OUTPUT: 'AI trả về kết quả không đọc được. Hãy thử lại.',
  AI_INVALID_JSON: 'AI trả về kết quả không đọc được. Hãy thử lại.',
  AI_INTERRUPTED: 'Yêu cầu AI bị gián đoạn. Hãy thử lại.',
  AI_ALIGNMENT_NOT_CONFIGURED: 'Dịch vụ căn chỉnh lời đọc chưa được cấu hình.',
  VOICE_NOT_ALLOWED: 'Giọng đọc này chưa được bật cho workspace.',
  RENDER_NOT_CONFIGURED: 'Dịch vụ kết xuất video chưa được cấu hình.',
  RENDER_UNAVAILABLE: 'Dịch vụ kết xuất video đang không phản hồi. Hãy thử lại sau.',
  RENDER_ENQUEUE_FAILED: 'Không gửi được yêu cầu kết xuất video. Hãy thử lại sau.',
  RENDER_EMPTY_RESPONSE: 'Dịch vụ kết xuất video không phản hồi. Hãy thử lại sau.',
  RENDER_COMPUTE_FAILED: 'Kết xuất video thất bại. Hãy thử lại.',
  TTS_EMPTY: 'Không tạo được giọng đọc. Hãy thử lại.',
  SYNC_INVALID_RESPONSE: 'Không đồng bộ được thời lượng phân cảnh. Hãy thử lại.',
  // Google / YouTube sign-in
  TOKEN_EXCHANGE_FAILED: 'Kết nối Google không thành công. Hãy thử lại.',
  STATE_EXPIRED: 'Phiên kết nối đã hết hạn. Hãy thử lại.',
  MISSING_CODE: 'Kết nối Google không thành công. Hãy thử lại.',
  GOOGLE_TOKEN_INVALID: 'Đăng nhập Google không hợp lệ. Hãy thử lại.',
  GOOGLE_VERIFICATION_UNAVAILABLE: 'Chưa xác minh được tài khoản Google. Hãy thử lại sau.',
  // Request shape (a bug, not something the user can fix)
  VALIDATION_FAILED: 'Dữ liệu chưa hợp lệ. Hãy kiểm tra lại các ô đã nhập.',
  MALFORMED_REQUEST: GENERIC_ERROR_MESSAGE,
  INVALID_PARAMETER: GENERIC_ERROR_MESSAGE,
  MISSING_PARAMETER: GENERIC_ERROR_MESSAGE,
  MISSING_HEADER: GENERIC_ERROR_MESSAGE,
  METHOD_NOT_ALLOWED: GENERIC_ERROR_MESSAGE,
  UNSUPPORTED_MEDIA_TYPE: GENERIC_ERROR_MESSAGE,
  ENDPOINT_NOT_FOUND: GENERIC_ERROR_MESSAGE,
  INTERNAL_ERROR: 'Máy chủ đang gặp sự cố. Hãy thử lại sau ít phút.',
  NETWORK_ERROR: NETWORK_ERROR_MESSAGE,
};

/** Known English server sentences that tell the user something specific. */
const BY_TEXT: [RegExp, string][] = [
  // Account
  [/^Current password does not match/i, 'Mật khẩu hiện tại không đúng.'],
  [/^New password must be different/i, 'Mật khẩu mới phải khác mật khẩu hiện tại.'],
  [/^Public registration is disabled/i, 'Không thể tự đăng ký. Hãy liên hệ quản trị viên để được cấp tài khoản.'],
  // Workspace and project access
  [/^You do not have access to this workspace/i, 'Bạn không thuộc workspace này.'],
  [/^You are not a member of this workspace/i, 'Bạn không thuộc workspace này.'],
  [/^You do not have the required role in this project/i, 'Bạn không có vai trò phù hợp trong dự án này.'],
  [/^You do not have the required role in this workspace/i, 'Bạn không có vai trò phù hợp trong workspace này.'],
  [/^Requires workspace leader or system administrator/i, 'Chỉ Leader của workspace hoặc quản trị viên mới làm được thao tác này.'],
  [/^Active .* (seat|role) .*required for STEM/i, 'Bạn cần có vai trò đang hoạt động trong dự án để thao tác hồ sơ STEM.'],
  [/^An Admin approves only as a Reviewer/i, 'Quản trị viên chỉ duyệt được khi là Reviewer của dự án này.'],
  [/^Only the project owner can submit/i, 'Chỉ chủ dự án mới gửi duyệt được kịch bản này.'],
  [/^Only the author of a note can delete it/i, 'Chỉ người viết nhận xét mới xóa được nhận xét đó.'],
  [/^Only the editor holding the lease can release it/i, 'Chỉ người đang chỉnh sửa mới kết thúc phiên chỉnh sửa được.'],
  [/^Only a .* of this project can edit it/i, 'Bạn không có vai trò được chỉnh sửa dự án này.'],
  [/^Only a system administrator can change a member/i, 'Chỉ quản trị viên mới đổi được trạng thái hoặc quyền Leader của thành viên.'],
  [/^A rejection needs a reason/i, 'Hãy nhập lý do từ chối.'],
  // Workspace members
  [/^This user is already a member of this workspace/i, 'Người này đã là thành viên của workspace.'],
  [/is listed more than once/i, 'Một thành viên bị chọn trùng.'],
  [/^Every member needs a role/i, 'Mỗi thành viên cần có vai trò.'],
  [/is not active and cannot join a workspace/i, 'Tài khoản đang bị khóa nên không thể tham gia workspace.'],
  [/^Cannot (remove or deactivate|delete) the last active leader/i, 'Không thể gỡ Leader cuối cùng của workspace.'],
  [/would leave the workspace without an active/i, 'Thay đổi này sẽ khiến workspace thiếu vai trò bắt buộc.'],
  [/^A workspace needs at least/i, 'Workspace chưa đủ số thành viên tối thiểu.'],
  // Script
  [/^A script needs at least one scene/i, 'Kịch bản cần ít nhất một phân cảnh trước khi gửi duyệt.'],
  [/^An archived project cannot be changed/i, 'Dự án đã lưu trữ nên không sửa được.'],
  [/^Cancel the running render before archiving/i, 'Hãy hủy lượt kết xuất đang chạy trước khi lưu trữ dự án.'],
  [/^(Duplicate scene ID|Scene occurs more than once)/i, 'Kịch bản có phân cảnh bị trùng. Hãy tải lại trang rồi thử lại.'],
  [/^Script is /i, 'Trạng thái kịch bản hiện tại không cho phép thao tác này. Hãy tải lại trang.'],
  [/^Clip is /i, 'Trạng thái video hiện tại không cho phép thao tác này. Hãy tải lại trang.'],
  // Review and render
  [/^Resolve the .* open review note/i, 'Hãy xử lý hết các nhận xét còn mở trước khi duyệt video.'],
  [/^Only a clip in QA can be sent back/i, 'Chỉ video đang chờ duyệt mới gửi trả về sản xuất được.'],
  [/^Only a project with an approved script can be sent for clip review/i, 'Kịch bản phải được duyệt trước khi gửi duyệt video.'],
  [/^A comment requires a scene or a timestamp/i, 'Nhận xét cần gắn với một phân cảnh hoặc một mốc thời gian.'],
  [/^STEM is disabled/i, 'Workspace đang tắt STEM.'],
  [/^The approved script has no scenes to render/i, 'Kịch bản đã duyệt không có phân cảnh nào để kết xuất.'],
  [/^A render is already running/i, 'Dự án đang có một lượt kết xuất chạy.'],
  [/^The clip is already published/i, 'Video đã được xuất bản.'],
  [/^Only a failed job can be retried/i, 'Chỉ lượt kết xuất bị lỗi mới chạy lại được.'],
  [/^Render job has already used its/i, 'Lượt kết xuất đã hết số lần thử lại.'],
  [/^A completed render cannot be cancelled/i, 'Lượt kết xuất đã xong nên không hủy được.'],
  // Publishing and library
  [/^The project has no rendered video to publish/i, 'Dự án chưa có video đã kết xuất để xuất bản.'],
  [/already has an INTERNAL_LIBRARY publication/i, 'Dự án đã được xuất bản vào Thư viện nội bộ.'],
  [/^A publication for this project and platform already exists/i, 'Dự án đã được xuất bản lên nền tảng này.'],
  [/^STEM library projection is not enabled/i, 'Thư viện STEM chưa được bật.'],
  // Not found, by resource name ("X with id '…' not found")
  [/^(ClipProject|Script|ScriptVersion)\b.* not found/i, 'Không tìm thấy dự án (có thể đã bị xóa).'],
  [/^Scene\b.* not found/i, 'Không tìm thấy phân cảnh (có thể đã bị xóa).'],
  [/^FeedbackComment\b.* not found/i, 'Không tìm thấy nhận xét (có thể đã bị xóa).'],
  [/^(Workspace|WorkspaceMember)\b.* not found/i, 'Không tìm thấy workspace hoặc thành viên.'],
  [/^User\b.* not found/i, 'Không tìm thấy tài khoản.'],
  [/^RenderJob\b.* not found/i, 'Không tìm thấy lượt kết xuất.'],
  [/^(Library item|Proposal|JoinRequest|ProjectMember|Whitelist)\b.* not found/i, 'Không tìm thấy dữ liệu (có thể đã bị xóa).'],
];

function byStatus(status: number): string {
  if (status === 0) return NETWORK_ERROR_MESSAGE;
  if (status === 401) return 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (status === 404) return 'Không tìm thấy dữ liệu (có thể đã bị xóa).';
  if (status === 409) return 'Dữ liệu vừa được cập nhật ở nơi khác. Hãy tải lại để lấy bản mới nhất.';
  if (status === 413) return 'Tệp hoặc nội dung quá lớn.';
  if (status === 429) return 'Bạn thao tác quá nhanh, hãy đợi một chút rồi thử lại.';
  if (status >= 500) return 'Máy chủ đang gặp sự cố. Hãy thử lại sau ít phút.';
  return 'Không thực hiện được thao tác. Hãy kiểm tra lại rồi thử lại.';
}

/** The Vietnamese sentence to show for a failed request. Never returns the server's English text. */
export function friendlyErrorMessage(status: number, code: string | undefined, serverMessage?: string | null): string {
  if (isVietnameseText(serverMessage)) return serverMessage as string;
  if (code && Object.prototype.hasOwnProperty.call(BY_CODE, code)) return BY_CODE[code];
  const text = serverMessage?.trim() ?? '';
  const hit = text ? BY_TEXT.find(([pattern]) => pattern.test(text)) : undefined;
  return hit ? hit[1] : byStatus(status);
}

/** For messages about to be shown: keep Vietnamese text, replace anything else. */
export function displayableError(message: string | null | undefined, fallback = GENERIC_ERROR_MESSAGE): string {
  return isVietnameseText(message) ? (message as string) : fallback;
}
