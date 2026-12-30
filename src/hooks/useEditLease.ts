import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../services/apiClient';
import { collabService, Lease, LeaseType } from '../services/collabService';
import { notifyError } from '../lib/toast';

/** Renew well inside the 90 s expiry (D16/D17). */
export const LEASE_RENEW_MS = 30_000;

export interface EditLeaseState {
  /** True when this user may save: they hold the lease, or the project does not need one and nobody else holds it. */
  canEdit: boolean;
  /** Someone else is editing: the studio opens read-only. */
  heldBy: string | null;
  lease: Lease | null;
  error: string | null;
  retry: () => void;
}

// Keep releases from an earlier mount ahead of reacquisition of the same resource.
const pending = new Map<string, Promise<void>>();
function enqueue(key: string, operation: () => Promise<void>) {
  const next = (pending.get(key) ?? Promise.resolve()).then(operation);
  pending.set(key, next);
  void next.finally(() => { if (pending.get(key) === next) pending.delete(key); });
}

/** Gives back every lease this page holds. */
const held = new Set<() => void>();

/**
 * Releases the leases straight away, for sign-out: the clean-up of a closing studio runs after the
 * session is gone, when the server no longer accepts it.
 */
export function releaseEditLeases(): void {
  for (const release of [...held]) release();
}

export function useEditLease(projectId: string | null | undefined, type: LeaseType, enabled = true): EditLeaseState {
  const [attempt, setAttempt] = useState(0);
  const session = useMemo(() => ({ projectId, type, enabled, attempt }), [projectId, type, enabled, attempt]);
  const [result, setResult] = useState<{
    session: typeof session; lease: Lease | null; heldBy: string | null; error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!session.projectId || !session.enabled) return;
    const id = session.projectId;
    const key = session.type + ':' + id;
    let active = true;
    let mine = false;
    let timer: number;
    const acquire = () => enqueue(key, async () => {
      if (!active) return;
      try {
        const lease = await collabService.acquireLease(id, session.type);
        mine = lease.mine;
        if (active) setResult({ session, lease, heldBy: null, error: null });
      } catch (e) {
        if (active) {
          const held = e instanceof ApiError && e.code === 'EDIT_LEASE_HELD';
          const errMsg = held ? null : e instanceof Error ? e.message : 'Không lấy được quyền chỉnh sửa. Hãy tải lại trang.';
          if (errMsg) notifyError(e, 'Không lấy được quyền chỉnh sửa. Hãy tải lại trang.');
          setResult({ session, lease: null, heldBy: held ? e.details?.holderName || 'Một thành viên khác' : null,
            error: errMsg });
        }
      }
      if (active) timer = window.setTimeout(acquire, LEASE_RENEW_MS);
    });
    acquire();
    const releaseNow = () => {
      if (!mine) return;
      mine = false;
      void collabService.releaseLease(id, session.type).catch(() => undefined);
    };
    held.add(releaseNow);
    const stop = () => {
      if (!active) return;
      active = false;
      window.clearTimeout(timer);
      enqueue(key, async () => {
        if (mine) await collabService.releaseLease(id, session.type).catch(() => undefined);
      });
    };
    window.addEventListener('pagehide', stop);
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) setAttempt(a => a + 1);
    };
    window.addEventListener('pageshow', resume);
    return () => {
      held.delete(releaseNow);
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [session]);

  const current = result?.session === session ? result : null;
  const lease = current?.lease ?? null;
  const canEdit = Boolean(lease && (lease.mine || (!lease.required && !lease.held)));
  return { canEdit, heldBy: current?.heldBy ?? null, lease, error: current?.error ?? null,
    retry: () => setAttempt(a => a + 1) };
}
