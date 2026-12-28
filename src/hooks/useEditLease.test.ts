import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '../services/apiClient';
import { collabService, type Lease } from '../services/collabService';
import { releaseEditLeases, useEditLease } from './useEditLease';

const grant: Lease = { projectId: 'p', resourceType: 'composition', held: true, mine: true, required: true };
afterEach(() => vi.restoreAllMocks());

it('stays read-only before acquisition and after a 403', async () => {
  vi.spyOn(collabService, 'acquireLease').mockRejectedValue(new ApiError('Forbidden', 'FORBIDDEN', 403));
  const hook = renderHook(() => useEditLease('p', 'composition'));
  expect(hook.result.current.canEdit).toBe(false);
  await waitFor(() => expect(hook.result.current.error).toBe('Forbidden'));
  expect(hook.result.current.canEdit).toBe(false);
  hook.unmount();
});

it('returns a late grant before a reopened studio acquires the same lease', async () => {
  let finish!: (lease: Lease) => void;
  const acquire = vi.spyOn(collabService, 'acquireLease')
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValue(grant);
  const release = vi.spyOn(collabService, 'releaseLease').mockResolvedValue(grant);
  const first = renderHook(() => useEditLease('p', 'composition'));
  await waitFor(() => expect(acquire).toHaveBeenCalledTimes(1));
  first.unmount();
  const reopened = renderHook(() => useEditLease('p', 'composition'));
  expect(reopened.result.current.canEdit).toBe(false);
  await act(async () => finish(grant));
  expect(reopened.result.current.canEdit).toBe(true);
  expect(release.mock.invocationCallOrder[0]).toBeLessThan(acquire.mock.invocationCallOrder[1]);
  await act(async () => reopened.unmount());
  expect(release).toHaveBeenCalledTimes(2);
});

it('gives a held lease back at once on sign-out, while the session can still do it', async () => {
  vi.spyOn(collabService, 'acquireLease').mockResolvedValue(grant);
  const release = vi.spyOn(collabService, 'releaseLease').mockResolvedValue(grant);
  const hook = renderHook(() => useEditLease('p', 'composition'));
  await waitFor(() => expect(hook.result.current.canEdit).toBe(true));
  releaseEditLeases();
  expect(release).toHaveBeenCalledWith('p', 'composition');
  await act(async () => hook.unmount());
  expect(release).toHaveBeenCalledTimes(1);
});
