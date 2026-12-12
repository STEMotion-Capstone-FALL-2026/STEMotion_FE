import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, AlertTriangle, Film } from 'lucide-react';
import { TablePagination } from './TablePagination';
import { SUBJECT_LABELS } from './adminConstants';
import type { AdminPortalState } from './useAdminPortal';
import { translateRenderJobError } from '../../../lib/errorMessages';

export const AdminRenderJobsCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    loadingOverview,
    renderJobs,
    jobSortField,
    jobSortOrder,
    jobPage,
    setJobPage,
    jobPageSize,
    setJobPageSize,
    sortedJobs,
    totalJobPages,
    paginatedJobs,
    handleJobSort,
  } = portal;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="w-[18px] h-[18px] text-brand-600 dark:text-brand-400" />
            <span>Giám Sát Hàng Đợi Kết Xuất Video</span>
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Danh sách các tiến trình kết xuất MP4 từ Remotion Worker Pool.
          </p>
        </div>
        <span className="text-[13px] font-mono text-slate-500 dark:text-slate-400 tabular-nums px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          Hiển thị {renderJobs.length} job gần nhất
        </span>
      </div>

      {loadingOverview ? (
        <p className="text-[13px] text-slate-400 py-4">Đang tải danh sách Render Jobs...</p>
      ) : renderJobs.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-[13px] text-slate-500 dark:text-slate-400">
          Chưa có tiến trình Render MP4 nào được ghi nhận. Khi Producer bấm "Xuất Video MP4", tiến trình sẽ hiển thị trực tiếp tại đây.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold bg-slate-50/70 dark:bg-slate-800/50">
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleJobSort('title')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:outline-none cursor-pointer"
                    >
                      <span>Dự án bài giảng</span>
                      {jobSortField === 'title' ? (
                        jobSortOrder === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleJobSort('subject')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:outline-none cursor-pointer"
                    >
                      <span>Môn STEM</span>
                      {jobSortField === 'subject' ? (
                        jobSortOrder === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleJobSort('requester')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:outline-none cursor-pointer"
                    >
                      <span>Người yêu cầu</span>
                      {jobSortField === 'requester' ? (
                        jobSortOrder === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Cấu hình</th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleJobSort('status')}
                      className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:outline-none cursor-pointer"
                    >
                      <span>Trạng thái &amp; Tiến độ</span>
                      {jobSortField === 'status' ? (
                        jobSortOrder === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      )}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {paginatedJobs.map((job) => {
                  const subjMeta = SUBJECT_LABELS[job.subject] || SUBJECT_LABELS.Physics;
                  return (
                    <tr key={job.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{job.projectTitle}</div>
                        <div className="text-xs font-mono text-slate-400 dark:text-slate-500">
                          Job ID: {job.externalJobId || job.id.slice(0, 8)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold border ${subjMeta.badgeClass}`}
                        >
                          {subjMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">
                        {job.requestedByName}
                      </td>
                      <td className="py-3 px-3 font-mono text-[13px] text-slate-600 dark:text-slate-400 tabular-nums">
                        {job.resolution.replace('RES_', '')} • {job.fps}fps
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-bold tabular-nums ${
                              job.status === 'COMPLETED'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                                : job.status === 'FAILED'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70'
                                : 'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800/70'
                            }`}
                          >
                            {job.status} ({job.progress}%)
                          </span>
                          {job.stage && (
                            <span className="text-[13px] text-slate-400 dark:text-slate-500 truncate max-w-[180px]">
                              {job.stage}
                            </span>
                          )}
                        </div>
                        {job.errorMessage && (
                          <div
                            className="text-xs text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1"
                            title={job.errorMessage}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-xs">{translateRenderJobError(job.errorMessage)}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {job.videoUrl ? (
                          <a
                            href={job.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-brand-600 dark:text-brand-400 hover:underline font-bold"
                          >
                            Xem MP4 ↗
                          </a>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <TablePagination
            currentPage={jobPage}
            totalPages={totalJobPages}
            totalItems={sortedJobs.length}
            pageSize={jobPageSize}
            onPageChange={setJobPage}
            onPageSizeChange={setJobPageSize}
            pageSizeOptions={[5, 10, 20]}
          />
        </>
      )}
    </div>
  );
};
