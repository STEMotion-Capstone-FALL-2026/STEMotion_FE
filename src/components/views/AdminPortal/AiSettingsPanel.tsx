import React, { useCallback, useEffect, useState } from 'react';
import { formatUsd } from '../../../lib/format';
import { RefreshCw } from 'lucide-react';
import { collabService, AiSettings } from '../../../services/collabService';
import { notifyError, notifySuccess } from '../../../lib/toast';
import { Notice } from '../../ui/Notice';
import { Spinner } from '../../ui/States';

const csv = (values: string[]) => values.join(', ');
const list = (text: string) => text.split(',').map(v => v.trim()).filter(Boolean);

const PROVIDER_PRESETS = ['openai', 'gemini', 'anthropic'];
const MODEL_PRESETS = ['gpt-4o-mini', 'gpt-4.1', 'gpt-4o', 'gemini-2.5-flash', 'gemini-2.5-pro'];
const VOICE_PRESETS: Array<{ id: string; label: string }> = [
  { id: 'vi-VN-HoaiMyNeural', label: 'Hoài My (nữ)' },
  { id: 'vi-VN-NamMinhNeural', label: 'Nam Minh (nam)' },
  { id: 'banmai', label: 'Ban Mai, FPT (nữ)' },
  { id: 'leminh', label: 'Lê Minh, FPT (nam)' },
];

const toggleToken = (currentCsv: string, token: string): string => {
  const items = list(currentCsv);
  const exists = items.some((v) => v.toLowerCase() === token.toLowerCase());
  const next = exists
    ? items.filter((v) => v.toLowerCase() !== token.toLowerCase())
    : [...items, token];
  return csv(next);
};

const hasToken = (currentCsv: string, token: string): boolean =>
  list(currentCsv).some((v) => v.toLowerCase() === token.toLowerCase());

/**
 * UC-34: the Admin sets the allowed AI/TTS providers, models and voices with a monthly budget and a
 * per-clip cap (defaults USD 20.00 and USD 0.50). Provider secrets stay on the server.
 */
export const AiSettingsPanel: React.FC = () => {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [form, setForm] = useState({ providers: '', models: '', voices: '', monthly: '', perClip: '' });
  const [busy, setBusy] = useState(false);

  const fill = (s: AiSettings) => {
    setSettings(s);
    setForm({ providers: csv(s.allowedAiProviders), models: csv(s.allowedModels), voices: csv(s.allowedVoices),
      monthly: String(s.monthlyBudgetUsd), perClip: String(s.perClipCapUsd) });
  };

  const load = useCallback(async () => {
    try { fill(await collabService.aiSettings()); }
    catch (e) { notifyError(e, 'Không tải được cấu hình AI. Hãy tải lại trang.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || busy) return;
    setBusy(true);
    try {
      const next = await collabService.saveAiSettings({
        baseRevision: settings.revision,
        allowedAiProviders: list(form.providers),
        allowedModels: list(form.models),
        allowedVoices: list(form.voices),
        monthlyBudgetUsd: Number(form.monthly),
        perClipCapUsd: Number(form.perClip),
      });
      fill(next);
      notifySuccess('Đã lưu cấu hình AI.');
    } catch (err) {
      notifyError(err, 'Không lưu được cấu hình AI. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const spentRatio = settings && settings.monthlyBudgetUsd > 0 ? Math.min(1, settings.spentThisMonthUsd / settings.monthlyBudgetUsd) : 0;

  /** A list typed by hand, with the usual values one click away. */
  const allowed = (key: 'providers' | 'models' | 'voices', label: string, hint: string, presets: { id: string; label: string }[], className = '') => (
    <div className={className}>
      <label className="block"><span className="field-label">{label}</span>
        <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="field" aria-describedby={`${key}-hint`} />
      </label>
      <p id={`${key}-hint`} className="field-hint">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <button key={preset.id} type="button" aria-pressed={hasToken(form[key], preset.id)} onClick={() => setForm((f) => ({ ...f, [key]: toggleToken(f[key], preset.id) }))} className="choice" title={preset.id}>{preset.label}</button>
        ))}
      </div>
    </div>
  );
  const plain = (ids: string[]) => ids.map((id) => ({ id, label: id }));

  return (
    <section className="card space-y-4 text-sm text-slate-800" aria-label="AI và ngân sách">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="heading-section">AI, giọng đọc và ngân sách</h2>
          <p className="text-slate-600">Chọn dịch vụ được phép dùng và mức chi tối đa. Khóa bí mật của nhà cung cấp nằm trên máy chủ, không hiện ở đây.</p>
        </div>
        <button type="button" disabled={busy} onClick={() => void load()} className="btn btn-ghost btn-sm">{busy ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới</button>
      </div>
      {settings && (
        <div className="panel space-y-2">
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span>Đã dùng tháng này: <b className="tabular-nums">{formatUsd(settings.spentThisMonthUsd)}</b> trên {formatUsd(Number(settings.monthlyBudgetUsd))}</span>
            <span className={`badge ${spentRatio >= 1 ? 'badge-danger' : spentRatio >= 0.8 ? 'badge-warn' : 'badge-success'}`}>{spentRatio >= 1 ? 'Đã hết ngân sách' : spentRatio >= 0.8 ? 'Sắp hết ngân sách' : `Trong hạn mức (${Math.round(spentRatio * 100)}%)`}</span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(spentRatio * 100)} aria-label="Tỷ lệ ngân sách đã dùng">
            <div className={`h-full rounded-full ${spentRatio >= 1 ? 'bg-rose-600' : spentRatio >= 0.8 ? 'bg-amber-500' : 'bg-brand-600'}`} style={{ width: `${spentRatio * 100}%` }} />
          </div>
          {spentRatio >= 1 && <Notice tone="error">AI không chạy nữa cho tới khi tăng ngân sách hoặc sang tháng mới.</Notice>}
        </div>
      )}
      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <fieldset disabled={busy || !settings} className="contents">
          {allowed('providers', 'Nhà cung cấp AI được phép', 'Ngăn cách bằng dấu phẩy.', plain(PROVIDER_PRESETS))}
          {allowed('models', 'Mô hình được phép', 'Để trống là cho phép mọi mô hình.', plain(MODEL_PRESETS))}
          {allowed('voices', 'Giọng đọc được phép', 'Để trống là cho phép mọi giọng.', VOICE_PRESETS, 'md:col-span-2')}
          <label className="block"><span className="field-label field-required">Ngân sách mỗi tháng (USD)</span>
            <input type="number" min="0" step="0.01" value={form.monthly} onChange={e => setForm({ ...form, monthly: e.target.value })} className="field" required /></label>
          <label className="block"><span className="field-label field-required">Mức chi tối đa mỗi video (USD)</span>
            <input type="number" min="0" step="0.01" value={form.perClip} onChange={e => setForm({ ...form, perClip: e.target.value })} className="field" required /></label>
          <div className="flex justify-end md:col-span-2">
            <button type="submit" className="btn btn-primary">{busy ? 'Đang lưu…' : 'Lưu cấu hình'}</button>
          </div>
        </fieldset>
      </form>
    </section>
  );
};
