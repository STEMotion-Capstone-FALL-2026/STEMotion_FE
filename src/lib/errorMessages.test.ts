import { describe, expect, it } from 'vitest';
import {
  formatApiErrorMessage,
  formatErrorForUser,
  translateKnownBackendMessage,
  translateRenderJobError,
  translateYouTubeUploadError,
} from './errorMessages';

describe('Vietnamese error message localization', () => {
  it('translates STEM_INVALID_FIELD Policy is not assigned into clear Vietnamese guidance', () => {
    const msg = formatApiErrorMessage('Policy is not assigned', 'STEM_INVALID_FIELD', 400, {
      field: 'brief.policyVersionId',
    });
    expect(msg).toContain('Hướng dẫn STEM đã chọn không dùng được cho không gian làm việc này');
    expect(msg).not.toMatch(/Policy is not assigned/i);
  });

  it('translates browser network errors like Failed to fetch cleanly', () => {
    expect(formatApiErrorMessage('Failed to fetch', 'NETWORK_ERROR', 0)).toContain('Không kết nối được máy chủ');
    expect(formatApiErrorMessage('Load failed', 'NETWORK_ERROR', 0)).toContain('Không kết nối được máy chủ');
  });

  it('translates Spring Bean Validation maps into readable Vietnamese', () => {
    const msg = formatApiErrorMessage(
      '{title=title is required, password=password must be at least 8 characters}',
      'VALIDATION_FAILED',
      400
    );
    expect(msg).toContain('Tiêu đề không được để trống');
    expect(msg).toContain('Mật khẩu phải có ít nhất 8 ký tự');
  });

  it('translates common backend English errors across auth, workspace, script, review, and render', () => {
    expect(formatApiErrorMessage('Current password does not match', 'BAD_REQUEST', 400)).toBe(
      'Mật khẩu hiện tại không chính xác.'
    );
    expect(
      formatApiErrorMessage(
        'This change would leave the workspace without an active [REVIEWER]; give that role to another member first',
        'BAD_REQUEST',
        400
      )
    ).toContain('thiếu vai trò bắt buộc (Reviewer)');
    expect(
      formatApiErrorMessage('Nguyễn Văn A is editing this now; it opens read-only until they finish', 'EDIT_LEASE_HELD', 409)
    ).toContain('Nguyễn Văn A đang chỉnh sửa dự án này');
    expect(formatApiErrorMessage("Script with id '123' not found", 'RESOURCE_NOT_FOUND', 404)).toContain(
      'Không tìm thấy kịch bản'
    );
    expect(
      formatApiErrorMessage('Resolve the 2 open review note(s) before approving the clip', 'BAD_REQUEST', 400)
    ).toBe('Hãy xử lý hết 2 nhận xét chưa sửa trước khi duyệt video.');
    expect(formatApiErrorMessage('Template name already exists: Sóng cơ', 'CONFLICT', 409)).toBe(
      'Tên mẫu phân cảnh "Sóng cơ" đã tồn tại. Hãy chọn tên khác.'
    );
  });

  it('falls back to status-based Vietnamese for unknown English server messages without leaking raw English', () => {
    const msg = formatApiErrorMessage('Some unexpected backend exception text', 'BAD_REQUEST', 400);
    expect(msg).toContain('Dữ liệu gửi lên chưa hợp lệ');
    expect(msg).not.toContain('Some unexpected');
  });

  it('preserves already-Vietnamese backend messages and cleans raw API endpoint paths', () => {
    const cleaned = formatApiErrorMessage(
      'Kiểm tra tự động chưa đạt (2 lỗi). Xem GET /api/v1/scripts/abc/qa-report.',
      'BAD_REQUEST',
      400
    );
    expect(cleaned).toContain('Kiểm tra tự động chưa đạt (2 lỗi)');
    expect(cleaned).not.toContain('/api/v1/');
  });

  it('translates RenderJob errorMessage and YouTube uploadError strings cleanly', () => {
    expect(translateRenderJobError('Render worker unreachable: ECONNREFUSED')).toContain(
      'Không kết nối được máy chủ kết xuất video'
    );
    expect(translateRenderJobError('Cancelled by user')).toBe('Đã hủy bởi người dùng.');
    expect(translateYouTubeUploadError('YouTube quota exceeded (quotaExceeded)')).toContain('vượt quá hạn mức');
    expect(
      translateYouTubeUploadError('RECONNECT_REQUIRED: the channel authorization was revoked or expired')
    ).toContain('kết nối lại kênh YouTube');
    expect(translateKnownBackendMessage('Outcome grade mismatch')).toContain('không khớp với lớp học');
    expect(formatErrorForUser(new Error('Policy is not assigned'))).toContain('không dùng được cho không gian làm việc này');
  });

  it('tells the publisher the render worker is off when the video cannot be read', () => {
    const msg = formatApiErrorMessage(
      'The rendered video cannot be read right now (HTTP 502); the render worker may be offline. Nothing was published.',
      'RENDERED_VIDEO_UNAVAILABLE', 503);
    expect(msg).toContain('máy kết xuất');
    expect(msg).toContain('chưa đăng');
  });
});
