import React from 'react';
import {
  Cpu,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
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

  return (
    <div className="space-y-6">
      {/* Row 1: Host Resource & Render Queue KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Tải CPU & Bộ nhớ JVM</span>
            <Cpu className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {metrics && metrics.cpuUsage >= 0 ? `${metrics.cpuUsage}%` : 'Chưa có số liệu'}
            </span>
            <span className="text-xs text-slate-500">
              CPU • RAM {metrics?.memoryUsage != null && metrics.memoryUsage >= 0 ? `${metrics.memoryUsage}%` : '—'}
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(0, metrics?.memoryUsage ?? 0))}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Hàng Đợi Render (BullMQ / Worker)</span>
            <Video className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {metrics?.activeRenderJobs ?? 0} đang chạy
            </span>
            <span className="text-xs text-emerald-600 font-bold">
              • {metrics?.completedToday ?? 0} hoàn tất
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Lỗi hôm nay: <b className="text-rose-600">{metrics?.failedToday ?? 0}</b> • Tỉ lệ thành công:{' '}
            <b className="text-emerald-600">
              {metrics?.successRate === -1 || metrics?.successRate == null ? '—' : `${metrics.successRate}%`}
            </b>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Dung Lượng Lưu Trữ Video & Audio</span>
            <HardDrive className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {metrics?.storageUsedGb ?? 0} GB
            </span>
            <span className="text-xs text-slate-400">đã sử dụng</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Bao gồm MP4 1080p, cache TTS MP3 & SVG/PNG minh họa.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Chi Phí & Hạn Mức AI (Monthly Cap)</span>
            <DollarSign className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {aiUsage?.estimatedCostUsd != null ? `$${aiUsage.estimatedCostUsd.toFixed(3)}` : '—'}
            </span>
            <span className="text-xs text-slate-400">
              / {aiUsage?.monthlyBudgetUsd != null ? `$${aiUsage.monthlyBudgetUsd.toFixed(2)}` : 'Chưa cấu hình hạn mức'}
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all"
              style={{ width: `${budgetPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {aiUsage?.budgetPeriodStart ? `Từ ${aiUsage.budgetPeriodStart}` : 'Tháng này'}
            {aiUsage?.allTimeCostUsd != null ? ` • Từ trước tới nay: $${aiUsage.allTimeCostUsd.toFixed(3)}` : ''}
          </p>
        </div>
      </div>

      {/* Row 2: AI Usage & Cost Accounting + STEM Subject Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Giám Sát Chi Phí & Hiệu Năng AI (AI_Request Telemetry — FE-17)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Theo dõi lưu lượng sinh kịch bản AI, thẩm định sư phạm & tổng hợp giọng đọc tiếng Việt.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold border border-indigo-200">
              {aiUsage?.modelName || '—'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Tổng Dự Án STEM</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                {aiUsage?.totalProjects ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Phiên Bản Kịch Bản</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                {aiUsage?.totalScriptVersions ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Phân Cảnh Đã Sinh</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                {aiUsage?.totalScenesGenerated ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] text-slate-500">Độ Trễ AI TB (SLA &lt; 15s)</div>
              <div className="text-lg font-extrabold text-emerald-600 mt-0.5 flex items-center gap-1">
                <Clock className="w-4 h-4" />
                <span>{aiUsage?.avgLatencyMs != null && aiUsage.avgLatencyMs >= 0 ? `${(aiUsage.avgLatencyMs / 1000).toFixed(1)}s` : '—'}</span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              Lượt gọi AI tháng này:{' '}
              <b className="text-slate-900">{aiUsage?.estimatedAiCalls ?? 0} requests</b>
              {aiUsage?.failedAiCalls ? <span className="text-rose-600"> ({aiUsage.failedAiCalls} lỗi)</span> : null} •{' '}
              <b className="text-slate-900">
                {(aiUsage?.estimatedTokensUsed ?? 0).toLocaleString()} tokens
              </b>
            </div>
            <div>
              Voice Engine:{' '}
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                {aiUsage?.ttsProvider || 'Google Vietnamese TTS (unified_vi_v3)'}
              </span>
            </div>
          </div>
        </div>

        {/* STEM Subject Distribution */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Phân Bổ Học Liệu Theo 5 Môn STEM
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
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
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-700">
                        {meta.label}{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          ({meta.pillar})
                        </span>
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {count} dự án
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-brand-600 h-full rounded-full"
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

      <AdminWorkspaceStatsCard portal={portal} />
      <AdminAiTelemetryCard portal={portal} />
      <AdminRenderJobsCard portal={portal} />
    </div>
  );
};
