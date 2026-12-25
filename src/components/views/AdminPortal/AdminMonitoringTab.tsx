import React from 'react';
import type { AdminPortalState } from './useAdminPortal';
import { formatDate, formatNumber, formatPercent, formatSeconds, formatUsd } from '../../../lib/format';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { AdminWorkspaceStatsCard } from './AdminWorkspaceStatsCard';
import { AdminAiTelemetryCard } from './AdminAiTelemetryCard';
import { AdminRenderJobsCard } from './AdminRenderJobsCard';

const Bar: React.FC<{ percent: number; className?: string }> = ({ percent, className = 'bg-brand-600' }) => (
  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${className}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} /></div>
);
const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <dt className="text-[13px] text-slate-600">{label}</dt>
    <dd className="text-lg font-bold tabular-nums text-slate-900">{children}</dd>
  </div>
);

export const AdminMonitoringTab: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { overview, metrics, aiUsage, budgetPercent } = portal;
  const known = (n?: number | null) => n != null && n >= 0;
  const subjects = Object.entries(overview?.projectsBySubject ?? {}).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
  const most = Math.max(1, ...subjects.map(([, count]) => count));

  return (
    <div className="space-y-4 text-sm text-slate-800">
      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-labelledby="ai-budget-title" className="card space-y-3">
          <h2 id="ai-budget-title" className="heading-section">Chi phí AI tháng này</h2>
          <p className="flex flex-wrap items-baseline gap-2 tabular-nums">
            <span className={`font-bold text-slate-900 ${aiUsage?.estimatedCostUsd != null ? 'text-3xl' : 'text-lg'}`}>{aiUsage?.estimatedCostUsd != null ? formatUsd(aiUsage.estimatedCostUsd, 3) : 'Chưa có đơn giá'}</span>
            <span className="text-slate-600">{aiUsage?.monthlyBudgetUsd != null ? `trên hạn mức ${formatUsd(aiUsage.monthlyBudgetUsd)}${aiUsage.estimatedCostUsd != null ? ` (${Math.round(budgetPercent)}%)` : ''}` : 'Chưa đặt hạn mức'}</span>
          </p>
          <Bar percent={budgetPercent} className={budgetPercent >= 90 ? 'bg-rose-600' : budgetPercent >= 70 ? 'bg-amber-500' : 'bg-brand-600'} />
          <p className="text-[13px] tabular-nums text-slate-600">
            {aiUsage?.budgetPeriodStart ? `Tính từ ${formatDate(aiUsage.budgetPeriodStart) || aiUsage.budgetPeriodStart}` : 'Tính từ đầu tháng'}
            {aiUsage?.allTimeCostUsd != null ? ` · Từ trước tới nay: ${formatUsd(aiUsage.allTimeCostUsd, 3)}` : ''}
          </p>
        </section>
        <section aria-labelledby="queue-title" className="card space-y-3">
          <h2 id="queue-title" className="heading-section">Kết xuất hôm nay</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Fact label="Đang chạy">{metrics?.activeRenderJobs ?? 0}</Fact>
            <Fact label="Hoàn tất">{metrics?.completedToday ?? 0}</Fact>
            <Fact label="Thất bại"><span className={metrics?.failedToday ? 'text-rose-700' : ''}>{metrics?.failedToday ?? 0}</span></Fact>
            <Fact label="Tỷ lệ thành công">{known(metrics?.successRate) ? formatPercent(metrics!.successRate!) : '—'}</Fact>
          </dl>
        </section>
        <section aria-labelledby="server-title" className="card space-y-3">
          <h2 id="server-title" className="heading-section">Tải máy chủ</h2>
          <dl className="space-y-3">
            <Fact label="Bộ xử lý">{metrics && known(metrics.cpuUsage) ? formatPercent(metrics.cpuUsage) : 'Chưa có số liệu'}</Fact>
            <Fact label="Bộ nhớ">{metrics && known(metrics.memoryUsage) ? formatPercent(metrics.memoryUsage) : '—'}</Fact>
          </dl>
          <Bar percent={metrics?.memoryUsage ?? 0} />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-labelledby="ai-work-title" className="card space-y-3 lg:col-span-2">
          <h2 id="ai-work-title" className="heading-section">Dịch vụ AI</h2>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Fact label="Lượt gọi tháng này">{formatNumber(aiUsage?.estimatedAiCalls)}{aiUsage?.failedAiCalls ? <span className="text-sm font-normal text-rose-700"> ({aiUsage.failedAiCalls} lỗi)</span> : null}</Fact>
            <Fact label="Token đã dùng">{formatNumber(aiUsage?.estimatedTokensUsed)}</Fact>
            <Fact label="Thời gian trả lời trung bình">{known(aiUsage?.avgLatencyMs) ? formatSeconds(aiUsage!.avgLatencyMs / 1000) : '—'}</Fact>
          </dl>
          <p className="text-[13px] text-slate-600">Mô hình: <b className="font-semibold text-slate-800">{aiUsage?.modelName || '—'}</b> · Giọng đọc: <b className="font-semibold text-slate-800">{aiUsage?.ttsProvider || 'Giọng đọc tiếng Việt của Google'}</b></p>
        </section>
        <section aria-labelledby="subjects-title" className="card space-y-3">
          <h2 id="subjects-title" className="heading-section">Dự án theo môn</h2>
          {subjects.length === 0 && <p className="text-slate-600">Chưa có dự án nào.</p>}
          <ul className="space-y-2">
            {subjects.map(([subject, count]) => (
              <li key={subject}>
                <p className="flex justify-between gap-2"><span>{formatSubjectByGrade(subject)}</span><span className="tabular-nums">{count} dự án</span></p>
                <Bar percent={(count / most) * 100} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <AdminWorkspaceStatsCard portal={portal} />
      <AdminRenderJobsCard portal={portal} />
      <AdminAiTelemetryCard portal={portal} />
    </div>
  );
};
