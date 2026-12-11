import React from 'react';
import {
  Cpu,
  HardDrive,
  Sparkles,
  Clock,
  DollarSign,
  Video,
} from 'lucide-react';
import { SUBJECT_LABELS } from './adminConstants';
import type { AdminPortalState } from './useAdminPortal';
import { AdminWorkspaceStatsCard } from './AdminWorkspaceStatsCard';
import { AdminAiTelemetryCard } from './AdminAiTelemetryCard';
import { AdminRenderJobsCard } from './AdminRenderJobsCard';

export const AdminMonitoringTab: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { overview, metrics, aiUsage, budgetPercent } = portal;

  const budgetBarClass =
    budgetPercent >= 90
      ? 'bg-rose-500'
      : budgetPercent >= 70
      ? 'bg-amber-500'
      : 'bg-indigo-600 dark:bg-indigo-500';

  return (
    <div className="space-y-4">
      {/* Row 1: Asymmetric Bento KPI Grid (Hero 5 cols + Secondary Trio 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Featured Hero KPI: AI Cost & Monthly Cap */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Chi Phí &amp; Hạn Mức AI (Monthly Cap)
              </span>
              <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
                <DollarSign className="w-4 h-4" />
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {aiUsage?.estimatedCostUsd != null ? `$${aiUsage.estimatedCostUsd.toFixed(3)}` : '—'}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                / {aiUsage?.monthlyBudgetUsd != null ? `$${aiUsage.monthlyBudgetUsd.toFixed(2)}` : 'Chưa cấu hình hạn mức'}
              </span>
              {aiUsage?.monthlyBudgetUsd != null && (
                <span className="ml-auto px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {Math.round(budgetPercent)}%
                </span>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className={`${budgetBarClass} h-full rounded-full transition-all duration-500`}
                style={{ width: `${Math.min(100, Math.max(0, budgetPercent))}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums">
              {aiUsage?.budgetPeriodStart ? `Từ ${aiUsage.budgetPeriodStart}` : 'Tháng này'}
              {aiUsage?.allTimeCostUsd != null ? ` • Từ trước tới nay: $${aiUsage.allTimeCostUsd.toFixed(3)}` : ''}
            </p>
          </div>
        </div>

        {/* Secondary KPI Cluster */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* CPU & JVM RAM */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tải CPU &amp; Bộ nhớ JVM
              </span>
              <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400">
                <Cpu className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {metrics && metrics.cpuUsage >= 0 ? `${metrics.cpuUsage}%` : 'Chưa có số liệu'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                CPU • RAM {metrics?.memoryUsage != null && metrics.memoryUsage >= 0 ? `${metrics.memoryUsage}%` : '—'}
              </div>
            </div>
            <div className="mt-3 w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, metrics?.memoryUsage ?? 0))}%` }}
              />
            </div>
          </div>

          {/* Render Queue */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Hàng Đợi Render
              </span>
              <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400">
                <Video className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {metrics?.activeRenderJobs ?? 0} đang chạy
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 tabular-nums">
                • {metrics?.completedToday ?? 0} hoàn tất hôm nay
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
              Lỗi: <b className="text-rose-600 dark:text-rose-400">{metrics?.failedToday ?? 0}</b> • Đạt:{' '}
              <b className="text-emerald-600 dark:text-emerald-400">
                {metrics?.successRate === -1 || metrics?.successRate == null ? '—' : `${metrics.successRate}%`}
              </b>
            </p>
          </div>

          {/* Storage */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ổ Đĩa Máy Chủ
              </span>
              <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400">
                <HardDrive className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {metrics?.storageUsedGb ?? 0} GB
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">đã dùng</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              Dung lượng đã dùng của ổ đĩa nơi máy chủ ứng dụng chạy (gồm cả hệ điều hành), không riêng media.
            </p>
          </div>
        </div>
      </div>

      {/* Row 2: Bento Analytics (8 cols AI Telemetry + 4 cols STEM Subject Chart) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Giám Sát Chi Phí &amp; Hiệu Năng AI</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Theo dõi lưu lượng sinh kịch bản AI, thẩm định sư phạm &amp; tổng hợp giọng đọc tiếng Việt.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold border border-indigo-200/80 dark:border-indigo-800/70">
              {aiUsage?.modelName || '—'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-colors">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tổng Dự Án STEM</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {aiUsage?.totalProjects ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-colors">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Phiên Bản Kịch Bản</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {aiUsage?.totalScriptVersions ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-colors">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Phân Cảnh Đã Sinh</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {aiUsage?.totalScenesGenerated ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-colors">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Độ Trễ AI TB (SLA &lt; 15s)</div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1 tabular-nums">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{aiUsage?.avgLatencyMs != null && aiUsage.avgLatencyMs >= 0 ? `${(aiUsage.avgLatencyMs / 1000).toFixed(1)}s` : '—'}</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="tabular-nums">
              Lượt gọi AI tháng này:{' '}
              <b className="text-slate-900 dark:text-white">{aiUsage?.estimatedAiCalls ?? 0} requests</b>
              {aiUsage?.failedAiCalls ? <span className="text-rose-600 dark:text-rose-400"> ({aiUsage.failedAiCalls} lỗi)</span> : null} •{' '}
              <b className="text-slate-900 dark:text-white">
                {(aiUsage?.estimatedTokensUsed ?? 0).toLocaleString()} tokens
              </b>
            </div>
            <div className="flex items-center gap-1.5">
              <span>Voice Engine:</span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 font-bold">
                {aiUsage?.ttsProvider || 'Google Vietnamese TTS (unified_vi_v3)'}
              </span>
            </div>
          </div>
        </div>

        {/* STEM Subject Distribution */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Phân Bổ Học Liệu Theo 5 Môn STEM
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Độ phủ học liệu theo 5 lĩnh vực STEM.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            {(['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'] as const).map(
              (subj) => {
                const count = overview?.projectsBySubject?.[subj] ?? 0;
                const total = Math.max(1, aiUsage?.totalProjects ?? 1);
                const pct = Math.min(100, Math.round((count / total) * 100));
                const meta = SUBJECT_LABELS[subj];
                return (
                  <div key={subj} className="space-y-1">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {meta.label}{' '}
                        <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                          ({meta.pillar})
                        </span>
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {count} dự án
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-600 dark:bg-indigo-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(count > 0 ? 12 : 3, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Data Tables */}
      <AdminWorkspaceStatsCard portal={portal} />
      <AdminAiTelemetryCard portal={portal} />
      <AdminRenderJobsCard portal={portal} />
    </div>
  );
};
