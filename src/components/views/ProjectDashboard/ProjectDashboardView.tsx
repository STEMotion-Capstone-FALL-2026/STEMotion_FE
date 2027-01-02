import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Archive, ArrowUp, CheckCircle2, Clapperboard, PencilLine, PlayCircle, RefreshCw, Search, Users } from 'lucide-react';
import { STEMScript, AppView } from '../../../types/stem';
import { pipelineStage, PipelineStage, canRoleSeeProject, canRoleOpenProject } from '../../../lib/pipeline';
import { STAGE_STATUS, projectStatus } from '../../../lib/status';
import { formatGradeDisplay, formatSubjectByGrade, SUBJECT_FILTERS } from '../../../lib/stemCurriculum';
import { formatDuration } from '../../../utils/fileInfo';
import { TitleCard, type TitleCardTone } from '../../brand/TitleCard';
import { Menu } from '../../ui/Menu';
import { Pagination } from '../../ui/Pagination';
import { Select } from '../../ui/Select';
import { Empty, Spinner } from '../../ui/States';
import { StatusBadge } from '../../ui/StatusBadge';

interface ProjectDashboardViewProps {
  scripts: STEMScript[];
  currentRole: AppView;
  activeGroupName: string;
  onSelectProject: (projectId: string) => void;
  /** Opens the create dialog; a topic typed on the dashboard fills its title. */
  onOpenCreateProjectModal: (topic?: string) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  /** True while the initial workspace role and project list are loading. */
  isLoading?: boolean;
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

const PROJECTS_PER_PAGE = 9;
const STAGES: PipelineStage[] = ['DRAFT', 'SCRIPT_REVIEW', 'APPROVED', 'IN_PRODUCTION', 'CLIP_REVIEW', 'PUBLISHED', 'WITHDRAWN'];

/**
 * A project's card is dark once its clip is finished (approved or published) and light while the
 * work is still going, so the colour says how far along a project is at a glance.
 */
export const thumbTone = (sc: Pick<STEMScript, 'scriptStatus' | 'videoStatus'>): TitleCardTone =>
  sc.scriptStatus === 'APPROVED' && (sc.videoStatus === 'APPROVED' || sc.videoStatus === 'PUBLISHED') ? 'dark' : 'light';

/** 0: this role has to act on it now; 1: this role is still working on it; 2: nothing to do. */
export const turnOf = (role: AppView, sc: STEMScript): 0 | 1 | 2 => {
  const stage = pipelineStage(sc);
  if (role === 'writer') return sc.scriptStatus === 'CHANGE_REQUESTED' ? 0 : stage === 'DRAFT' ? 1 : 2;
  if (role === 'reviewer') return stage === 'SCRIPT_REVIEW' || (stage === 'CLIP_REVIEW' && sc.videoStatus !== 'APPROVED') ? 0 : 2;
  // An approved clip goes back to the Producer, who publishes it.
  if (role === 'producer') return stage === 'APPROVED' || sc.videoStatus === 'APPROVED' ? 0 : stage === 'IN_PRODUCTION' ? 1 : 2;
  return 2;
};

/** The one thing this role does with the project next. */
const nextStep = (role: AppView, sc: STEMScript): { label: string; Icon?: typeof PlayCircle } => {
  const stage = pipelineStage(sc);
  if (role === 'writer' && sc.scriptStatus === 'CHANGE_REQUESTED') return { label: 'Sửa kịch bản', Icon: PencilLine };
  if (role === 'writer' && stage === 'DRAFT') return { label: 'Soạn tiếp', Icon: PencilLine };
  if (role === 'reviewer' && stage === 'SCRIPT_REVIEW') return { label: 'Duyệt kịch bản', Icon: CheckCircle2 };
  if (role === 'reviewer' && turnOf(role, sc) === 0) return { label: 'Duyệt video', Icon: PlayCircle };
  if (role === 'producer' && sc.scriptStatus === 'APPROVED' && sc.videoStatus === 'APPROVED') {
    return { label: sc.videoUrl ? 'Xuất bản video' : 'Kết xuất & xuất bản', Icon: PlayCircle };
  }
  if (role === 'producer' && (stage === 'APPROVED' || stage === 'IN_PRODUCTION')) return { label: 'Dựng video', Icon: Clapperboard };
  return { label: role === 'writer' || role === 'admin' ? 'Xem kịch bản' : stage === 'SCRIPT_REVIEW' || stage === 'DRAFT' ? 'Xem kịch bản' : 'Xem video' };
};

/**
 * Knowledge a writer can start from with one click; it only fills the box. CurriculumCatalogTest in the
 * backend checks that the programme teaches each of them in the grade its label names.
 */
const TOPIC_EXAMPLES = [
  { topic: 'Định luật Ohm', subject: 'Physics', label: 'Khoa học tự nhiên 9' },
  { topic: 'Quang hợp', subject: 'Biology', label: 'Sinh học 11' },
  { topic: 'Phản ứng oxi hóa – khử', subject: 'Chemistry', label: 'Hóa học 10' },
  { topic: 'Định lí Pythagore', subject: 'Math', label: 'Toán 8' },
  { topic: 'Thuật toán sắp xếp', subject: 'ComputerScience', label: 'Tin học 11' },
];

export const ProjectDashboardView: React.FC<ProjectDashboardViewProps> = ({
  scripts, currentRole, activeGroupName, onSelectProject, onOpenCreateProjectModal, onRefresh, isRefreshing = false, isLoading = false, scope = 'WORKSPACE', onScopeChange,
  onProposeProject, onOpenLeaderDashboard, onOpenTeam, canArchiveProject, onArchiveProject, workspaceReadOnly = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('ALL');
  const [selectedStage, setSelectedStage] = useState<PipelineStage | 'ALL'>('ALL');
  const [page, setPage] = useState(0);
  const [topic, setTopic] = useState('');
  const topicInput = useRef<HTMLTextAreaElement>(null);

  /** What waits for this role comes first; the rest keeps the server's order, newest first. */
  const projects = useMemo(
    () => scripts.filter((sc) => canRoleSeeProject(currentRole, sc)).sort((a, b) => turnOf(currentRole, a) - turnOf(currentRole, b)),
    [scripts, currentRole],
  );
  const stages = useMemo(
    () => STAGES.map((id) => ({ id, count: projects.filter((sc) => pipelineStage(sc) === id).length })).filter((stage) => stage.count > 0),
    [projects],
  );
  useEffect(() => {
    if (selectedStage !== 'ALL' && !stages.some((stage) => stage.id === selectedStage)) setSelectedStage('ALL');
  }, [stages, selectedStage]);

  const found = useMemo(() => {
    const words = searchTerm.trim().toLowerCase();
    return projects.filter((sc) =>
      (selectedSubject === 'ALL' || sc.subject === selectedSubject)
      && (selectedStage === 'ALL' || pipelineStage(sc) === selectedStage)
      && [sc.title, sc.gradeLevel, formatGradeDisplay(sc.gradeLevel), formatSubjectByGrade(sc.subject, sc.gradeLevel)].some((text) => text?.toLowerCase().includes(words)));
  }, [projects, searchTerm, selectedSubject, selectedStage]);

  useEffect(() => { setPage(0); }, [searchTerm, selectedSubject, selectedStage, currentRole, scope]);
  const pages = Math.max(1, Math.ceil(found.length / PROJECTS_PER_PAGE));
  const shownPage = Math.min(page, pages - 1);
  const shown = found.slice(shownPage * PROJECTS_PER_PAGE, (shownPage + 1) * PROJECTS_PER_PAGE);

  const canCreate = currentRole === 'writer' && !workspaceReadOnly;
  const sentBack = projects.filter((sc) => sc.scriptStatus === 'CHANGE_REQUESTED');
  const waiting = projects.filter((sc) => turnOf(currentRole, sc) === 0).length;
  const heroTitle =
    currentRole === 'writer' ? 'Hôm nay bạn muốn dạy kiến thức nào?'
      : currentRole === 'reviewer' ? (waiting > 0 ? `${waiting} kịch bản và video đang chờ bạn duyệt` : 'Chưa có kịch bản hay video nào chờ bạn duyệt')
      : currentRole === 'producer' ? (waiting > 0 ? `${waiting} dự án đang chờ bạn dựng hoặc xuất bản` : 'Chưa có dự án nào chờ bạn dựng')
      : activeGroupName ? `Toàn bộ dự án của ${activeGroupName}` : 'Toàn bộ dự án';
  const heroText =
    currentRole === 'producer' ? 'Việc chờ bạn nằm ở đầu danh sách. Dự án đang soạn thì bạn có thể xin tham gia.'
      : currentRole === 'reviewer' ? 'Việc chờ bạn nằm ở đầu danh sách. Dự án đang soạn thì bạn có thể xin tham gia.'
      : 'Chọn dự án bên dưới để xem đang ở bước nào.';

  const startFromTopic = (event?: React.FormEvent) => {
    event?.preventDefault();
    onOpenCreateProjectModal(topic.trim() || undefined);
  };
  const filtered = Boolean(searchTerm || selectedSubject !== 'ALL' || selectedStage !== 'ALL');
  const clearFilters = () => { setSearchTerm(''); setSelectedSubject('ALL'); setSelectedStage('ALL'); };

  // One lesson per subject; a click fills the topic box. New people see it first, others after their own projects.
  const shortcuts = canCreate && (
    <section aria-labelledby="dashboard-shortcuts" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="dashboard-shortcuts" className="heading-section">Lối tắt</h2>
        <span className="text-[13px] text-slate-600">Chọn một chủ đề để điền vào ô phía trên</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {TOPIC_EXAMPLES.map((example) => (
          <button key={example.topic} type="button" aria-label={`Dùng chủ đề ${example.topic}`} className="group cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            onClick={() => { setTopic(example.topic); topicInput.current?.focus(); }}>
            <span className="block rounded-xl ring-1 ring-slate-200/80 transition-shadow group-hover:ring-2 group-hover:ring-brand-300">
              <TitleCard subject={example.subject} subjectLabel={example.label} title={example.topic} bare />
            </span>
            <span className="mt-2 block text-sm font-semibold text-slate-900 group-hover:text-brand-700">{example.topic}</span>
            <span className="block text-[13px] text-slate-600">{example.label}</span>
          </button>
        ))}
      </div>
    </section>
  );

  const showListSkeleton = isLoading || (isRefreshing && projects.length === 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white text-sm text-slate-800">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-10 pt-5 sm:px-6 lg:px-8">
        {/* Where the work starts: a writer types a topic, everyone else sees what waits for them. */}
        {isLoading ? (
          <section aria-label="Đang tải kho kịch bản" aria-busy="true" className="flex flex-col items-center rounded-3xl bg-brand-50 px-5 py-6 text-center">
            <div aria-hidden="true" className="h-8 w-72 max-w-full animate-pulse rounded-lg bg-brand-200/60" />
            <div aria-hidden="true" className="mt-4 h-[92px] w-full max-w-2xl animate-pulse rounded-2xl border border-brand-200/60 bg-white/80" />
          </section>
        ) : (
        <section aria-labelledby="dashboard-hero" className={`flex flex-col items-center rounded-3xl bg-brand-50 px-5 text-center ${projects.length ? 'py-5' : 'py-9'}`}>
          <h1 id="dashboard-hero" className={`max-w-2xl font-semibold leading-tight text-slate-900 ${projects.length ? 'text-2xl' : 'text-[26px] sm:text-[32px]'}`}>{heroTitle}</h1>
          {canCreate ? (
            <>
              <form onSubmit={startFromTopic} className="mt-4 w-full max-w-2xl text-left">
                <div className="rounded-2xl border border-brand-200 bg-white transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
                  <label htmlFor="dashboard-topic" className="sr-only">Kiến thức cần dạy trong video mới</label>
                  <textarea id="dashboard-topic" ref={topicInput} rows={projects.length ? 1 : 2} value={topic} onChange={(e) => setTopic(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); startFromTopic(); } }}
                    placeholder="Gõ kiến thức cần dạy, ví dụ: dẫn nhiệt"
                    className="block w-full resize-none rounded-2xl bg-transparent px-4 pb-1 pt-3 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none" />
                  <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
                    <span className="pl-1 text-[13px] text-slate-600">Bước tiếp theo: chọn yêu cầu cần đạt trong chương trình 2018</span>
                    <button type="submit" aria-label="Bắt đầu soạn với chủ đề này" title="Bắt đầu soạn với chủ đề này" className="btn btn-primary btn-icon"><ArrowUp aria-hidden="true" className="h-[18px] w-[18px]" /></button>
                  </div>
                </div>
              </form>
              {sentBack.length > 0 && (
                <button type="button" className="btn btn-danger mt-3 max-w-full" onClick={() => (sentBack.length === 1 ? onSelectProject(sentBack[0].id) : setSelectedStage('DRAFT'))}>
                  <PencilLine aria-hidden="true" className="h-4 w-4" />
                  <span className="truncate">{sentBack.length === 1 ? `Reviewer yêu cầu sửa "${sentBack[0].title}"` : `${sentBack.length} kịch bản bị trả về, cần bạn sửa`}</span>
                </button>
              )}
            </>
          ) : <p className="mt-1.5 max-w-xl text-slate-700">{heroText}</p>}
        </section>
        )}

        {!isLoading && projects.length === 0 && shortcuts}

        <section aria-labelledby="dashboard-projects" className="mt-6 flex flex-1 flex-col">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="dashboard-projects" className="heading-section mr-1 whitespace-nowrap">Dự án</h2>
            {onScopeChange && (
              <div className="tabs" role="group" aria-label="Phạm vi dự án">
                <button type="button" onClick={() => onScopeChange('WORKSPACE')} aria-pressed={scope === 'WORKSPACE'} className="tab">Tất cả</button>
                <button type="button" onClick={() => onScopeChange('MINE')} aria-pressed={scope === 'MINE'} className="tab" title="Dự án bạn tạo hoặc tham gia">Của tôi</button>
              </div>
            )}
            <button type="button" onClick={onRefresh} disabled={isRefreshing || isLoading} aria-label="Làm mới danh sách" title="Làm mới danh sách" className="btn btn-ghost btn-sm btn-icon">
              {isRefreshing || isLoading ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />}
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {isLoading ? (
                <div aria-hidden="true" className="h-9 w-32 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                <>
                  {canCreate && onProposeProject && <button type="button" onClick={onProposeProject} className="btn btn-secondary">Đề xuất dự án</button>}
                  {onOpenLeaderDashboard && <button type="button" onClick={onOpenLeaderDashboard} className="btn btn-secondary">Bảng điều phối</button>}
                </>
              )}
            </div>
          </div>

          {showListSkeleton ? (
            <div role="status" aria-busy="true" className="space-y-4">
              <span className="sr-only">Đang tải danh sách dự án</span>
              <div aria-hidden="true" className="flex flex-wrap items-center gap-2">
                <div className="mr-auto flex flex-wrap gap-1.5">
                  <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-8 w-28 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100 sm:w-60" />
                  <div className="h-10 w-36 animate-pulse rounded-lg bg-slate-100 sm:w-44" />
                </div>
              </div>
              <div aria-hidden="true" className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="flex flex-col">
                    <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-100 ring-1 ring-slate-200/70" />
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="h-3.5 w-24 animate-pulse rounded bg-slate-100" />
                        <div className="h-3.5 w-36 animate-pulse rounded bg-slate-100" />
                      </div>
                      <div className="h-8 w-24 shrink-0 animate-pulse rounded-lg bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
          <>
          {projects.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {/* The pipeline in the order work moves; a stage nobody is in is left out. */}
              <nav aria-label="Lọc theo giai đoạn" className="tabs mr-auto">
                <button type="button" onClick={() => setSelectedStage('ALL')} aria-pressed={selectedStage === 'ALL'} className="tab">Tất cả <span className="font-normal tabular-nums">{projects.length}</span></button>
                {stages.map(({ id, count }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedStage(id)}
                    aria-pressed={selectedStage === id}
                    title={id === 'CLIP_REVIEW' ? 'Video đang chờ Reviewer duyệt hoặc đã duyệt chờ xuất bản' : undefined}
                    className="tab"
                  >
                    {STAGE_STATUS[id].label} <span className="font-normal tabular-nums">{count}</span>
                  </button>
                ))}
              </nav>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
              <div className="relative w-full sm:w-60">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
                <input type="search" aria-label="Tìm dự án" placeholder="Tìm theo tên, môn, lớp" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="field pl-9" />
              </div>
              <Select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} aria-label="Môn học" className="!w-full sm:!w-44">
                <option value="ALL">Tất cả môn</option>
                {SUBJECT_FILTERS.map((subject) => <option key={subject.value} value={subject.value}>{subject.label}</option>)}
              </Select>
              </div>
            </div>
          )}

          {found.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-2xl bg-slate-50 py-10">
              {filtered
                ? <Empty title="Không có dự án nào khớp." action={<button type="button" onClick={clearFilters} className="btn btn-secondary">Xóa bộ lọc</button>} />
                : <Empty title="Chưa có dự án nào.">
                    {currentRole === 'producer' ? 'Dự án hiện ở đây khi Reviewer duyệt xong kịch bản.'
                      : currentRole === 'reviewer' ? 'Kịch bản và video cần duyệt sẽ hiện ở đây.'
                      : canCreate ? 'Gõ kiến thức cần dạy ở ô phía trên để tạo kịch bản đầu tiên.' : 'Kịch bản của không gian làm việc sẽ hiện ở đây.'}
                  </Empty>}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((sc) => {
                  const sceneCount = sc.sceneCount ?? sc.scenes?.length ?? 0;
                  // A reviewer or producer cannot open a draft; the card leads to its team, where they ask to join and the Leader lets people in.
                  const leadsToTeam = Boolean(onOpenTeam) && !canRoleOpenProject(currentRole, sc).allowed;
                  const step = leadsToTeam ? { label: 'Thành viên dự án', Icon: Users } : nextStep(currentRole, sc);
                  const open = () => (leadsToTeam ? onOpenTeam?.(sc.id, sc.title) : onSelectProject(sc.id));
                  return (
                    <article key={sc.id} aria-label={sc.title} onClick={open} className="group flex cursor-pointer flex-col">
                      <div className="rounded-xl ring-1 ring-slate-200/80 transition-shadow group-hover:ring-2 group-hover:ring-brand-300">
                        <TitleCard subject={sc.subject} subjectLabel={formatSubjectByGrade(sc.subject, sc.gradeLevel)} title={sc.title} scenes={sceneCount} tone={thumbTone(sc)}>
                          <StatusBadge status={projectStatus(sc)} className="absolute left-2.5 top-2.5" />
                          {Boolean(sc.totalDurationSeconds) && <span className="absolute right-2.5 top-2.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[13px] font-medium tabular-nums text-white" title="Thời lượng">{formatDuration(sc.totalDurationSeconds!)}</span>}
                        </TitleCard>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <p className="min-w-0 flex-1 text-[13px] text-slate-600">
                          <span className="block">{[formatGradeDisplay(sc.gradeLevel), `${sceneCount} cảnh`].filter(Boolean).join(' · ')}</span>
                          {sc.ownerName && <span className="block truncate" title={`Người viết: ${sc.ownerName}`}>{sc.ownerName}</span>}
                          {!sc.curriculumCode && <span className="block font-medium text-amber-800">Chưa đối chiếu chương trình</span>}
                        </p>
                        <button type="button" onClick={(e) => { e.stopPropagation(); open(); }} aria-label={`${step.label}: ${sc.title}`}
                          className={`btn btn-sm ${turnOf(currentRole, sc) === 0 ? 'btn-primary' : 'btn-secondary'}`}>
                          {step.Icon && <step.Icon aria-hidden="true" className="h-4 w-4" />} {step.label}
                        </button>
                        <Menu label={`Thao tác khác với dự án ${sc.title}`} items={[
                          onOpenTeam && !leadsToTeam && { label: 'Thành viên dự án', icon: Users, onSelect: () => onOpenTeam(sc.id, sc.title) },
                          !workspaceReadOnly && onArchiveProject && canArchiveProject?.(sc) && { label: 'Lưu trữ dự án', icon: Archive, danger: true, hint: 'Rời khỏi danh sách, lịch sử vẫn giữ', onSelect: () => onArchiveProject(sc) },
                        ]} />
                      </div>
                    </article>
                  );
                })}
              </div>
              {pages > 1 && (
                <Pagination className="mt-6" page={shownPage} pages={pages} onPage={setPage}>
                  Hiển thị {shownPage * PROJECTS_PER_PAGE + 1}–{Math.min((shownPage + 1) * PROJECTS_PER_PAGE, found.length)} trong {found.length} dự án
                </Pagination>
              )}
            </>
          )}
          </>
          )}
        </section>

        {!isLoading && projects.length > 0 && shortcuts}
      </div>
    </div>
  );
};
