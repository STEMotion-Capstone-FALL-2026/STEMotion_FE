import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Plus,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  RefreshCw,
  FolderKanban,
  User,
  ArrowRight,
  PlayCircle,
} from 'lucide-react';
import { STEMScript, AppView } from '../../../types/stem';
import { pipelineStage, PipelineStage, canRoleSeeProject, canRoleOpenProject } from '../../../lib/pipeline';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';

interface ProjectDashboardViewProps {
  scripts: STEMScript[];
  currentRole: AppView;
  activeGroupName: string;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProjectModal: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  scope?: 'WORKSPACE' | 'MINE';
  onScopeChange?: (scope: 'WORKSPACE' | 'MINE') => void;
  /** UC-29: propose a project for a Leader to approve. */
  onProposeProject?: () => void;
  /** UC-33: the Leader inbox and board; only passed for Leaders and Admins. */
  onOpenLeaderDashboard?: () => void;
  /** UC-30, UC-32: members, join requests and contributions of a project. */
  onOpenTeam?: (projectId: string, title: string) => void;
  /** Archiving (DELETE /scripts/{id}) is for the project's owner, the workspace Leader and Admins. */
  canArchiveProject?: (project: STEMScript) => boolean;
  onArchiveProject?: (project: STEMScript) => void;
}

const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Math: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-200',
    border: 'border-slate-200/80 dark:border-slate-700',
  },
  Physics: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200/80 dark:border-indigo-800/70',
  },
  Chemistry: {
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200/80 dark:border-amber-800/70',
  },
  Biology: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200/80 dark:border-emerald-800/70',
  },
  ComputerScience: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200/80 dark:border-indigo-800/70',
  },
};

const STAGE_CONFIGS: Record<PipelineStage, { label: string; bg: string; text: string; border: string }> = {
  DRAFT: {
    label: 'Bản nháp',
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
  },
  SCRIPT_REVIEW: {
    label: 'Chờ duyệt kịch bản',
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/70',
  },
  APPROVED: {
    label: 'Đã duyệt (Sẵn sàng dựng)',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/70',
  },
  IN_PRODUCTION: {
    label: 'Đang dựng video',
    bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    text: 'text-indigo-800 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800/70',
  },
  CLIP_REVIEW: {
    label: 'Chờ duyệt video',
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/70',
  },
  PUBLISHED: {
    label: 'Đã xuất bản',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/70',
  },
  WITHDRAWN: {
    label: 'Đã gỡ xuất bản',
    bg: 'bg-rose-50 dark:bg-rose-950/60',
    text: 'text-rose-800 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800/70',
  },
};

export const getProjectStageBadge = (sc: STEMScript) => {
  if (sc.scriptStatus === 'CHANGE_REQUESTED') {
    return {
      label: 'Cần sửa lại',
      bg: 'bg-rose-50 dark:bg-rose-950/60',
      text: 'text-rose-700 dark:text-rose-300',
      border: 'border-rose-200 dark:border-rose-800/70',
    };
  }
  if (sc.videoStatus === 'APPROVED') {
    return {
      label: 'Video đã duyệt',
      bg: 'bg-emerald-50 dark:bg-emerald-950/60',
      text: 'text-emerald-800 dark:text-emerald-300',
      border: 'border-emerald-200 dark:border-emerald-800/70',
    };
  }
  const stage = pipelineStage(sc);
  return STAGE_CONFIGS[stage] || STAGE_CONFIGS.DRAFT;
};

const PROJECTS_PER_PAGE = 9;

export const ProjectDashboardView: React.FC<ProjectDashboardViewProps> = ({
  scripts,
  currentRole,
  activeGroupName,
  onSelectProject,
  onOpenCreateProjectModal,
  onRefresh,
  isRefreshing = false,
  scope = 'WORKSPACE',
  onScopeChange,
  onProposeProject,
  onOpenLeaderDashboard,
  onOpenTeam,
  canArchiveProject,
  onArchiveProject,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const roleAccessibleScripts = useMemo(() => {
    return scripts.filter((sc) => canRoleSeeProject(currentRole, sc));
  }, [scripts, currentRole]);

  const stats = useMemo(() => {
    const total = roleAccessibleScripts.length;
    const drafts = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'DRAFT').length;
    const inScriptReview = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'SCRIPT_REVIEW').length;
    const readyForProduce = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'APPROVED').length;
    const inProduction = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'IN_PRODUCTION').length;
    const inClipReview = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'CLIP_REVIEW').length;
    const published = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'PUBLISHED').length;
    const withdrawn = roleAccessibleScripts.filter((s) => pipelineStage(s) === 'WITHDRAWN').length;

    return { total, drafts, inScriptReview, readyForProduce, inProduction, inClipReview, published, withdrawn };
  }, [roleAccessibleScripts]);

  const visibleTabs = useMemo(() => {
    const tabs: Array<{
      id: string;
      label: string;
      count: number;
    }> = [
      { id: 'ALL', label: 'Tất cả', count: stats.total },
    ];

    if (currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({ id: 'DRAFT', label: 'Bản nháp', count: stats.drafts });
    } else if (currentRole === 'reviewer' || currentRole === 'producer') {
      // Drafts are listed so a reviewer or producer can ask to join before the script is submitted.
      tabs.push({ id: 'DRAFT', label: 'Đang soạn (xin tham gia)', count: stats.drafts });
    }

    if (currentRole === 'writer' || currentRole === 'reviewer' || currentRole === 'admin') {
      tabs.push({
        id: 'SCRIPT_REVIEW',
        label: currentRole === 'reviewer' ? 'Cần duyệt kịch bản' : 'Chờ duyệt kịch bản',
        count: stats.inScriptReview,
      });
    }

    if (currentRole === 'producer' || currentRole === 'reviewer' || currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({
        id: 'APPROVED',
        label: currentRole === 'producer' ? 'Sẵn sàng dựng video' : 'Đã duyệt (Chờ dựng)',
        count: stats.readyForProduce,
      });
    }

    if (currentRole === 'producer' || currentRole === 'reviewer' || currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({ id: 'IN_PRODUCTION', label: 'Đang dựng video', count: stats.inProduction });
    }

    if (currentRole === 'reviewer' || currentRole === 'producer' || currentRole === 'admin') {
      tabs.push({
        id: 'CLIP_REVIEW',
        label: currentRole === 'reviewer' ? 'Cần duyệt video' : 'Chờ duyệt video',
        count: stats.inClipReview,
      });
    }

    tabs.push({ id: 'PUBLISHED', label: 'Đã xuất bản', count: stats.published });

    if (stats.withdrawn > 0) {
      tabs.push({ id: 'WITHDRAWN', label: 'Đã gỡ xuất bản', count: stats.withdrawn });
    }

    return tabs;
  }, [currentRole, stats]);

  useEffect(() => {
    if (selectedStage !== 'ALL' && !visibleTabs.some((t) => t.id === selectedStage)) {
      setSelectedStage('ALL');
    }
  }, [currentRole, visibleTabs, selectedStage]);

  const filteredScripts = useMemo(() => {
    return roleAccessibleScripts.filter((sc) => {
      const subjectLabel = formatSubjectByGrade(sc.subject, sc.gradeLevel);
      const matchSearch =
        sc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sc.gradeLevel?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sc.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        subjectLabel.toLowerCase().includes(searchTerm.toLowerCase());

      const matchSubject = selectedSubject === 'ALL' || sc.subject === selectedSubject;
      const stage = pipelineStage(sc);
      const matchStage = selectedStage === 'ALL' || stage === selectedStage;

      return matchSearch && matchSubject && matchStage;
    });
  }, [roleAccessibleScripts, searchTerm, selectedSubject, selectedStage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedSubject, selectedStage, currentRole, scope]);

  const totalPages = Math.max(1, Math.ceil(filteredScripts.length / PROJECTS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedScripts = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * PROJECTS_PER_PAGE;
    return filteredScripts.slice(startIdx, startIdx + PROJECTS_PER_PAGE);
  }, [filteredScripts, safeCurrentPage]);

  const startItem = filteredScripts.length === 0 ? 0 : (safeCurrentPage - 1) * PROJECTS_PER_PAGE + 1;
  const endItem = Math.min(safeCurrentPage * PROJECTS_PER_PAGE, filteredScripts.length);

  const canCreate = currentRole === 'writer';
  const pendingReviewCount = stats.inScriptReview + stats.inClipReview;
  const activeProductionCount = stats.readyForProduce + stats.inProduction;

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-y-auto min-h-0 flex flex-col font-sans transition-colors duration-200">
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-5 flex-1 flex flex-col gap-4">
        {/* Asymmetric Bento Top Band: Workspace Hero (7 cols) + Pipeline KPI Cluster (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1.5">
                <FolderKanban className="w-3.5 h-3.5" />
                <span>Không gian làm việc: {activeGroupName}</span>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70 font-bold normal-case">
                  {currentRole === 'admin'
                    ? '🛡️ Vai trò: Quản trị viên (Admin)'
                    : currentRole === 'producer'
                    ? '🎬 Vai trò: Nhà Sản Xuất (Producer)'
                    : currentRole === 'reviewer'
                    ? '🔍 Vai trò: Người Thẩm Định (Reviewer)'
                    : currentRole === 'writer'
                    ? '✍️ Vai trò: Biên Kịch Viên (Writer)'
                    : `Vai trò: ${currentRole}`}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Kho Kịch Bản &amp; Dự Án Video STEM
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {currentRole === 'producer'
                  ? 'Kịch bản đã được phê duyệt sẵn sàng để dựng video, các clip đang sản xuất và các dự án đang soạn mà bạn có thể xin tham gia.'
                  : currentRole === 'reviewer'
                  ? 'Thẩm định kịch bản do Biên kịch gửi lên, phê duyệt video thành phẩm và xin tham gia các dự án đang soạn.'
                  : 'Chọn kịch bản bên dưới để soạn thảo, chỉnh sửa visual Lego hoặc theo dõi quy trình.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onScopeChange && (
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700 text-xs font-semibold">
                  <button
                    onClick={() => onScopeChange('WORKSPACE')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      scope === 'WORKSPACE'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Kịch bản nhóm
                  </button>
                  <button
                    onClick={() => onScopeChange('MINE')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      scope === 'MINE'
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                    title="Các kịch bản do bạn tạo trong không gian làm việc hiện tại"
                  >
                    Của tôi
                  </button>
                </div>
              )}

              <button
                onClick={onRefresh}
                disabled={isRefreshing}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                title="Làm mới danh sách"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''}`} />
              </button>

              {onOpenLeaderDashboard && (
                <button
                  onClick={onOpenLeaderDashboard}
                  className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Bảng điều phối
                </button>
              )}

              {canCreate && onProposeProject && (
                <button
                  onClick={onProposeProject}
                  className="px-3.5 py-2 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Đề xuất dự án
                </button>
              )}

              {canCreate && (
                <button
                  onClick={onOpenCreateProjectModal}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tạo Kịch Bản Mới</span>
                </button>
              )}
            </div>
          </div>

          {/* 4-Tile Compact Bento KPI Cluster */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tổng dự án khả dụng</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.total}</div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Theo phân quyền hiện tại</div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200">
              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">Chờ thẩm định</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">{pendingReviewCount}</div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                {stats.inScriptReview} kịch bản · {stats.inClipReview} video
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200">
              <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">Sản xuất video</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">{activeProductionCount}</div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                {stats.readyForProduce} chờ dựng · {stats.inProduction} đang dựng
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/70 dark:hover:border-indigo-700/70 transition-all duration-200">
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Đã xuất bản</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">{stats.published}</div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Thư viện học liệu STEM</div>
            </div>
          </div>
        </div>

        {/* Unified Stage Filter & Search Bento Control Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 shadow-xs space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            {visibleTabs.map((tab) => {
              const isActive = selectedStage === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedStage(tab.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm theo tiêu đề kịch bản, môn STEM..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Môn học:</span>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="ALL">Tất cả môn học</option>
                <option value="Physics">KHTN / Khoa học / Vật lí</option>
                <option value="Math">Toán học</option>
                <option value="ComputerScience">Tin học &amp; Công nghệ</option>
                <option value="Chemistry">Hóa học (THPT)</option>
                <option value="Biology">Sinh học (THPT)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Projects Bento Grid */}
        {filteredScripts.length === 0 ? (
          <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center p-12 text-center shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl mb-3">
              📑
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-white">Không tìm thấy kịch bản phù hợp</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
              {roleAccessibleScripts.length === 0
                ? currentRole === 'producer'
                  ? 'Chưa có kịch bản nào được phê duyệt để dựng video. Khi Reviewer duyệt kịch bản, dự án sẽ xuất hiện tại đây.'
                  : currentRole === 'reviewer'
                  ? 'Hiện chưa có kịch bản hoặc video nào cần thẩm định trong nhóm này.'
                  : 'Nhóm chưa có kịch bản nào. Hãy bấm "Tạo Kịch Bản Mới" để bắt đầu.'
                : 'Thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc trạng thái khác.'}
            </p>
            {canCreate && roleAccessibleScripts.length === 0 && (
              <button
                onClick={onOpenCreateProjectModal}
                className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Soạn Kịch Bản Đầu Tiên
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col bento-enter">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedScripts.map((sc) => {
                const stage = pipelineStage(sc);
                const stageConfig = getProjectStageBadge(sc);
                const subStyle = SUBJECT_COLORS[sc.subject] || {
                  bg: 'bg-slate-100 dark:bg-slate-800',
                  text: 'text-slate-700 dark:text-slate-200',
                  border: 'border-slate-200 dark:border-slate-700',
                };

                const isReadyForProducer = stage === 'APPROVED' || stage === 'IN_PRODUCTION';
                const isNeedsWriter = stage === 'DRAFT';
                // A reviewer or producer cannot open a draft; the card leads to its team, where they ask to join.
                const opensTeamInstead = Boolean(onOpenTeam) && !canRoleOpenProject(currentRole, sc).allowed;
                const canArchive = Boolean(onArchiveProject) && Boolean(canArchiveProject?.(sc));

                return (
                  <div
                    key={sc.id}
                    onClick={() => (opensTeamInstead ? onOpenTeam?.(sc.id, sc.title) : onSelectProject(sc.id))}
                    className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/80 dark:hover:border-indigo-500/70 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col p-5 cursor-pointer relative overflow-hidden"
                  >
                    {/* Top tags */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      {onOpenTeam && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onOpenTeam(sc.id, sc.title); }}
                          aria-label={`Thành viên dự án ${sc.title}`}
                          className="order-last px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          Thành viên
                        </button>
                      )}
                      {canArchive && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onArchiveProject?.(sc); }}
                          aria-label={`Lưu trữ dự án ${sc.title}`}
                          title="Lưu trữ dự án: dự án rời khỏi kho kịch bản của cả nhóm, lịch sử vẫn được giữ"
                          className="order-last px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          Lưu trữ
                        </button>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
                      >
                        {formatSubjectByGrade(sc.subject, sc.gradeLevel)}
                      </span>

                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${stageConfig.bg} ${stageConfig.text} ${stageConfig.border}`}
                      >
                        {stageConfig.label}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-2 leading-snug mb-3">
                      {sc.title}
                    </h3>

                    {/* Metadata */}
                    <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 mb-4 tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        <span>{sc.sceneCount ?? sc.scenes?.length ?? 0} Phân cảnh</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                        <span>
                          ~{sc.totalDurationSeconds || (sc.sceneCount ?? sc.scenes?.length ?? 0) * 15}s thời lượng
                        </span>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="mt-auto flex items-center justify-between pt-0.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                        <User className="w-3 h-3 shrink-0" />
                        <span className="truncate">{sc.ownerName || 'Thành viên nhóm'}</span>
                      </div>

                      {currentRole === 'producer' ? (
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all shrink-0 ${
                            sc.videoStatus === 'APPROVED'
                              ? 'bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700'
                              : isReadyForProducer
                              ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs group-hover:bg-indigo-700 dark:group-hover:bg-indigo-400'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>
                            {sc.videoStatus === 'APPROVED'
                              ? 'Video Đã Duyệt'
                              : sc.videoStatus === 'PUBLISHED'
                              ? 'Đã Xuất Bản'
                              : sc.videoStatus === 'WITHDRAWN'
                              ? 'Đã Gỡ Xuất Bản'
                              : sc.videoStatus === 'IN_QA'
                              ? 'Clip Chờ Duyệt'
                              : isReadyForProducer
                              ? 'Vào Dựng Video'
                              : opensTeamInstead
                              ? 'Thành viên · Xin tham gia'
                              : 'Xem Kịch Bản'}
                          </span>
                        </span>
                      ) : currentRole === 'reviewer' ? (
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all shrink-0 ${
                            sc.videoStatus === 'APPROVED'
                              ? 'bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700'
                              : stage === 'CLIP_REVIEW'
                              ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs group-hover:bg-indigo-700 dark:group-hover:bg-indigo-400'
                              : stage === 'SCRIPT_REVIEW'
                              ? 'bg-amber-600 text-white shadow-xs group-hover:bg-amber-700'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                          }`}
                        >
                          {sc.videoStatus === 'APPROVED' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Video Đã Duyệt</span>
                            </>
                          ) : sc.videoStatus === 'PUBLISHED' || sc.videoStatus === 'WITHDRAWN' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{sc.videoStatus === 'PUBLISHED' ? 'Đã Xuất Bản' : 'Đã Gỡ Xuất Bản'}</span>
                            </>
                          ) : stage === 'CLIP_REVIEW' ? (
                            <>
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Duyệt Video Thành Phẩm</span>
                            </>
                          ) : stage === 'SCRIPT_REVIEW' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Duyệt Kịch Bản</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{opensTeamInstead ? 'Thành viên · Xin tham gia' : 'Xem Kịch Bản'}</span>
                            </>
                          )}
                        </span>
                      ) : (
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all shrink-0 ${
                            sc.scriptStatus === 'CHANGE_REQUESTED'
                              ? 'bg-rose-600 text-white shadow-xs group-hover:bg-rose-700'
                              : isNeedsWriter
                              ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs group-hover:bg-indigo-700 dark:group-hover:bg-indigo-400'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                          }`}
                        >
                          <span>{sc.scriptStatus === 'CHANGE_REQUESTED' ? 'Sửa Lại Kịch Bản' : isNeedsWriter ? 'Soạn Kịch Bản' : 'Xem Chi Tiết'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div
              className="mt-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 px-5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums"
              aria-label="Phân trang danh sách dự án"
            >
              <div className="flex items-center gap-2">
                <span>
                  Hiển thị <strong className="text-slate-800 dark:text-slate-200">{startItem}–{endItem}</strong> trong tổng số{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{filteredScripts.length}</strong> dự án
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700">•</span>
                <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500">
                  Trang <strong className="text-slate-700 dark:text-slate-300">{safeCurrentPage}</strong> / {totalPages} ({PROJECTS_PER_PAGE} dự án/trang)
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Trang trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>

                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - safeCurrentPage) <= 1)
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev && p - prev > 1;
                      return (
                        <React.Fragment key={p}>
                          {showEllipsis && <span className="px-1 text-slate-400 select-none">…</span>}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(p)}
                            aria-current={p === safeCurrentPage ? 'page' : undefined}
                            className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer tabular-nums ${
                              p === safeCurrentPage
                                ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-xs'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}
                </div>

                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Trang sau"
                >
                  <span>Sau</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
