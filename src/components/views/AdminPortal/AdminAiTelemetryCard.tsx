import React from 'react';
import { RefreshCw } from 'lucide-react';
import { AiUsageSummaryPanel } from './AiUsageSummaryPanel';
import type { AdminPortalState } from './useAdminPortal';
import { formatDate, formatNumber, formatUsd } from '../../../lib/format';
import { Pagination } from '../../ui/Pagination';
import { Select } from '../../ui/Select';
import { Empty, Loading, Spinner } from '../../ui/States';

/** Where the AI money goes, by day, model and person. */
export const AdminAiTelemetryCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { aiUsagePage, loadingAiUsage, aiUsageFilter, setAiUsageFilter, aiUsageSummary, loadingAiUsageSummary, loadAiUsage, loadAiUsageSummary, users } = portal;
  const people = new Map(users.map((user) => [user.id, user.fullName || user.username || user.email]));
  const loading = loadingAiUsage || loadingAiUsageSummary;
  const filtered = Boolean(aiUsageFilter.from || aiUsageFilter.to || aiUsageFilter.model || aiUsageFilter.userId);
  const field = (key: 'from' | 'to' | 'model', label: string, type: 'date' | 'text') => (
    <label className="block">
      <span className="field-label">{label}</span>
      <input type={type} value={aiUsageFilter[key]} onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, [key]: e.target.value, page: 0 }))} className="field w-44" />
    </label>
  );

  return (
    <section aria-labelledby="ai-usage-title" className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ai-usage-title" className="heading-section">Chi phí AI chi tiết</h2>
        <button type="button" onClick={() => { void loadAiUsage(); void loadAiUsageSummary(); }} disabled={loading} className="btn btn-ghost btn-sm">{loading ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới</button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {field('from', 'Từ ngày', 'date')}{field('to', 'Đến ngày', 'date')}{field('model', 'Mô hình', 'text')}
        <div>
          <span className="field-label">Người dùng</span>
          <Select aria-label="Người dùng" value={aiUsageFilter.userId} onChange={(e) => setAiUsageFilter((prev) => ({ ...prev, userId: e.target.value, page: 0 }))} className="!w-56">
            <option value="">Mọi người dùng</option>
            {users.map((user) => <option key={user.id} value={user.id}>{people.get(user.id)}</option>)}
          </Select>
        </div>
        {filtered && <button type="button" onClick={() => setAiUsageFilter({ from: '', to: '', model: '', userId: '', page: 0, size: 10 })} className="btn btn-ghost">Xóa bộ lọc</button>}
      </div>
      <AiUsageSummaryPanel summary={aiUsageSummary} loading={loadingAiUsageSummary} />
      {loadingAiUsage ? <Loading what="chi phí AI" />
        : !aiUsagePage || aiUsagePage.content.length === 0 ? <Empty title={filtered ? 'Không có lượt gọi AI nào khớp bộ lọc.' : 'Chưa có lượt gọi AI nào.'} />
        : <>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>Ngày</th><th>Mô hình</th><th>Người dùng</th><th className="text-right">Lượt gọi</th><th className="text-right">Thất bại</th><th className="text-right">Token gửi</th><th className="text-right">Token nhận</th><th className="text-right">Chi phí ước tính</th></tr></thead>
              <tbody>
                {aiUsagePage.content.map((row, i) => (
                  <tr key={i} className="tabular-nums">
                    <td className="whitespace-nowrap">{formatDate(row.day) || row.day}</td>
                    <td>{row.model}</td>
                    <td className="break-words">{row.userId ? people.get(row.userId) ?? `Tài khoản ${row.userId.slice(0, 8)}` : 'Hệ thống'}</td>
                    <td className="text-right">{formatNumber(row.requestCount)}</td>
                    <td className={`text-right ${row.failedRequests > 0 ? 'font-semibold text-rose-700' : ''}`}>{formatNumber(row.failedRequests)}</td>
                    <td className="text-right">{formatNumber(row.tokensIn)}</td>
                    <td className="text-right">{formatNumber(row.tokensOut)}</td>
                    <td className="text-right font-semibold">{row.unknownCostRequests >= row.requestCount ? <span className="font-normal text-slate-600">Chưa có đơn giá</span> : formatUsd(Number(row.knownEstimatedCostUsd ?? 0), 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={aiUsagePage.page} pages={aiUsagePage.totalPages} onPage={(page) => setAiUsageFilter((prev) => ({ ...prev, page }))}>{aiUsagePage.totalElements} bản ghi</Pagination>
        </>}
    </section>
  );
};
