import React from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { AiUsageSummaryPanel } from './AiUsageSummaryPanel';
import type { AdminPortalState } from './useAdminPortal';

export const AdminAiTelemetryCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    aiUsagePage,
    loadingAiUsage,
    aiUsageFilter,
    setAiUsageFilter,
    aiUsageSummary,
    loadingAiUsageSummary,
    loadAiUsage,
    loadAiUsageSummary,
  } = portal;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-[18px] h-[18px] text-brand-600 dark:text-brand-400" />
            <span>Nhật Ký Sử Dụng AI &amp; Chi Phí Chi Tiết</span>
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Thống kê chi tiết số lượt request, token tiêu thụ và chi phí ước tính theo ngày, mô hình AI và người dùng.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { void loadAiUsage(); void loadAiUsageSummary(); }}
            disabled={loadingAiUsage || loadingAiUsageSummary}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingAiUsage || loadingAiUsageSummary ? 'animate-spin text-brand-600 dark:text-brand-400' : ''}`} />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 rounded-xl flex flex-wrap items-center gap-3 text-[13px]">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Từ ngày:</span>
          <input
            type="date"
            value={aiUsageFilter.from}
            onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, from: e.target.value, page: 0 }))}
            className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-800 dark:text-slate-200 tabular-nums"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Đến ngày:</span>
          <input
            type="date"
            value={aiUsageFilter.to}
            onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, to: e.target.value, page: 0 }))}
            className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-800 dark:text-slate-200 tabular-nums"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Model:</span>
          <input
            type="text"
            placeholder="Tất cả model..."
            value={aiUsageFilter.model}
            onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, model: e.target.value, page: 0 }))}
            className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-800 dark:text-slate-200 w-36"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 font-medium">User ID:</span>
          <input
            type="text"
            placeholder="Lọc theo User..."
            value={aiUsageFilter.userId}
            onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, userId: e.target.value, page: 0 }))}
            className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[13px] text-slate-800 dark:text-slate-200 w-36"
          />
        </div>
        {(aiUsageFilter.from || aiUsageFilter.to || aiUsageFilter.model || aiUsageFilter.userId) && (
          <button
            onClick={() => setAiUsageFilter({ from: '', to: '', model: '', userId: '', page: 0, size: 10 })}
            className="text-[13px] text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
          >
            Xóa lọc
          </button>
        )}
      </div>

      <AiUsageSummaryPanel summary={aiUsageSummary} loading={loadingAiUsageSummary} />

      {/* Table */}
      {loadingAiUsage ? (
        <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-[13px]">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-600 dark:text-brand-400" />
          Đang tải dữ liệu AI Usage...
        </div>
      ) : !aiUsagePage || aiUsagePage.content.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-[13px] text-slate-500 dark:text-slate-400">
          Không tìm thấy bản ghi sử dụng AI nào trong khoảng thời gian đã chọn.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50/70 dark:bg-slate-800/50">
                <th className="py-2.5 px-3">Ngày</th>
                <th className="py-2.5 px-3">Mô hình (Model)</th>
                <th className="py-2.5 px-3">Người dùng (User ID)</th>
                <th className="py-2.5 px-3 text-right">Lượt gọi</th>
                <th className="py-2.5 px-3 text-right">Tokens In</th>
                <th className="py-2.5 px-3 text-right">Tokens Out</th>
                <th className="py-2.5 px-3 text-right">Chi phí ước tính</th>
                <th className="py-2.5 px-3 text-center">Thất bại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {aiUsagePage.content.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">{row.day}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-brand-700 dark:text-brand-400">{row.model}</td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono text-[13px]">{row.userId || 'Hệ thống / Chung'}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-white tabular-nums">{row.requestCount.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">{(row.tokensIn ?? 0).toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">{(row.tokensOut ?? 0).toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    ${row.knownEstimatedCostUsd != null ? Number(row.knownEstimatedCostUsd).toFixed(4) : '0.0000'}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums">
                    {row.failedRequests > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs">
                        {row.failedRequests}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="pt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            <div>
              Trang <span className="font-bold text-slate-800 dark:text-slate-200">{aiUsagePage.page + 1}</span> / {Math.max(1, aiUsagePage.totalPages)} ({aiUsagePage.totalElements} bản ghi)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setAiUsageFilter((prev) => ({ ...prev, page: Math.max(0, prev.page - 1) }))}
                disabled={aiUsagePage.page <= 0}
                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Trước
              </button>
              <button
                onClick={() => setAiUsageFilter((prev) => ({ ...prev, page: prev.page + 1 }))}
                disabled={aiUsagePage.page >= aiUsagePage.totalPages - 1}
                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
