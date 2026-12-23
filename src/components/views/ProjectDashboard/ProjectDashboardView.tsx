import React, { useState, useMemo, useEffect, useRef } from 'react';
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
  ArrowUp,
} from 'lucide-react';
import { STEMScript, AppView } from '../../../types/stem';
import { pipelineStage, PipelineStage, canRoleSeeProject, canRoleOpenProject } from '../../../lib/pipeline';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { TitleCard, type TitleCardTone } from '../../brand/TitleCard';

interface ProjectDashboardViewProps {
  scripts: STEMScript[];
  currentRole: AppView;
  activeGroupName: string;
  onSelectProject: (projectId: string) => void;
  /** Opens the create dialog; a topic typed on the dashboard fills its title. */
  onOpenCreateProjectModal: (topic?: string) => void;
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
  /** BR-NEW-D: true when the active workspace is INACTIVE or ARCHIVED (read-only). */
  workspaceReadOnly?: boolean;
}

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
    bg: 'bg-brand-50 dark:bg-brand-950/60',
    text: 'text-brand-800 dark:text-brand-300',
    border: 'border-brand-200 dark:border-brand-800/70',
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

/** One dot colour per stage: waiting on someone is amber, moving is teal, done is green. */
const STAGE_TONE: Record<string, string> = {
  DRAFT: 'bg-slate-400',
  SCRIPT_REVIEW: 'bg-amber-500',
  APPROVED: 'bg-emerald-500',
  IN_PRODUCTION: 'bg-brand-500',
  CLIP_REVIEW: 'bg-amber-500',
  PUBLISHED: 'bg-emerald-600',
  WITHDRAWN: 'bg-rose-500',
};


/**
 * A project's card is dark once its clip is finished (approved or published) and light while the
 * work is still going, so the colour says how far along a project is at a glance.
 */
export const thumbTone = (sc: Pick<STEMScript, 'scriptStatus' | 'videoStatus'>): TitleCardTone =>
  sc.scriptStatus === 'APPROVED' && (sc.videoStatus === 'APPROVED' || sc.videoStatus === 'PUBLISHED') ? 'dark' : 'light';

const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

const ProjectThumb: React.FC<{ project: STEMScript; sceneCount: number; seconds: number; badge: { label: string; bg: string; text: string } }> = ({
  project,
  sceneCount,
  seconds,
  badge,
}) => {
  const rendered = project.videoStatus && project.videoStatus !== 'NOT_RENDERED' && project.videoStatus !== 'RENDERING';
  return (
    <TitleCard
      subject={project.subject}
      subjectLabel={formatSubjectByGrade(project.subject, project.gradeLevel)}
      title={project.title}
      scenes={sceneCount}
      tone={thumbTone(project)}
    >
      <span className={`absolute left-2.5 top-2.5 px-2 py-0.5 rounded-md text-xs font-medium ${badge.bg} ${badge.text}`}>{badge.label}</span>
      <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-xs font-medium text-white tabular-nums">
        {rendered && <PlayCircle aria-hidden="true" className="h-3.5 w-3.5" />}
        {formatClock(seconds)}
      </span>
    </TitleCard>
  );
};

/**
 * Knowledge a writer can start from with one click; it only fills the box. CurriculumCatalogTest in the
 * backend checks that the programme teaches each of them in the grade its label names.
 */
const TOPIC_EXAMPLES = [
  { topic: 'Định luật Ohm', subject: 'Physics', label: 'Khoa học tự nhiên 9' },
  { topic: 'Quang hợp', subject: 'Biology', label: 'Sinh học 11' },
  { topic: 'Phản ứng oxi hoá – khử', subject: 'Chemistry', label: 'Hoá học 10' },
  { topic: 'Định lí Pythagore', subject: 'Math', label: 'Toán 8' },
  { topic: 'Thuật toán sắp xếp', subject: 'ComputerScience', label: 'Tin học 11' },
];

/** The selected stage filter takes its stage's own colour. */
const STAGE_ACTIVE: Record<string, string> = {
  ALL: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
  DRAFT: 'bg-slate-700 text-white',
  SCRIPT_REVIEW: 'bg-amber-500 text-amber-950',
  APPROVED: 'bg-emerald-600 text-white',
  IN_PRODUCTION: 'bg-brand-600 text-white',
  CLIP_REVIEW: 'bg-amber-500 text-amber-950',
  PUBLISHED: 'bg-emerald-700 text-white',
  WITHDRAWN: 'bg-rose-600 text-white',
};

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
  workspaceReadOnly = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [topic, setTopic] = useState('');
  const topicInput = useRef<HTMLTextAreaElement>(null);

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

    if (currentRole === 'writer' || currentRole === 'reviewer' || currentRole === 'producer' || currentRole === 'admin') {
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

  const canCreate = currentRole === 'writer' && !workspaceReadOnly;
  const pendingReviewCount = stats.inScriptReview + stats.inClipReview;
  const activeProductionCount = stats.readyForProduce + stats.inProduction;

  const roleName =
    currentRole === 'admin' ? 'Quản trị viên (Admin)'
      : currentRole === 'producer' ? 'Nhà Sản Xuất (Producer)'
      : currentRole === 'reviewer' ? 'Người Thẩm Định (Reviewer)'
      : currentRole === 'writer' ? 'Biên Kịch Viên (Writer)'
      : currentRole;

  const changeRequested = roleAccessibleScripts.filter((s) => s.scriptStatus === 'CHANGE_REQUESTED').length;
  const heroTitle =
    currentRole === 'writer'
      ? 'Hôm nay bạn muốn dạy kiến thức nào?'
      : currentRole === 'reviewer'
      ? pendingReviewCount > 0
        ? `${pendingReviewCount} kịch bản và video đang chờ bạn duyệt`
        : 'Chưa có kịch bản hay video nào chờ bạn duyệt'
      : currentRole === 'producer'
      ? activeProductionCount > 0
        ? `${activeProductionCount} dự án sẵn sàng hoặc đang dựng video`
        : 'Chưa có kịch bản nào sẵn sàng để dựng'
      : `Toàn bộ dự án của ${activeGroupName}`;
  const roleDescription =
    currentRole === 'producer'
      ? 'Kịch bản đã được phê duyệt sẵn sàng để dựng video, các clip đang sản xuất và các dự án đang soạn mà bạn có thể xin tham gia.'
      : currentRole === 'reviewer'
      ? 'Thẩm định kịch bản do Biên kịch gửi lên, phê duyệt video thành phẩm và xin tham gia các dự án đang soạn.'
      : 'Chọn kịch bản bên dưới để soạn thảo, chỉnh sửa visual Lego hoặc theo dõi quy trình.';

  const startFromTopic = (event: React.FormEvent) => {
    event.preventDefault();
    onOpenCreateProjectModal(topic.trim() || undefined);
  };

  const quietButton =
    'px-3.5 h-9 rounded-lg text-[15px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer';

  return (
    <div className="flex-1 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-y-auto min-h-0 flex flex-col">
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 pb-10 flex-1 flex flex-col">
        {/* Where the work starts: a writer types a topic, everyone else sees what waits for them. */}
        <section aria-labelledby="dashboard-hero" className="rounded-3xl bg-brand-50 dark:bg-brand-950/40 px-5 pt-9 pb-9 flex flex-col items-center text-center">
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            {activeGroupName} · Vai trò: {roleName}
          </p>
          <h1 id="dashboard-hero" className="mt-2 text-[26px] sm:text-[32px] font-semibold text-slate-900 dark:text-white max-w-2xl">
            {heroTitle}
          </h1>
          {canCreate ? (
            <>
              <form onSubmit={startFromTopic} className="mt-6 w-full max-w-2xl text-left">
                <div className="rounded-2xl border border-brand-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 dark:focus-within:ring-brand-950 transition-colors">
                  <label htmlFor="dashboard-topic" className="sr-only">Kiến thức cần dạy trong video mới</label>
                  <textarea
                    id="dashboard-topic"
                    ref={topicInput}
                    rows={2}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        onOpenCreateProjectModal(topic.trim() || undefined);
                      }
                    }}
                    placeholder="Gõ kiến thức cần dạy, ví dụ: dẫn nhiệt"
                    className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-3 px-3 pb-3">
                    <span className="text-[13px] text-slate-600 dark:text-slate-400 pl-1">Bước tiếp theo: chọn yêu cầu cần đạt trong chương trình 2018</span>
                    <button
                      type="submit"
                      aria-label="Bắt đầu soạn với chủ đề này"
                      title="Bắt đầu soạn với chủ đề này"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 hover:bg-brand-700 text-white transition-colors cursor-pointer"
                    >
                      <ArrowUp className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </div>
              </form>
              {changeRequested > 0 && (
                <p className="mt-4 text-[15px] text-rose-700 dark:text-rose-300">
                  {changeRequested} kịch bản bị trả về cần bạn sửa lại.
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 text-[15px] text-slate-600 dark:text-slate-400 max-w-xl">{roleDescription}</p>
          )}
        </section>

        {/* Shortcuts, as on the video platforms: one lesson per subject; a click fills the topic box. */}
        {canCreate && (
          <section aria-labelledby="dashboard-shortcuts" className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="dashboard-shortcuts" className="text-lg font-semibold text-slate-900 dark:text-white">Lối tắt</h2>
              <span className="text-[13px] text-slate-600 dark:text-slate-400">Chọn một chủ đề để điền vào ô phía trên</span>
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {TOPIC_EXAMPLES.map((example) => (
                <button
                  key={example.topic}
                  type="button"
                  aria-label={`Dùng chủ đề ${example.topic}`}
                  onClick={() => {
                    setTopic(example.topic);
                    topicInput.current?.focus();
                  }}
                  className="group text-left cursor-pointer"
                >
                  <span className="block rounded-xl ring-1 ring-slate-200/80 dark:ring-slate-800 group-hover:ring-2 group-hover:ring-brand-300 transition-shadow">
                    <TitleCard subject={example.subject} subjectLabel={example.label} title={example.topic} bare />
                  </span>
                  <span className="mt-2 block text-[15px] font-medium leading-snug text-slate-800 dark:text-slate-200 group-hover:text-brand-700">{example.topic}</span>
                  <span className="block text-[13px] text-slate-600 dark:text-slate-400">{example.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="dashboard-projects" className="mt-12 flex-1 flex flex-col">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <h2 id="dashboard-projects" className="whitespace-nowrap text-lg font-semibold text-slate-900 dark:text-white">
              Dự án <span className="text-slate-400 font-normal tabular-nums">{filteredScripts.length}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {onScopeChange && (
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[15px] mr-1">
                  <button
                    onClick={() => onScopeChange('WORKSPACE')}
                    aria-pressed={scope === 'WORKSPACE'}
                    className={`px-3 h-8 rounded-md transition-colors cursor-pointer ${
                      scope === 'WORKSPACE'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Kịch bản nhóm
                  </button>
                  <button
                    onClick={() => onScopeChange('MINE')}
                    aria-pressed={scope === 'MINE'}
                    className={`px-3 h-8 rounded-md transition-colors cursor-pointer ${
                      scope === 'MINE'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
                aria-label="Làm mới danh sách"
                className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                title="Làm mới danh sách"
              >
                <RefreshCw className={`w-[18px] h-[18px] ${isRefreshing ? 'animate-spin text-brand-600 dark:text-brand-400' : ''}`} />
              </button>
              {onOpenLeaderDashboard && (
                <button onClick={onOpenLeaderDashboard} className={quietButton}>
                  Bảng điều phối
                </button>
              )}
              {canCreate && onProposeProject && (
                <button onClick={onProposeProject} className={quietButton}>
                  Đề xuất dự án
                </button>
              )}
            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            {/* The pipeline in the order work moves; each stage is also the list's filter. */}
            <nav aria-label="Lọc theo giai đoạn">
              <ol className="flex flex-wrap gap-1.5">
                {visibleTabs.map((tab) => {
                  const isActive = selectedStage === tab.id;
                  const tone = STAGE_TONE[tab.id] ?? 'bg-slate-400';
                  return (
                    <li key={tab.id}>
                      <button
                        onClick={() => setSelectedStage(tab.id)}
                        aria-pressed={isActive}
                        className={`flex items-center gap-1.5 rounded-full h-9 px-3 text-[15px] whitespace-nowrap transition-colors cursor-pointer ${
                          isActive
                            ? STAGE_ACTIVE[tab.id] ?? STAGE_ACTIVE.ALL
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {tab.id !== 'ALL' && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-current opacity-70' : tone}`} />}
                        <span>{tab.label}</span>
                        <span className={`tabular-nums ${isActive ? 'opacity-75' : 'text-slate-600'}`}>{tab.count}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm theo tiêu đề kịch bản, môn STEM..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 h-10 bg-slate-50 dark:bg-slate-800/70 border border-transparent rounded-lg text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:bg-white focus:border-brand-500"
                />
              </div>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                aria-label="Môn học"
                className="px-3 h-10 bg-slate-50 dark:bg-slate-800/70 border border-transparent rounded-lg text-[15px] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-brand-500 cursor-pointer"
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

          {filteredScripts.length === 0 ? (
            <div className="flex-1 rounded-2xl bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center p-12 text-center">
              <FolderKanban className="w-9 h-9 text-slate-400 mb-3" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-slate-800 dark:text-white">Không tìm thấy kịch bản phù hợp</h3>
              <p className="text-[15px] text-slate-600 dark:text-slate-400 max-w-sm mt-1">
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
                  onClick={() => onOpenCreateProjectModal()}
                  className="mt-4 px-4 h-10 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-[15px] font-medium cursor-pointer"
                >
                  + Soạn Kịch Bản Đầu Tiên
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col bento-enter">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
                {paginatedScripts.map((sc) => {
                  const stage = pipelineStage(sc);
                  const stageConfig = getProjectStageBadge(sc);
                  const sceneCount = sc.sceneCount ?? sc.scenes?.length ?? 0;
                  const seconds = sc.totalDurationSeconds || sceneCount * 15;

                  const isReadyForProducer = stage === 'APPROVED' || stage === 'IN_PRODUCTION';
                  const isNeedsWriter = stage === 'DRAFT';
                  // A reviewer or producer cannot open a draft; the card leads to its team, where they ask to join.
                  const opensTeamInstead = Boolean(onOpenTeam) && !canRoleOpenProject(currentRole, sc).allowed;
                  const canArchive = !workspaceReadOnly && Boolean(onArchiveProject) && Boolean(canArchiveProject?.(sc));

                  const strong = 'bg-brand-600 text-white group-hover:bg-brand-700';
                  const plain = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 group-hover:bg-slate-200 dark:group-hover:bg-slate-700';
                  let actionTone = plain;
                  let actionIcon: React.ReactNode = null;
                  let actionLabel: string;
                  if (currentRole === 'producer') {
                    actionIcon = <PlayCircle className="w-4 h-4" />;
                    actionTone = sc.videoStatus === 'APPROVED' ? 'bg-emerald-600 text-white group-hover:bg-emerald-700' : isReadyForProducer ? strong : plain;
                    actionLabel =
                      sc.videoStatus === 'APPROVED' ? 'Video Đã Duyệt'
                        : sc.videoStatus === 'PUBLISHED' ? 'Đã Xuất Bản'
                        : sc.videoStatus === 'WITHDRAWN' ? 'Đã Gỡ Xuất Bản'
                        : sc.videoStatus === 'IN_QA' ? 'Clip Chờ Duyệt'
                        : isReadyForProducer ? 'Vào Dựng Video'
                        : opensTeamInstead ? 'Thành viên · Xin tham gia'
                        : 'Xem Kịch Bản';
                  } else if (currentRole === 'reviewer') {
                    actionIcon = stage === 'CLIP_REVIEW' && sc.videoStatus !== 'APPROVED' ? <PlayCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />;
                    actionTone =
                      sc.videoStatus === 'APPROVED' ? 'bg-emerald-600 text-white group-hover:bg-emerald-700'
                        : stage === 'CLIP_REVIEW' ? strong
                        : stage === 'SCRIPT_REVIEW' ? 'bg-amber-600 text-white group-hover:bg-amber-700'
                        : plain;
                    actionLabel =
                      sc.videoStatus === 'APPROVED' ? 'Video Đã Duyệt'
                        : sc.videoStatus === 'PUBLISHED' ? 'Đã Xuất Bản'
                        : sc.videoStatus === 'WITHDRAWN' ? 'Đã Gỡ Xuất Bản'
                        : stage === 'CLIP_REVIEW' ? 'Duyệt Video Thành Phẩm'
                        : stage === 'SCRIPT_REVIEW' ? 'Duyệt Kịch Bản'
                        : opensTeamInstead ? 'Thành viên · Xin tham gia'
                        : 'Xem Kịch Bản';
                  } else {
                    actionTone = sc.scriptStatus === 'CHANGE_REQUESTED' ? 'bg-rose-600 text-white group-hover:bg-rose-700' : isNeedsWriter ? strong : plain;
                    actionLabel = sc.scriptStatus === 'CHANGE_REQUESTED' ? 'Sửa Lại Kịch Bản' : isNeedsWriter ? 'Soạn Kịch Bản' : 'Xem Chi Tiết';
                  }

                  return (
                    <div
                      key={sc.id}
                      onClick={() => (opensTeamInstead ? onOpenTeam?.(sc.id, sc.title) : onSelectProject(sc.id))}
                      className="group flex flex-col cursor-pointer"
                    >
                      <div className="rounded-xl ring-1 ring-slate-200/80 dark:ring-slate-800 group-hover:ring-2 group-hover:ring-brand-300 transition-shadow">
                        <ProjectThumb project={sc} sceneCount={sceneCount} seconds={seconds} badge={stageConfig} />
                      </div>

                      <h3 className="mt-3 text-base font-medium text-slate-900 dark:text-white group-hover:text-brand-700 dark:group-hover:text-brand-400 transition-colors line-clamp-2 leading-snug">
                        {sc.title}
                      </h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-slate-600 dark:text-slate-400 tabular-nums">
                        <span>{formatSubjectByGrade(sc.subject, sc.gradeLevel)}</span>
                        {!sc.curriculumCode && <span className="font-medium text-amber-700 dark:text-amber-400">Chưa đối chiếu chương trình</span>}
                        <span className="flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                          {sceneCount} Phân cảnh
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />~{seconds}s thời lượng
                        </span>
                      </p>
                      <p className="mt-0.5 text-[13px] text-slate-600 dark:text-slate-400 flex items-center gap-1 truncate">
                        <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{sc.ownerName || 'Thành viên nhóm'}</span>
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className={`text-[13px] font-medium px-2.5 h-8 rounded-lg flex items-center gap-1 transition-colors ${actionTone}`}>
                          {actionIcon}
                          <span>{actionLabel}</span>
                          {currentRole !== 'producer' && currentRole !== 'reviewer' && <ArrowRight className="w-4 h-4" />}
                        </span>
                        {onOpenTeam && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onOpenTeam(sc.id, sc.title); }}
                            aria-label={`Thành viên dự án ${sc.title}`}
                            className="px-2.5 h-8 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
                            className="px-2.5 h-8 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            Lưu trữ
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div
                className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-400 tabular-nums"
                aria-label="Phân trang danh sách dự án"
              >
                <span>
                  Hiển thị <strong className="font-medium text-slate-800 dark:text-slate-200">{startItem}–{endItem}</strong> trong tổng số{' '}
                  <strong className="font-medium text-slate-800 dark:text-slate-200">{filteredScripts.length}</strong> dự án
                  <span className="hidden sm:inline"> · Trang {safeCurrentPage} / {totalPages} ({PROJECTS_PER_PAGE} dự án/trang)</span>
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safeCurrentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-[13px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Trước</span>
                  </button>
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
                            className={`w-9 h-9 rounded-lg text-[13px] font-medium transition-colors cursor-pointer tabular-nums ${
                              p === safeCurrentPage
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  <button
                    type="button"
                    disabled={safeCurrentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-[13px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Trang sau"
                  >
                    <span>Sau</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
