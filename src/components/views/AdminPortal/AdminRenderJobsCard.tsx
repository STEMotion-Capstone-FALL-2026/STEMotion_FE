import React from 'react';
import { TablePagination } from './TablePagination';
import type { AdminPortalState } from './useAdminPortal';
import { translateRenderJobError } from '../../../lib/errorMessages';
import { formatDateTime } from '../../../lib/format';
import { renderStatus } from '../../../lib/status';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { SortHeader } from '../../ui/SortHeader';
import { Empty, Loading } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';

/** The latest renders: which ones failed and why, so the Admin can act on them. */
export const AdminRenderJobsCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { loadingOverview, renderJobs, jobSortField, jobSortOrder, jobPage, setJobPage, jobPageSize, setJobPageSize, sortedJobs, totalJobPages, paginatedJobs, handleJobSort } = portal;
  const sort = (field: Parameters<typeof handleJobSort>[0], label: string) => (
    <SortHeader active={jobSortField === field} order={jobSortOrder} onSort={() => handleJobSort(field)}>{label}</SortHeader>
  );

  return (
    <section aria-labelledby="render-jobs-title" className="card space-y-3">
      <h2 id="render-jobs-title" className="heading-section">Các lượt kết xuất gần đây</h2>
      {loadingOverview ? <Loading what="các lượt kết xuất" />
        : renderJobs.length === 0 ? <Empty title="Chưa có lượt kết xuất nào." />
        : <>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr>{sort('title', 'Dự án')}{sort('subject', 'Môn')}{sort('requester', 'Người yêu cầu')}<th>Bắt đầu</th>{sort('status', 'Trạng thái')}<th>Chất lượng</th><th className="text-right">Tệp</th></tr></thead>
              <tbody>
                {paginatedJobs.map((job) => (
                  <tr key={job.id} title={`Mã lượt: ${job.externalJobId || job.id}`}>
                    <td className="min-w-52 font-semibold text-slate-900">{job.projectTitle}</td>
                    <td className="whitespace-nowrap">{formatSubjectByGrade(job.subject)}</td>
                    <td>{job.requestedByName}</td>
                    <td className="whitespace-nowrap tabular-nums">{formatDateTime(job.createdAt)}</td>
                    <td>
                      <StatusBadge status={renderStatus(job.status)}>{job.status === 'PROCESSING' ? `Đang kết xuất ${job.progress}%` : undefined}</StatusBadge>
                      {job.errorMessage && <p className="mt-1 max-w-xs text-[13px] text-rose-700">{translateRenderJobError(job.errorMessage)}</p>}
                    </td>
                    <td className="whitespace-nowrap tabular-nums">{job.resolution.replace('RES_', '')} · {job.fps} fps</td>
                    <td className="text-right">{job.videoUrl && <a href={job.videoUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Xem MP4</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination currentPage={jobPage} totalPages={totalJobPages} totalItems={sortedJobs.length} pageSize={jobPageSize} onPageChange={setJobPage} onPageSizeChange={setJobPageSize} pageSizeOptions={[5, 10, 20]} />
        </>}
    </section>
  );
};
