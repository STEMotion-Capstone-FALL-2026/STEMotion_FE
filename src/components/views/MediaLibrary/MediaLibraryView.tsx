import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Check, Copy, Download, RefreshCw, Search, UploadCloud } from 'lucide-react';
import { STEMScript, STEMSubject } from '../../../types/stem';
import { type AppToastType } from '../../../lib/toast';
import { formatErrorForUser } from '../../../lib/errorMessages';
import { formatDate } from '../../../lib/format';
import { libraryService, LibraryItem, type LibraryQuery, type LibraryFilters } from '../../../services/libraryService';
import { StemLearningCard, StemLearningSummaryBadge, formatGradeLabel } from '../../stem/StemLearningCard';
import { formatSubjectByGrade, SUBJECT_FILTERS } from '../../../lib/stemCurriculum';
import { ClipFileInfo } from '../../files/ClipFileInfo';
import { clipDownloadUrl, formatDuration } from '../../../utils/fileInfo';
import { Chevron } from '../../ui/Chevron';
import { Dialog } from '../../ui/Dialog';
import { Notice } from '../../ui/Notice';
import { Pagination } from '../../ui/Pagination';
import { Select } from '../../ui/Select';
import { Empty, Loading, Spinner } from '../../ui/States';

interface MediaLibraryViewProps {
  script: STEMScript;
  canPublish?: boolean;
  onOpenPublishModal: () => void;
  showToast?: (message: string, type?: AppToastType) => void;
}

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  script,
  canPublish = false,
  onOpenPublishModal,
  showToast,
}) => {
  const [clips, setClips] = useState<LibraryItem[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<STEMSubject | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [advanced,setAdvanced] = useState(false);
  const [query,setQuery] = useState<LibraryQuery>({});
  const [facets,setFacets] = useState<LibraryFilters | null>(null);
  const [page,setPage] = useState(0);
  const [total,setTotal] = useState<number | null>(null);
  const [pages,setPages] = useState<number | null>(null);
  const facetRequest = useRef(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requestId = useRef(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedStemClip, setSelectedStemClip] = useState<LibraryItem | null>(null);

  const fetchLibraryData = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    setLoadError('');
    try {
      // The subject selector already contains the supported subjects; it needs no filters fetch.
      const clipList = await libraryService.getPublishedClips(selectedSubject, undefined, {...query, q:searchQuery, page, size:20});
      if (request !== requestId.current) return;
      setClips(clipList);
      setTotal(clipList.pagination?.total ?? null);setPages(clipList.pagination?.pages ?? null);
    } catch (err: any) {
      if (request !== requestId.current) return;
      setLoadError(formatErrorForUser(err, 'Không tải được thư viện. Hãy thử lại.'));
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [selectedSubject,query,searchQuery,page]);

  useEffect(() => {
    setClips([]);
    void fetchLibraryData();
    return () => { requestId.current++; };
  }, [fetchLibraryData]);

  const handleCopyEmbed = (clip: LibraryItem) => {
    const code = clip.embedCode || `<iframe src="${clip.videoUrl}" width="100%" height="450" frameborder="0" allowfullscreen></iframe>`;
    navigator.clipboard.writeText(code).then(() => {
      setCopiedId(clip.id);
      showToast?.(`Đã sao chép mã nhúng của "${clip.title}".`, 'success');
      setTimeout(() => setCopiedId(null), 2500);
    }).catch(() => showToast?.('Không sao chép được mã nhúng. Hãy cho phép trình duyệt dùng bộ nhớ tạm rồi thử lại.', 'error'));
  };

  const changeFilter = (key: keyof LibraryQuery,value: string) => {setPage(0);setQuery(old=>({...old,[key]:value}));};
  const hasActiveFilters = Boolean(
    searchQuery || selectedSubject || Object.values(query).some((v) => v !== '' && v != null)
  );
  const resetAllFilters = () => {
    setPage(0);
    setSearchQuery('');
    setSelectedSubject('');
    setQuery({});
  };
  const EDUCATION_LEVEL_LABELS: Record<string, string> = {
    PRIMARY: 'Tiểu học (lớp 1–5)',
    LOWER_SECONDARY: 'THCS (lớp 6–9)',
    UPPER_SECONDARY: 'THPT (lớp 10–12)',
  };
  const openFilters = async () => {
    setAdvanced(v=>!v);const request=++facetRequest.current;
    try {const value=await libraryService.getFilters({...query,q:searchQuery});if(request===facetRequest.current)setFacets(value);} catch(err:any){if(request===facetRequest.current && err?.status !== 404)setLoadError(formatErrorForUser(err, 'Không tải được bộ lọc. Hãy thử lại.'));}
  };

  const filterBox = (label: string, control: React.ReactNode) => <div className="min-w-0"><span className="field-label field-label-sm">{label}</span>{control}</div>;

  return (
    <main className="flex flex-1 flex-col overflow-y-auto bg-slate-50 p-4 text-sm text-slate-800 sm:p-6">
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="heading-page">Thư viện video STEM</h1>
            <p className="text-slate-600">Video đã được duyệt và xuất bản. Mở video để xem yêu cầu cần đạt, việc học sinh làm và người duyệt.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void fetchLibraryData()} disabled={loading} className="btn btn-ghost">{loading ? <Spinner /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />} Làm mới</button>
            {canPublish && script.id && (script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED') && (
              <button type="button" onClick={onOpenPublishModal} title={script.title} className="btn btn-primary"><UploadCloud aria-hidden="true" className="h-4 w-4" /> Xuất bản video đang mở</button>
            )}
          </div>
        </div>

        <section aria-label="Tìm và lọc video" className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-64">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <input type="search" aria-label="Tìm video" value={searchQuery} onChange={(e) => { setPage(0); setSearchQuery(e.target.value); }} placeholder="Tìm theo tên video hoặc lớp" className="field pl-9" />
            </div>
            <Select value={selectedSubject} onChange={(e) => { setPage(0); setSelectedSubject(e.target.value as STEMSubject | ''); }} aria-label="Lọc theo môn học" className="!w-full sm:!w-56">
              <option value="">Tất cả môn</option>
              {SUBJECT_FILTERS.map((subject) => <option key={subject.value} value={subject.value}>{subject.label}</option>)}
            </Select>
            <button type="button" onClick={() => void openFilters()} aria-expanded={advanced} aria-controls="library-stem-filters" className="btn btn-secondary">Thêm bộ lọc <Chevron open={advanced} /></button>
            {hasActiveFilters && <button type="button" onClick={resetAllFilters} className="btn btn-ghost">Xóa bộ lọc</button>}
          </div>
          {advanced && (
            <div id="library-stem-filters" className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-4">
              {filterBox('Cấp học', <Select aria-label="Cấp học" value={query.educationLevel || ''} onChange={(e) => changeFilter('educationLevel', e.target.value)}>
                <option value="">Tất cả</option>
                {(facets?.educationLevels || ['PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY']).map((x) => <option key={x} value={x}>{EDUCATION_LEVEL_LABELS[x] ?? x}</option>)}
              </Select>)}
              {filterBox('Lớp', <Select aria-label="Lọc theo lớp" value={query.grade || ''} onChange={(e) => changeFilter('grade', e.target.value)}>
                <option value="">Tất cả</option>
                {(facets?.gradeLevels ?? []).map((g) => <option key={g} value={g}>{formatGradeLabel(g)}</option>)}
              </Select>)}
              {filterBox('Yêu cầu cần đạt', <Select aria-label="Yêu cầu cần đạt" value={query.curriculumCode || ''} onChange={(e) => changeFilter('curriculumCode', e.target.value)}>
                <option value="">{facets?.curriculumCodes?.length ? 'Tất cả' : 'Chưa có video nào gắn'}</option>
                {(facets?.curriculumCodes ?? []).map((code, i) => <option key={code} value={code}>{facets?.curriculumTexts?.[i] ?? code}</option>)}
              </Select>)}
              {filterBox('Dùng khi', <Select aria-label="Bối cảnh học" value={query.usageContext || ''}
                onChange={(e) => { setPage(0); setQuery((old) => ({ ...old, usageContext: e.target.value, contextRole: e.target.value ? 'ANY' : '' })); }}>
                <option value="">Tất cả</option><option value="IN_CLASS_SCREEN">Chiếu trong lớp</option><option value="GROUP_PRACTICE">Thực hành nhóm</option>
              </Select>)}
            </div>
          )}
        </section>

        {loadError && (
          <Notice tone="error" action={<button type="button" disabled={loading} onClick={() => void fetchLibraryData()} className="btn btn-secondary btn-sm">Tải lại</button>}>
            {loadError}{clips.length > 0 && ' Danh sách bên dưới là bản tải trước đó.'}
          </Notice>
        )}
        {loading && clips.length === 0 ? <Loading what="thư viện" className="py-16" /> : clips.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {clips.map((clip) => (
                <article key={clip.id} aria-label={clip.title} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="relative flex aspect-video flex-col justify-between bg-brand-800 p-4 text-white">
                    <div className="flex items-start justify-between gap-2 text-[13px] font-medium">
                      <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5">{formatSubjectByGrade(clip.subject, clip.learningCard?.gradeKey || clip.gradeLevel)}</span>
                      <span className="shrink-0 rounded-md bg-black/40 px-2 py-0.5 tabular-nums">{formatDuration(clip.file?.durationSec ?? clip.totalDurationSeconds)} · {clip.sceneCount} cảnh</span>
                    </div>
                    <h2 className="line-clamp-3 text-base font-bold leading-snug">{clip.title}</h2>
                    <p className="truncate text-[13px] text-white/85">{[clip.ownerName, clip.workspaceName].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <StemLearningSummaryBadge item={clip} onOpenDetail={setSelectedStemClip} />
                    {clip.videoUrl && clip.file && <ClipFileInfo file={clip.file} hideUnknownSize />}
                    {clip.publishedAt && <p className="text-[13px] text-slate-600">Xuất bản ngày {formatDate(clip.publishedAt)}</p>}
                    <div className="mt-auto flex flex-wrap items-center gap-2">
                      {clip.videoUrl
                        ? <a href={clipDownloadUrl(clip.videoUrl, clip.file?.name)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm flex-1"><Download aria-hidden="true" className="h-4 w-4" /> Tải video</a>
                        : <span className="flex-1 text-[13px] text-slate-600">Chưa có tệp video</span>}
                      <button type="button" onClick={() => handleCopyEmbed(clip)} disabled={!clip.videoUrl} className="btn btn-secondary btn-sm" title="Sao chép mã để dán video vào LMS (Moodle, Canvas…)">
                        {copiedId === clip.id ? <Check aria-hidden="true" className="h-4 w-4 text-emerald-700" /> : <Copy aria-hidden="true" className="h-4 w-4" />} Mã nhúng
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {(page > 0 || (pages != null ? pages > 1 : clips.length >= 20)) && (
              <Pagination page={page} pages={pages ?? undefined} hasNext={clips.length >= 20} disabled={loading} onPage={setPage}>{total != null && `${total} video`}</Pagination>
            )}
          </>
        ) : loadError ? null : (
          <div className="card">
            {hasActiveFilters
              ? <Empty title="Không có video nào khớp." action={<button type="button" onClick={resetAllFilters} className="btn btn-secondary">Xóa bộ lọc</button>} />
              : <Empty title="Chưa có video nào.">Video hiện ở đây sau khi Reviewer duyệt và Producer xuất bản.</Empty>}
          </div>
        )}
      </div>

      {selectedStemClip && (
        <Dialog title={selectedStemClip.title} size="xl" onClose={() => setSelectedStemClip(null)} closeLabel="Đóng video">
          {selectedStemClip.videoUrl && (
            <video controls preload="metadata" src={selectedStemClip.videoUrl} className="mx-auto max-h-[55vh] w-full rounded-lg bg-slate-900 object-contain" aria-label={`Video ${selectedStemClip.title}`} />
          )}
          <StemLearningCard item={selectedStemClip} />
        </Dialog>
      )}
    </main>
  );
};
