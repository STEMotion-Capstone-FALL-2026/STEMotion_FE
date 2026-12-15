import { afterEach, describe, expect, it, vi } from 'vitest';
import { workspaceApplicationService } from './workspaceApplicationService';
import { workspaceService } from './workspaceService';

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

  /** Same as the plain create path: the list is fetched again, but a lookup already running is not cancelled. */
  it('creating from an application refreshes the workspace list without cancelling a running lookup', async () => {
    let answerMine: (r: Response) => void = () => {};
    const created = { id: 'w2', name: 'THPT Nguyễn Du · Tổ KHTN' };
    const ok = (payload: unknown) => ({
      ok: true, status: 200, statusText: '200', headers: new Headers(),
      text: () => Promise.resolve(JSON.stringify(payload)),
    } as unknown as Response);
    global.fetch = vi.fn((url: RequestInfo | URL) => String(url).endsWith('/workspaces/mine')
      ? new Promise<Response>((resolve) => { answerMine = resolve; })
      : Promise.resolve(ok(created))) as unknown as typeof fetch;

    const lookup = workspaceService.resolveActiveWorkspaceId();
    await workspaceApplicationService.createWorkspace('a1', {
      name: created.name, leaderUserId: 'u0', leaderRole: 'WRITER', members: [],
    });
    answerMine(ok([{ id: 'w1', name: 'Tổ cũ' }]));
    await expect(lookup).resolves.toBe('w1');
  });
});
