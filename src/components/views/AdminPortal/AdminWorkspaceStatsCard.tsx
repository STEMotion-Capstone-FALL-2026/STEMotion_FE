import React from 'react';
import { RefreshCw } from 'lucide-react';
import { TablePagination } from './TablePagination';
import type { AdminPortalState } from './useAdminPortal';
import { SortHeader } from '../../ui/SortHeader';
import { Empty, Loading, Spinner } from '../../ui/States';

/** How far each workspace is with its videos: who needs a nudge, and whose videos can be opened. */
export const AdminWorkspaceStatsCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    workspaceList, workspaceStats, loadingWorkspaceStats, wsSearch, setWsSearch, wsSortField, wsSortOrder, wsPage, setWsPage, wsPageSize, setWsPageSize,
    sortedWorkspaceStats, totalWsPages, paginatedWorkspaceStats, handleWsSort, loadWorkspaceStats, handleOpenWorkspaceVideos,
  } = portal;
  const sort = (field: Parameters<typeof handleWsSort>[0], label: string, className?: string) => (
    <SortHeader active={wsSortField === field} order={wsSortOrder} onSort={() => handleWsSort(field)} className={className}>{label}</SortHeader>
  );

  return (
    <section aria-labelledby="workspace-stats-title" className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="workspace-stats-title" className="heading-section">Video theo không gian làm việc</h2>
        <div className="flex items-center gap-2">
          <input type="search" aria-label="Tìm không gian làm việc" placeholder="Tìm theo tên hoặc bộ môn" value={wsSearch} onChange={(e) => { setWsSearch(e.target.value); setWsPage(1); }} className="field field-sm w-60" />
          <button type="button" onClick={() => void loadWorkspaceStats(workspaceList)} disabled={loadingWorkspaceStats} className="btn btn-ghost btn-sm">{loadingWorkspaceStats ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới</button>
        </div>
      </div>
      {loadingWorkspaceStats && workspaceStats.length === 0 ? <Loading what="số liệu video" />
        : sortedWorkspaceStats.length === 0 ? <Empty title={wsSearch ? 'Không có không gian làm việc nào khớp.' : 'Chưa có không gian làm việc nào.'} />
        : <>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr>{sort('name', 'Không gian làm việc')}{sort('department', 'Bộ môn')}{sort('members', 'Thành viên')}{sort('scripts', 'Kịch bản')}<th>Đang làm</th>{sort('completed', 'Video xong')}{sort('rate', 'Tỷ lệ xong')}<th className="text-right">Video</th></tr></thead>
              <tbody>
                {paginatedWorkspaceStats.map((w) => (
                  <tr key={w.workspaceId}>
                    <td className="font-semibold text-slate-900">{w.workspaceName}</td>
                    <td>{w.department}</td>
                    <td className="tabular-nums">{w.membersCount}</td>
                    <td className="tabular-nums">{w.totalScripts}</td>
                    <td className="tabular-nums">{w.inProgressVideos}</td>
                    <td className="tabular-nums">{w.completedVideos}</td>
                    <td className="min-w-32 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="w-10">{w.completionRate}%</span>
                        <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, w.completionRate)}%` }} /></span>
                      </div>
                    </td>
                    <td className="text-right">
                      <button type="button" disabled={w.completedVideos === 0} onClick={() => void handleOpenWorkspaceVideos(w)} title={w.completedVideos === 0 ? 'Chưa có video nào xong' : `Xem ${w.completedVideos} video của ${w.workspaceName}`} className="btn btn-secondary btn-sm">Xem video</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination currentPage={wsPage} totalPages={totalWsPages} totalItems={sortedWorkspaceStats.length} pageSize={wsPageSize} onPageChange={setWsPage} onPageSizeChange={setWsPageSize} pageSizeOptions={[5, 10, 20]} />
        </>}
    </section>
  );
};
