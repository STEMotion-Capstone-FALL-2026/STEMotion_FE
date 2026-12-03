import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, AlertTriangle } from 'lucide-react';
import { TablePagination } from './TablePagination';
import { SUBJECT_LABELS } from './adminConstants';
import type { AdminPortalState } from './useAdminPortal';

export const AdminRenderJobsCard: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    overview,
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
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Giám Sát Hàng Đợi Kết Xuất Video (RenderJob Queue — FE-17)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Danh sách các tiến trình kết xuất MP4 từ Remotion Worker Pool.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Hiển thị {renderJobs.length} job gần nhất
          </span>
        </div>

        {loadingOverview ? (
          <p className="text-xs text-slate-400 py-4">Đang tải danh sách Render Jobs...</p>
        ) : renderJobs.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            Chưa có tiến trình Render MP4 nào được ghi nhận. Khi Producer bấm "Xuất Video MP4", tiến trình sẽ hiển thị trực tiếp tại đây.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() => handleJobSort('title')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Dự án bài giảng</span>
                        {jobSortField === 'title' ? (
                          jobSortOrder === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleJobSort('subject')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Môn STEM</span>
                        {jobSortField === 'subject' ? (
                          jobSortOrder === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleJobSort('requester')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Người yêu cầu</span>
                        {jobSortField === 'requester' ? (
                          jobSortOrder === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Cấu hình</th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleJobSort('status')}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                      >
                        <span>Trạng thái & Tiến độ</span>
                        {jobSortField === 'status' ? (
                          jobSortOrder === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-indigo-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 hover:text-slate-500" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 pl-3 text-right">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                {paginatedJobs.map((job) => {
                  const subjMeta = SUBJECT_LABELS[job.subject] || SUBJECT_LABELS.Physics;
                  return (
                    <tr key={job.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <div className="font-bold text-slate-900">{job.projectTitle}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Job ID: {job.externalJobId || job.id.slice(0, 8)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${subjMeta.badgeClass}`}
                        >
                          {subjMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium">
                        {job.requestedByName}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                        {job.resolution.replace('RES_', '')} • {job.fps}fps
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              job.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : job.status === 'FAILED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {job.status} ({job.progress}%)
                          </span>
                          {job.stage && (
                            <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                              {job.stage}
                            </span>
                          )}
                        </div>
                        {job.errorMessage && (
                          <div className="text-[10px] text-rose-600 mt-1 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-xs">{job.errorMessage}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {job.videoUrl ? (
                          <a
                            href={job.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 hover:underline font-bold"
                          >
                            Xem MP4 ↗
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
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
