import React from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import type { AiProviderReached, AiUsageSummary } from '../../../services/adminService';

/** How sure we are that a failed call cost money, worded for an admin. */
const REACHED: Record<AiProviderReached, { text: string; className: string; title: string }> = {
  NO: {
    text: 'Không tốn phí',
    className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    title: 'Lỗi xảy ra trước khi gọi tới nhà cung cấp AI, nên không bị tính tiền.',
  },
  YES: {
    text: 'Có thể tốn phí',
    className: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
    title: 'Nhà cung cấp AI đã trả lời nhưng kết quả bị từ chối: lượt này có thể đã bị tính tiền mà không ghi được token.',
  },
  MAYBE: {
    text: 'Không rõ',
    className: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    title: 'Không xác định được lỗi xảy ra trước hay sau khi gọi nhà cung cấp AI.',
  },
};

function rateClass(rate: number | null | undefined): string {
  if (rate == null) return 'text-slate-400';
  if (rate >= 90) return 'text-emerald-600 dark:text-emerald-400';
  if (rate >= 60) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

function usd(value: number | null | undefined, digits = 4): string {
  return value == null ? '—' : `$${Number(value).toFixed(digits)}`;
}

interface Props {
  summary: AiUsageSummary | null;
  loading: boolean;
}

/** Success rate, failures by reason and per-model cost for the selected range (GET /admin/ai-usage/summary). */
export function AiUsageSummaryPanel({ summary, loading }: Props) {
  if (loading && !summary) {
    return (
      <div className="py-6 text-center text-slate-500 dark:text-slate-400 text-xs">
        <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-indigo-600 dark:text-indigo-400" />
        Đang tải báo cáo thành công/lỗi...
      </div>
    );
  }
  if (!summary) return null;

  const models = Array.isArray(summary.models) ? summary.models : [];
  const failures = Array.isArray(summary.failures) ? summary.failures : [];
  const finished = (summary.succeeded ?? 0) + (summary.failed ?? 0);
  const rate = summary.successRatePercent;

  return (
    <section aria-label="Báo cáo thành công và lỗi AI" className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tỉ lệ thành công</div>
          <div className={`text-lg font-extrabold mt-0.5 tabular-nums ${rateClass(rate)}`}>
            {rate == null ? '—' : `${rate}%`}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
            {summary.succeeded ?? 0}/{finished} lượt đã kết thúc
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Lượt lỗi</div>
          <div className={`text-lg font-extrabold mt-0.5 tabular-nums ${summary.failed > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
            {summary.failed ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
            {summary.pending > 0 ? `${summary.pending} lượt chưa kết thúc` : 'Không có lượt treo'}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Token (vào / ra)</div>
          <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 font-mono tabular-nums">
            {(summary.tokensIn ?? 0).toLocaleString()} / {(summary.tokensOut ?? 0).toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">Chỉ tính lượt thành công</div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Chi phí đã biết</div>
          <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">{usd(summary.knownCostUsd)}</div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            {summary.succeededWithoutPrice > 0
              ? `${summary.succeededWithoutPrice} lượt chưa có đơn giá`
              : 'Mọi lượt thành công đều có giá'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">Model thực tế đã dùng</h3>
          {models.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Chưa có lượt gọi AI thành công trong khoảng này.</p>
          ) : (
            <ul className="space-y-2.5">
              {models.map((m) => (
                <li key={m.model} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400" title={m.model}>{m.shortName || m.model}</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {m.provider} · {m.calls} lượt · {usd(m.costUsd)}
                    </span>
                  </div>
                  <div className="mt-1 w-full bg-slate-200/70 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(0, Math.min(100, m.costSharePercent ?? 0))}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                    {m.costSharePercent == null ? 'Chưa có đơn giá' : `${m.costSharePercent}% chi phí`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-3 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            {failures.length === 0
              ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              : <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
            <span>Lỗi theo nguyên nhân</span>
          </h3>
          {failures.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Không có lượt gọi AI nào bị lỗi trong khoảng này.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                    <th className="py-2 pr-3">Nguyên nhân</th>
                    <th className="py-2 px-3 text-right">Lượt</th>
                    <th className="py-2 px-3">Chi phí</th>
                    <th className="py-2 pl-3">Gần nhất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {failures.map((f) => {
                    const reached = REACHED[f.providerReached] ?? REACHED.MAYBE;
                    return (
                      <tr key={`${f.code}:${f.providerCode ?? ''}`}>
                        <td className="py-2 pr-3">
                          <div className="text-slate-800 dark:text-slate-200">{f.label}</div>
                          <div className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                            {f.code}{f.providerCode ? ` · ${f.providerCode}` : ''}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-rose-700 dark:text-rose-400 tabular-nums">{f.calls}</td>
                        <td className="py-2 px-3">
                          <span title={reached.title} className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${reached.className}`}>
                            {reached.text}
                          </span>
                        </td>
                        <td className="py-2 pl-3 font-mono text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {f.lastAt ? f.lastAt.slice(0, 16) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
        Khoảng {summary.from} → {summary.to} ({summary.timezone}). Lượt lỗi không ghi được token, nên chi phí trên trang OpenAI có thể cao hơn chi phí đã biết ở đây.
      </p>
    </section>
  );
}
