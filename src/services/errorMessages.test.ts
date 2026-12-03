import { describe, expect, it } from 'vitest';
import { displayableError, friendlyErrorMessage, GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from './errorMessages';

describe('friendlyErrorMessage', () => {
  it('keeps a server sentence already written in Vietnamese', () => {
    expect(friendlyErrorMessage(401, 'INVALID_CREDENTIALS', 'Tài khoản hoặc mật khẩu không đúng.'))
      .toBe('Tài khoản hoặc mật khẩu không đúng.');
  });
  it('uses the error code before the English text', () => {
    expect(friendlyErrorMessage(409, 'EDIT_LEASE_REQUIRED', 'Start editing first: this project needs the edit lease before saving'))
      .toBe('Hãy bấm bắt đầu chỉnh sửa trước khi lưu.');
  });
  it('translates a known English sentence', () => {
    expect(friendlyErrorMessage(400, 'BAD_REQUEST', 'Current password does not match')).toBe('Mật khẩu hiện tại không đúng.');
    expect(friendlyErrorMessage(404, 'RESOURCE_NOT_FOUND', "ClipProject with id 'abc' not found"))
      .toBe('Không tìm thấy dự án (có thể đã bị xóa).');
  });
  it('falls back to the HTTP status and never returns the English text', () => {
    const cases: [number, string][] = [[400, 'Foo bar baz'], [403, 'Nope'], [409, 'Copy did not allocate'], [500, 'An unexpected error occurred'], [0, 'Failed to fetch']];
    for (const [status, text] of cases) expect(friendlyErrorMessage(status, 'X', text)).not.toBe(text);
    expect(friendlyErrorMessage(0, undefined, 'Failed to fetch')).toBe(NETWORK_ERROR_MESSAGE);
  });
});

describe('displayableError', () => {
  it('replaces English text and keeps Vietnamese text', () => {
    expect(displayableError("Cannot read properties of undefined (reading 'id')")).toBe(GENERIC_ERROR_MESSAGE);
    expect(displayableError('Không lưu được.')).toBe('Không lưu được.');
    expect(displayableError(undefined, 'Thử lại.')).toBe('Thử lại.');
  });
});
