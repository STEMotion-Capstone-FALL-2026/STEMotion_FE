import { afterEach, describe, expect, it, vi } from 'vitest';
import { workspaceApplicationService } from './workspaceApplicationService';

describe('workspaceApplicationService', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  const reply = (status: number, payload: unknown) =>
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: String(status),
      headers: new Headers(),
      text: () => Promise.resolve(JSON.stringify(payload)),
    } as unknown as Response);

  it('submit posts to /public/workspace-applications without a token', async () => {
    localStorage.setItem('stemotion_access_token', 'secret');
    const fetchMock = reply(202, { status: 'RECEIVED' });
    global.fetch = fetchMock;
    await workspaceApplicationService.submit({
      organizationName: 'THPT Nguyễn Du', teamName: 'Tổ KHTN', contactName: 'Nguyễn Thị Lan',
      contactEmail: 'lan.nguyen@gmail.com', contactPhone: '0901234567', contactRole: 'WRITER', purpose: 'Video',
      members: [], website: '',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/public\/workspace-applications$/);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('approve and reject send the version', async () => {
    const fetchMock = reply(200, { id: 'a1' });
    global.fetch = fetchMock;
    await workspaceApplicationService.approve('a1', 3);
    await workspaceApplicationService.reject('a1', 4, 'Thiếu thông tin');
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/admin\/workspace-applications\/a1\/approve$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ version: 3 });
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/admin\/workspace-applications\/a1\/reject$/);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ version: 4, reason: 'Thiếu thông tin' });
  });
});
