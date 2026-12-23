import { useEffect, useState, useRef } from 'react';
import { scriptService } from '../../services/scriptService';
import { stemMutationKey } from '../../services/stemClient';
import { StemErrorNotice } from './StemErrorNotice';
import { notifySuccess } from '../../lib/toast';
import type { WorkspaceStemSettings } from '../../types/stem';

const MODES: { value: WorkspaceStemSettings['mode']; label: string; effect: string }[] = [
  { value: 'ADVISORY', label: 'Khuyến nghị', effect: 'Hồ sơ STEM còn thiếu thì hiện nhắc nhở, kịch bản vẫn gửi duyệt được.' },
  { value: 'STRICT', label: 'Bắt buộc', effect: 'Hồ sơ STEM phải đủ thì kịch bản mới gửi duyệt được.' },
  { value: 'OFF', label: 'Tắt', effect: 'Không kiểm tra hồ sơ STEM.' },
];

/**
 * How strictly the workspace checks STEM briefs. Its Leader (or an Admin) decides; the backend checks who asks.
 * The policy itself is not chosen here: each brief takes the one for the education level of its grade.
 */
export function StemWorkspaceSettings({
  workspaceId,
  canChange = false,
}: {
  workspaceId: string;
  canChange?: boolean;
}) {
  const [settings, setSettings] = useState<WorkspaceStemSettings | null>(null);
  const [mode, setMode] = useState<WorkspaceStemSettings['mode']>('ADVISORY');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const retry = useRef<{ payload: string; key: string } | null>(null);

  useEffect(() => {
    let current = true;
    setSettings(null);
    setError(null);
    scriptService
      .getWorkspaceStemSettings(workspaceId)
      .then((loaded) => {
        if (!current) return;
        setSettings(loaded);
        setMode(loaded.mode);
      })
      .catch((err) => current && setError(err));
    return () => {
      current = false;
    };
  }, [workspaceId, reload]);

  const save = async () => {
    if (!settings || busy || error || mode === settings.mode) return;
    const payload = JSON.stringify([settings.modeRevision, mode]);
    if (retry.current?.payload !== payload) retry.current = { payload, key: stemMutationKey() };
    setBusy(true);
    try {
      const updated = await scriptService.saveWorkspaceStemSettings(workspaceId, {
        ...settings,
        mode,
        baseRevision: settings.modeRevision,
        idempotencyKey: retry.current.key,
      });
      setSettings(updated);
      setMode(updated.mode);
      retry.current = null;
      notifySuccess(`Đã đổi mức kiểm tra hồ sơ STEM thành "${MODES.find((m) => m.value === updated.mode)?.label}".`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const shown = MODES.find((m) => m.value === mode);
  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[13px]">
      <StemErrorNotice error={error} onReload={() => setReload((n) => n + 1)} onRetryReady={() => setError(null)} />
      {settings && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex items-center gap-2 font-bold text-slate-800">
            Mức kiểm tra hồ sơ STEM
            <select
              value={mode}
              disabled={!canChange || busy || Boolean(error)}
              onChange={(e) => setMode(e.target.value as WorkspaceStemSettings['mode'])}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-normal disabled:bg-slate-100"
            >
              {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          {canChange && mode !== settings.mode && (
            <button type="button" onClick={() => void save()} disabled={busy || Boolean(error)} className="rounded-lg bg-slate-900 px-3 py-1 font-bold text-white disabled:opacity-50">
              {busy ? 'Đang lưu…' : 'Lưu'}
            </button>
          )}
          <span className="text-slate-600">{shown?.effect}</span>
        </div>
      )}
    </section>
  );
}
