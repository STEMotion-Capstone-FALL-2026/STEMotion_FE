import type { AiProviderReached, AiUsageSummary } from '../../../services/adminService';
import { formatDate, formatDateTime, formatNumber, formatPercent, formatUsd } from '../../../lib/format';
import { Loading } from '../../ui/States';

/** How sure we are that a failed call cost money, worded for an admin. */
const REACHED: Record<AiProviderReached, { text: string; className: string; title: string }> = {
  NO: { text: 'Không tốn phí', className: 'badge badge-neutral', title: 'Lỗi xảy ra trước khi gọi tới nhà cung cấp AI, nên không bị tính tiền.' },
  YES: { text: 'Có thể tốn phí', className: 'badge badge-danger', title: 'Nhà cung cấp AI đã trả lời nhưng kết quả bị từ chối: lượt này có thể đã bị tính tiền mà không ghi được token.' },
  MAYBE: { text: 'Không rõ', className: 'badge badge-warn', title: 'Không xác định được lỗi xảy ra trước hay sau khi gọi nhà cung cấp AI.' },
};

const usd = (value: number | null | undefined) => (value == null ? '—' : formatUsd(Number(value), 4));

interface Props {
  summary: AiUsageSummary | null;
  loading: boolean;
}

/** Success rate, failures by reason and per-model cost for the selected range (GET /admin/ai-usage/summary). */
export function AiUsageSummaryPanel({ summary, loading }: Props) {
  if (loading && !summary) return <Loading what="kết quả gọi AI" />;
  if (!summary) return null;
  const models = Array.isArray(summary.models) ? summary.models : [];
  const failures = Array.isArray(summary.failures) ? summary.failures : [];
  const facts = [
    { label: 'Tỷ lệ thành công', value: summary.successRatePercent == null ? '—' : formatPercent(summary.successRatePercent), note: `${summary.succeeded ?? 0}/${(summary.succeeded ?? 0) + (summary.failed ?? 0)} lượt đã kết thúc` },
    { label: 'Lượt lỗi', value: String(summary.failed ?? 0), note: summary.pending > 0 ? `${summary.pending} lượt chưa kết thúc` : 'Không có lượt treo', bad: summary.failed > 0 },
    { label: 'Token gửi / nhận', value: `${formatNumber(summary.tokensIn)} / ${formatNumber(summary.tokensOut)}`, note: 'Chỉ tính lượt thành công' },
    { label: 'Chi phí đã biết', value: usd(summary.knownCostUsd), note: summary.succeededWithoutPrice > 0 ? `${summary.succeededWithoutPrice} lượt chưa có đơn giá` : 'Mọi lượt thành công đều có giá' },
  ];

  return (
    <section aria-label="Kết quả gọi AI" className="space-y-3 text-sm text-slate-800">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className="panel !p-3">
            <dt className="text-[13px] text-slate-600">{fact.label}</dt>
            <dd className={`text-lg font-bold tabular-nums ${fact.bad ? 'text-rose-700' : 'text-slate-900'}`}>{fact.value}</dd>
            <dd className="text-[13px] tabular-nums text-slate-600">{fact.note}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3 lg:grid-cols-5">
        <div className="panel space-y-2.5 lg:col-span-2">
          <h3 className="heading-group">Mô hình đã dùng</h3>
          {models.length === 0 && <p className="text-slate-600">Chưa có lượt gọi AI thành công trong khoảng này.</p>}
          <ul className="space-y-2.5">
            {models.map((m) => (
              <li key={m.model}>
                <p className="flex flex-wrap items-center justify-between gap-x-2">
                  <span className="font-semibold text-slate-900" title={m.model}>{m.shortName || m.model}</span>
                  <span className="tabular-nums text-slate-600">{m.provider} · {m.calls} lượt · {usd(m.costUsd)}</span>
                </p>
                <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(0, Math.min(100, m.costSharePercent ?? 0))}%` }} /></div>
                <p className="mt-0.5 text-[13px] tabular-nums text-slate-600">{m.costSharePercent == null ? 'Chưa có đơn giá' : `${formatPercent(m.costSharePercent)} chi phí`}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel space-y-2.5 lg:col-span-3">
          <h3 className="heading-group">Lỗi theo nguyên nhân</h3>
          {failures.length === 0 ? <p className="text-slate-600">Không có lượt gọi AI nào bị lỗi trong khoảng này.</p> : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="data-table">
                <thead><tr><th>Nguyên nhân</th><th className="text-right">Lượt</th><th>Chi phí</th><th>Gần nhất</th></tr></thead>
                <tbody>
                  {failures.map((f) => {
                    const reached = REACHED[f.providerReached] ?? REACHED.MAYBE;
                    return (
                      <tr key={`${f.code}:${f.providerCode ?? ''}`} title={`Mã lỗi: ${f.code}${f.providerCode ? ` · ${f.providerCode}` : ''}`}>
                        <td>{f.label}</td>
                        <td className="text-right font-semibold tabular-nums">{f.calls}</td>
                        <td><span title={reached.title} className={reached.className}>{reached.text}</span></td>
                        <td className="whitespace-nowrap tabular-nums">{formatDateTime(f.lastAt) || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <p className="text-[13px] text-slate-600">Từ {formatDate(summary.from) || summary.from} đến {formatDate(summary.to) || summary.to}. Lượt lỗi không ghi được token, nên chi phí trên trang của nhà cung cấp có thể cao hơn.</p>
    </section>
  );
}
