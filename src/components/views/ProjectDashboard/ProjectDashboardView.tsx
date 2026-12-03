import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Plus,
  Filter,
  Film,
  BookOpen,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  FolderKanban,
  User,
  ArrowRight,
  PlayCircle
} from 'lucide-react';
import { STEMScript, STEMSubject, AppView } from '../../../types/stem';
import { PIPELINE_STAGES, pipelineStage, PipelineStage, canRoleSeeProject } from '../../../lib/pipeline';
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
}

const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Math: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Physics: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Chemistry: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Biology: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  ComputerScience: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
};

const STAGE_CONFIGS: Record<PipelineStage, { label: string; bg: string; text: string; border: string }> = {
  DRAFT: { label: 'Bản nháp', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-300' },
  SCRIPT_REVIEW: { label: 'Chờ duyệt kịch bản', bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  APPROVED: { label: 'Đã duyệt (Sẵn sàng dựng)', bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-300' },
  IN_PRODUCTION: { label: 'Đang dựng video', bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200' },
  CLIP_REVIEW: { label: 'Chờ duyệt video', bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
  PUBLISHED: { label: 'Đã xuất bản', bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-300' },
  WITHDRAWN: { label: 'Đã gỡ xuất bản', bg: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-300' },
};

export const getProjectStageBadge = (sc: STEMScript) => {
  if (sc.scriptStatus === 'CHANGE_REQUESTED') {
    return {
      label: 'Cần sửa lại',
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
    };
  }
  if (sc.videoStatus === 'APPROVED') {
    return {
      label: 'Video đã duyệt',
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
      border: 'border-emerald-300',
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
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // 1. Phân quyền hiển thị danh sách theo Role:
  // - Producer: Chỉ xem các kịch bản từ khi ĐÃ DUYỆT (APPROVED) trở đi để dựng video. Không thấy DRAFT và SCRIPT_REVIEW.
  // - Reviewer: Chỉ xem kịch bản đã gửi duyệt (SCRIPT_REVIEW) và video cần duyệt (CLIP_REVIEW) + các dự án đã duyệt/xuất bản. Không thấy DRAFT đang viết dở của Writer.
  // - Writer: Xem bản nháp của mình và toàn bộ tiến trình kịch bản trong tổ.
  // - Admin: Xem toàn bộ.
  const roleAccessibleScripts = useMemo(() => {
    return scripts.filter((sc) => canRoleSeeProject(currentRole, sc));
  }, [scripts, currentRole]);

  // Statistics dựa trên danh sách phù hợp với role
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

  // Bộ tab lọc giai đoạn hiển thị tương ứng với vai trò
  const visibleTabs = useMemo(() => {
    const tabs: Array<{
      id: string;
      label: string;
      count: number;
      activeClass: string;
      inactiveClass: string;
      badgeClass: string;
    }> = [
      {
        id: 'ALL',
        label: 'Tất cả',
        count: stats.total,
        activeClass: 'bg-slate-900 text-white shadow-xs',
        inactiveClass: 'bg-slate-100 text-slate-600 hover:bg-slate-200',
        badgeClass: 'bg-white/20 text-current',
      },
    ];

    if (currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({
        id: 'DRAFT',
        label: 'Bản nháp',
        count: stats.drafts,
        activeClass: 'bg-slate-700 text-white shadow-xs',
        inactiveClass: 'bg-slate-100 text-slate-600 hover:bg-slate-200',
        badgeClass: 'bg-slate-300 text-slate-800',
      });
    }

    if (currentRole === 'writer' || currentRole === 'reviewer' || currentRole === 'admin') {
      tabs.push({
        id: 'SCRIPT_REVIEW',
        label: currentRole === 'reviewer' ? 'Cần duyệt kịch bản' : 'Chờ duyệt kịch bản',
        count: stats.inScriptReview,
        activeClass: 'bg-amber-600 text-white shadow-xs',
        inactiveClass: 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100',
        badgeClass: 'bg-amber-200 text-amber-900 font-bold',
      });
    }

    if (currentRole === 'producer' || currentRole === 'reviewer' || currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({
        id: 'APPROVED',
        label: currentRole === 'producer' ? 'Sẵn sàng dựng video' : 'Đã duyệt (Chờ dựng)',
        count: stats.readyForProduce,
        activeClass: 'bg-emerald-600 text-white shadow-xs',
        inactiveClass: 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100',
        badgeClass: 'bg-emerald-200 text-emerald-900 font-bold',
      });
    }

    if (currentRole === 'producer' || currentRole === 'reviewer' || currentRole === 'writer' || currentRole === 'admin') {
      tabs.push({
        id: 'IN_PRODUCTION',
        label: 'Đang dựng video',
        count: stats.inProduction,
        activeClass: 'bg-indigo-600 text-white shadow-xs',
        inactiveClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100',
        badgeClass: 'bg-indigo-200 text-indigo-900 font-bold',
      });
    }

    if (currentRole === 'reviewer' || currentRole === 'producer' || currentRole === 'admin') {
      tabs.push({
        id: 'CLIP_REVIEW',
        label: currentRole === 'reviewer' ? 'Cần duyệt video' : 'Chờ duyệt video',
        count: stats.inClipReview,
        activeClass: 'bg-purple-600 text-white shadow-xs',
        inactiveClass: 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100',
        badgeClass: 'bg-purple-200 text-purple-900 font-bold',
      });
    }

    tabs.push({
      id: 'PUBLISHED',
      label: 'Đã xuất bản',
      count: stats.published,
      activeClass: 'bg-teal-600 text-white shadow-xs',
      inactiveClass: 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100',
      badgeClass: 'bg-teal-200 text-teal-900 font-bold',
    });

    // BR-NEW-E: withdrawn clips get their own tab, shown only when there are some.
    if (stats.withdrawn > 0) {
      tabs.push({
        id: 'WITHDRAWN',
        label: 'Đã gỡ xuất bản',
        count: stats.withdrawn,
        activeClass: 'bg-rose-600 text-white shadow-xs',
        inactiveClass: 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100',
        badgeClass: 'bg-rose-200 text-rose-900 font-bold',
      });
    }

    return tabs;
  }, [currentRole, stats]);

  // Tự động đồng bộ lại tab lọc nếu chuyển role mà tab cũ không còn khả dụng
  useEffect(() => {
    if (selectedStage !== 'ALL' && !visibleTabs.some((t) => t.id === selectedStage)) {
      setSelectedStage('ALL');
    }
  }, [currentRole, visibleTabs, selectedStage]);

  // Áp dụng tìm kiếm và bộ lọc trên danh sách phù hợp với role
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

  // Reset về trang 1 khi thay đổi bộ lọc, từ khóa tìm kiếm, vai trò hoặc phạm vi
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

  return (
    <div className="flex-1 bg-slate-50/70 overflow-y-auto min-h-0 flex flex-col font-sans">
      {/* Top Banner / Hero */}
      <div className="bg-white border-b border-slate-200 px-8 py-6 shadow-2xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold text-brand-600 uppercase tracking-wider mb-1">
              <FolderKanban className="w-4 h-4" />
              <span>Không gian làm việc: {activeGroupName}</span>
              <span className="text-slate-300">•</span>
              <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 font-bold normal-case">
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
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Kho Kịch Bản & Dự Án Video STEM
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {currentRole === 'producer'
                ? 'Danh sách kịch bản đã được phê duyệt sẵn sàng để dựng video và các clip đang sản xuất.'
                : currentRole === 'reviewer'
                ? 'Thẩm định kịch bản do Biên kịch gửi lên và phê duyệt video thành phẩm từ Nhà sản xuất.'
                : 'Chọn kịch bản bên dưới để soạn thảo, chỉnh sửa visual Lego hoặc theo dõi quy trình.'}
            </p>
          </div>

          <div className="flex items-center space-x-3">
            {onScopeChange && (
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
                <button
                  onClick={() => onScopeChange('WORKSPACE')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    scope === 'WORKSPACE'
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Kịch bản nhóm
                </button>
                <button
                  onClick={() => onScopeChange('MINE')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    scope === 'MINE'
                      ? 'bg-white text-brand-700 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Các kịch bản do bạn làm tác giả (GET /api/v1/scripts/mine)"
                >
                  Của tôi
                </button>
              </div>
            )}

            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
              title="Làm mới danh sách"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-brand-600' : ''}`} />
            </button>

            {onOpenLeaderDashboard && (
              <button onClick={onOpenLeaderDashboard}
                className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold cursor-pointer">
                Bảng điều phối
              </button>
            )}

            {canCreate && onProposeProject && (
              <button onClick={onProposeProject}
                className="px-4 py-2.5 border border-brand-300 text-brand-700 hover:bg-brand-50 rounded-xl text-xs font-bold cursor-pointer">
                Đề xuất dự án
              </button>
            )}

            {canCreate && (
              <button
                onClick={onOpenCreateProjectModal}
                className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo Kịch Bản Mới</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Stage Tabs / Stats Bar */}
        <div className="max-w-7xl mx-auto mt-6 flex items-center space-x-2 overflow-x-auto pb-1 text-xs">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedStage(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center space-x-1.5 cursor-pointer shrink-0 ${
                selectedStage === tab.id ? tab.activeClass : tab.inactiveClass
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${tab.badgeClass}`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto w-full px-8 py-6 flex-1 flex flex-col">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tiêu đề kịch bản, môn STEM..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-brand-500 shadow-2xs"
            />
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <span className="text-xs font-semibold text-slate-400">Môn học:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">Tất cả môn học</option>
              <option value="Physics">KHTN / Khoa học / Vật lí</option>
              <option value="Math">Toán học</option>
              <option value="ComputerScience">Tin học & Công nghệ</option>
              <option value="Chemistry">Hóa học (THPT)</option>
              <option value="Biology">Sinh học (THPT)</option>
            </select>
          </div>
        </div>

        {/* Projects Grid */}
        {filteredScripts.length === 0 ? (
          <div className="flex-1 bg-white border border-slate-200 rounded-2xl flex flex-col items-center justify-center p-12 text-center shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center text-3xl mb-3">
              📑
            </div>
            <h3 className="text-base font-bold text-slate-800">Không tìm thấy kịch bản phù hợp</h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1">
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
                className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Soạn Kịch Bản Đầu Tiên
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginatedScripts.map((sc) => {
              const stage = pipelineStage(sc);
              const stageConfig = getProjectStageBadge(sc);
              const subStyle = SUBJECT_COLORS[sc.subject] || {
                bg: 'bg-slate-50',
                text: 'text-slate-700',
                border: 'border-slate-200',
              };

              const isReadyForProducer = stage === 'APPROVED' || stage === 'IN_PRODUCTION';
              const isNeedsWriter = stage === 'DRAFT';
              const isNeedsReviewer = stage === 'SCRIPT_REVIEW' || stage === 'CLIP_REVIEW';

              return (
                <div
                  key={sc.id}
                  onClick={() => onSelectProject(sc.id)}
                  className="group bg-white rounded-2xl border border-slate-200 hover:border-brand-400 hover:shadow-md transition-all duration-200 flex flex-col p-5 cursor-pointer relative overflow-hidden"
                >
                  {/* Top tags */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {onOpenTeam && (
                      <button type="button" onClick={(e) => { e.stopPropagation(); onOpenTeam(sc.id, sc.title); }}
                        aria-label={`Thành viên dự án ${sc.title}`}
                        className="order-last px-2 py-1 rounded-md text-[11px] font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">
                        Thành viên
                      </button>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${subStyle.bg} ${subStyle.text} ${subStyle.border}`}
                    >
                      {formatSubjectByGrade(sc.subject, sc.gradeLevel)}
                    </span>

                    <span
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold border ${stageConfig.bg} ${stageConfig.text} ${stageConfig.border}`}
                    >
                      {stageConfig.label}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-extrabold text-slate-900 group-hover:text-brand-600 transition-colors line-clamp-2 leading-snug mb-3">
                    {sc.title}
                  </h3>

                  {/* Details metadata */}
                  <div className="grid grid-cols-2 gap-2 py-3 border-y border-slate-100 text-xs text-slate-500 mb-4">
                    <div className="flex items-center space-x-1.5">
                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                      <span>{sc.sceneCount ?? sc.scenes?.length ?? 0} Phân cảnh</span>
                    </div>

                    <div className="flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        ~{sc.totalDurationSeconds || (sc.sceneCount ?? sc.scenes?.length ?? 0) * 15}s thời lượng
                      </span>
                    </div>
                  </div>

                  {/* Smart Action Footer by Role */}
                  <div className="mt-auto flex items-center justify-between pt-1">
                    <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                      <User className="w-3 h-3" />
                      <span>{sc.ownerName || 'Thành viên nhóm'}</span>
                    </div>

                    {currentRole === 'producer' ? (
                      <span
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center space-x-1 transition-all ${
                          sc.videoStatus === 'APPROVED'
                            ? 'bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700'
                            : isReadyForProducer
                            ? 'bg-brand-600 text-white shadow-xs group-hover:bg-brand-700'
                            : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                        }`}
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>{sc.videoStatus === 'APPROVED' ? 'Video Đã Duyệt' : isReadyForProducer ? 'Vào Dựng Video' : 'Xem Kịch Bản'}</span>
                      </span>
                    ) : currentRole === 'reviewer' ? (
                      <span
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center space-x-1 transition-all ${
                          sc.videoStatus === 'APPROVED'
                            ? 'bg-emerald-600 text-white shadow-xs group-hover:bg-emerald-700'
                            : stage === 'CLIP_REVIEW'
                            ? 'bg-purple-600 text-white shadow-xs group-hover:bg-purple-700'
                            : stage === 'SCRIPT_REVIEW'
                            ? 'bg-amber-600 text-white shadow-xs group-hover:bg-amber-700'
                            : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                        }`}
                      >
                        {sc.videoStatus === 'APPROVED' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Video Đã Duyệt</span>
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
                            <span>Xem Kịch Bản</span>
                          </>
                        )}
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center space-x-1 transition-all ${
                          sc.scriptStatus === 'CHANGE_REQUESTED'
                            ? 'bg-rose-600 text-white shadow-xs group-hover:bg-rose-700'
                            : isNeedsWriter
                            ? 'bg-brand-600 text-white shadow-xs group-hover:bg-brand-700'
                            : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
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

            {/* Pagination Footer (9 projects/page - 3x3 layout) */}
            <div
              className="mt-6 bg-white rounded-2xl border border-slate-200 px-5 py-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500"
              aria-label="Phân trang danh sách dự án"
            >
              <div className="flex items-center gap-2">
                <span>
                  Hiển thị <strong className="text-slate-800">{startItem}–{endItem}</strong> trong tổng số{' '}
                  <strong className="text-slate-800">{filteredScripts.length}</strong> dự án
                </span>
                <span className="hidden sm:inline text-slate-300">•</span>
                <span className="hidden sm:inline text-[11px] text-slate-400">
                  Trang <strong className="text-slate-700">{safeCurrentPage}</strong> / {totalPages} ({PROJECTS_PER_PAGE} dự án/trang)
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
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
                            className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              p === safeCurrentPage
                                ? 'bg-brand-600 text-white shadow-xs'
                                : 'hover:bg-slate-100 text-slate-600 border border-transparent hover:border-slate-200'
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
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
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
