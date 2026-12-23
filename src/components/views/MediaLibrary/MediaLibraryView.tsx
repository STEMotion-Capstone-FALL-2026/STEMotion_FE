import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Code,
  Download,
  Search,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Calendar,
  User,
  Building,
  Copy,
  Check,
  RefreshCw,
  X,
} from 'lucide-react';
import { STEMScript, STEMSubject } from '../../../types/stem';
import { notifyError } from '../../../lib/toast';
import { libraryService, LibraryItem, type LibraryQuery, type LibraryFilters } from '../../../services/libraryService';
import { StemLearningCard, StemLearningSummaryBadge } from '../../stem/StemLearningCard';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { ClipFileInfo } from '../../files/ClipFileInfo';
import { clipDownloadUrl } from '../../../utils/fileInfo';
import './MediaLibraryView.css';

interface MediaLibraryViewProps {
  script: STEMScript;
  canPublish?: boolean;
  onOpenPublishModal: () => void;
  showToast?: (message: string, type?: 'success' | 'info' | 'warn') => void;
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

  useEffect(() => {
    if (!selectedStemClip) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedStemClip(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStemClip]);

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
      const msg = err.message || 'Không tải được kho học liệu. Vui lòng thử lại.';
      setLoadError(msg);
      notifyError(err, 'Không tải được kho học liệu. Vui lòng thử lại.');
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
      showToast?.('Đã sao chép mã nhúng LMS vào bộ nhớ tạm!', 'success');
      setTimeout(() => setCopiedId(null), 2500);
    }).catch(() => showToast?.('Chưa sao chép được mã nhúng. Hãy mở mã nhúng và sao chép thủ công.', 'warn'));
  };

  const filteredClips = clips; // Server filters before paging and counts the same predicate.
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
    PRIMARY: 'Tiểu học (Lớp 1–5)',
    LOWER_SECONDARY: 'THCS (Lớp 6–9)',
    UPPER_SECONDARY: 'THPT (Lớp 10–12)',
  };
  const GRADE_SUGGESTIONS = Array.from(
    new Set([
      ...(facets?.gradeLevels ?? []),
      'GRADE_1', 'GRADE_2', 'GRADE_3', 'GRADE_4', 'GRADE_5',
      'GRADE_6', 'GRADE_7', 'GRADE_8', 'GRADE_9',
      'GRADE_10', 'GRADE_11', 'GRADE_12',
    ])
  );
  const SUBJECT_SUGGESTIONS = Array.from(
    new Set([...(facets?.subjectIds ?? []), 'Physics', 'Math', 'Chemistry', 'Biology', 'ComputerScience', 'Science', 'Technology'])
  );
  const openFilters = async () => {
    setAdvanced(v=>!v);const request=++facetRequest.current;
    try {const value=await libraryService.getFilters({...query,q:searchQuery});if(request===facetRequest.current)setFacets(value);} catch(err:any){if(request===facetRequest.current && err?.status !== 404){const msg=err.message || 'Không tải được bộ lọc.';setLoadError(msg);notifyError(err, 'Không tải được bộ lọc.');}}
  };

  const getSubjectColor = (subj: STEMSubject) => {
    switch (subj) {
      case 'Math': return 'from-brand-600 to-brand-800 text-brand-200 border-brand-400';
      case 'Physics': return 'from-brand-600 to-brand-800 text-brand-200 border-brand-400';
      case 'Chemistry': return 'from-emerald-600 to-teal-800 text-emerald-200 border-emerald-400';
      case 'Biology': return 'from-amber-600 to-orange-800 text-amber-200 border-amber-400';
      case 'ComputerScience': return 'from-cyan-600 to-brand-800 text-cyan-200 border-cyan-400';
      default: return 'from-slate-700 to-slate-900 text-slate-200 border-slate-400';
    }
  };

  return (
    <main className="flex-1 bg-slate-50 p-6 flex flex-col overflow-y-auto">
      <div className="max-w-6xl w-full mx-auto space-y-6">
        {/* Header Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap justify-between items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Film className="w-6 h-6 text-brand-600" />
              <h1 className="text-xl font-extrabold text-slate-900">
                Thư Viện Clip STEM Học Liệu Số (Media Library)
              </h1>
            </div>
            <p className="text-[13px] text-slate-500 mt-1">
              Kho lưu trữ các video bài giảng STEM đã xuất bản, kèm hồ sơ kiểm định sư phạm và mã nhúng LMS.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void fetchLibraryData()}
              disabled={loading}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Tải lại danh sách"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>

            {(canPublish && script.id && (script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED')) && (
              <button
                onClick={onOpenPublishModal}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-[13px] font-bold flex items-center space-x-1.5 cursor-pointer"
              >
                <Code className="w-[18px] h-[18px]" />
                <span>Xuất Bản Bài Giảng Mới</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <section aria-label="Tìm kiếm và lọc học liệu" className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
            <Search className="w-[18px] h-[18px] absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {setPage(0);setSearchQuery(e.target.value);}}
              placeholder="Tìm kiếm clip giải thích STEM theo tiêu đề, tác giả, bộ môn..."
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-[13px] bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Subject Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedSubject}
              onChange={(e) => {setPage(0);setSelectedSubject(e.target.value as STEMSubject | '');}}
              aria-label="Lọc theo môn học"
              className="px-3 py-2 border border-slate-200 rounded-xl text-[13px] bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500 font-medium text-slate-700"
            >
              <option value="">Tất cả môn STEM</option>
              <option value="Physics">KHTN / Khoa học / Vật lí</option>
              <option value="Math">Toán học</option>
              <option value="ComputerScience">Tin học & Công nghệ</option>
              <option value="Chemistry">Hóa học (THPT)</option>
              <option value="Biology">Sinh học (THPT)</option>
            </select>
          </div>

          <button type="button" onClick={()=>void openFilters()} aria-expanded={advanced} aria-controls="library-stem-filters"
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 aria-expanded:border-brand-300 aria-expanded:bg-brand-50 aria-expanded:text-brand-700 focus-visible:outline-brand-600">
            Bộ lọc STEM <ChevronDown aria-hidden="true" size={15} className={advanced ? 'rotate-180' : ''} />
          </button>
          </div>
        {advanced && <div id="library-stem-filters" className="library-stem-filters mt-4 grid grid-cols-1 gap-x-4 gap-y-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <label>Cấp học
            <select aria-label="Cấp học" value={query.educationLevel || ''} onChange={e=>changeFilter('educationLevel',e.target.value)}>
              <option value="">Tất cả</option>
              {(facets?.educationLevels || ['PRIMARY','LOWER_SECONDARY','UPPER_SECONDARY']).map(x=>(
                <option key={x} value={x}>{EDUCATION_LEVEL_LABELS[x] ?? x}</option>
              ))}
            </select>
          </label>
          <label>Lớp
            <input aria-label="Lọc theo lớp" list="library-grade-options" placeholder="Chọn hoặc nhập (VD: GRADE_8)" value={query.grade || ''} maxLength={128} onChange={e=>changeFilter('grade',e.target.value)}/>
            <datalist id="library-grade-options">
              {GRADE_SUGGESTIONS.map((g) => <option key={g} value={g} />)}
            </datalist>
          </label>
          <label>Môn trong hồ sơ
            <input aria-label="Môn trong hồ sơ" list="library-subject-options" placeholder="Chọn hoặc nhập (VD: Physics)" value={query.subjectId || ''} maxLength={128} onChange={e=>changeFilter('subjectId',e.target.value)}/>
            <datalist id="library-subject-options">
              {SUBJECT_SUGGESTIONS.map((s) => <option key={s} value={s}>{formatSubjectByGrade(s)}</option>)}
            </datalist>
          </label>
          <label>Yêu cầu cần đạt
            <input aria-label="Yêu cầu cần đạt" list="library-outcome-options" placeholder="Chọn hoặc nhập mã YCCĐ..." value={query.outcomeId || ''} maxLength={128} onChange={e=>changeFilter('outcomeId',e.target.value)}/>
            <datalist id="library-outcome-options">
              {(facets?.outcomeIds ?? []).map((o) => <option key={o} value={o} />)}
            </datalist>
          </label>
          <label>Bối cảnh<select aria-label="Bối cảnh học" value={query.usageContext || ''} onChange={e=>changeFilter('usageContext',e.target.value)}><option value="">Tất cả</option><option value="IN_CLASS_SCREEN">Chiếu trong lớp</option><option value="GROUP_PRACTICE">Thực hành nhóm</option></select></label>
          <label>Vai trò bối cảnh<select aria-label="Vai trò bối cảnh" value={query.contextRole || 'PRIMARY'} onChange={e=>changeFilter('contextRole',e.target.value)}><option value="PRIMARY">Chính</option><option value="SECONDARY">Phụ</option><option value="ANY">Bất kỳ</option></select></label>
          <label>Kênh<select aria-label="Kênh sử dụng" value={query.channel || ''} onChange={e=>changeFilter('channel',e.target.value)}><option value="">Tất cả</option><option value="DEPARTMENT_LIBRARY">Kho tổ chuyên môn</option></select></label>
          <label>Hồ sơ<select aria-label="Trạng thái hồ sơ" value={query.verificationStatus || ''} onChange={e=>changeFilter('verificationStatus',e.target.value)}><option value="">Tất cả</option><option value="LEGACY_UNMAPPED">Chưa đối chiếu</option><option value="UNVERIFIED">Chưa thẩm định</option></select></label>
          {hasActiveFilters && (
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[13px] font-semibold cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </div>}
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600">
          <span>Hiển thị: <b>{total ?? filteredClips.length}</b> video · Trang {page + 1}</span>
          <nav aria-label="Phân trang thư viện" className="library-pagination flex items-center gap-1.5">
            <button type="button" aria-label="Trang trước" title="Trang trước" disabled={loading || page===0} onClick={()=>setPage(v=>v-1)}><ChevronLeft size={16} /></button>
            <button type="button" aria-label="Trang sau" title="Trang sau" disabled={loading || (pages!=null ? page+1>=pages : clips.length<20)} onClick={()=>setPage(v=>v+1)}><ChevronRight size={16} /></button>
          </nav>
        </div>

        {/* Video Clips Grid */}
        {loadError && (
          <div role="alert" className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-[15px] text-amber-900 space-y-2">
            <p>{loadError}</p>
            {clips.length > 0 && <p>Đang hiển thị dữ liệu đã tải trước đó.</p>}
            <button disabled={loading} onClick={() => void fetchLibraryData()} className="font-semibold underline disabled:opacity-50">Thử tải lại</button>
          </div>
        )}
        {loading && clips.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-brand-500 animate-spin mx-auto" />
            <p className="text-[13px] font-semibold text-slate-500">Đang tải kho học liệu số từ máy chủ...</p>
          </div>
        ) : filteredClips.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClips.map((clip) => {
              const bgGradient = getSubjectColor(clip.subject);
              return (
                <div
                  key={clip.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden transition-shadow flex flex-col justify-between"
                >
                  {/* Video Thumbnail Header */}
                  <div className={`aspect-video ${bgGradient} p-4 text-white flex flex-col justify-between relative`}>
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-black/30 border border-white/20">
                        {formatSubjectByGrade(clip.subject, clip.learningCard?.gradeKey || clip.gradeLevel)}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-black/40 text-slate-200">
                        {clip.totalDurationSeconds || 60}s ({clip.sceneCount || 0} cảnh)
                      </span>
                    </div>

                    <div>
                      <h2 className="font-bold text-base leading-snug line-clamp-2 drop-">
                        {clip.title}
                      </h2>
                    </div>

                    <div className="flex items-center justify-between text-xs text-white/80 border-t border-white/10 pt-2 mt-2">
                      <span className="flex items-center gap-1 truncate">
                        <Building className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{clip.workspaceName || 'Không gian làm việc'}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <User className="w-3.5 h-3.5" />
                        <span>{clip.ownerName || 'Tác giả'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Body & Actions */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between bg-white text-[13px]">
                    <div className="flex items-center justify-between text-[13px] text-slate-500">
                      <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                        <Check className="w-4 h-4" />
                        <span>Đã xuất bản thư viện</span>
                      </span>
                      {clip.publishedAt && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{new Date(clip.publishedAt).toLocaleDateString('vi-VN')}</span>
                        </span>
                      )}
                    </div>

                    <StemLearningSummaryBadge item={clip} onOpenDetail={setSelectedStemClip} />
                    {clip.videoUrl && clip.file && <ClipFileInfo file={clip.file} />}
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                      {clip.videoUrl ? (
                        <a
                          href={clipDownloadUrl(clip.videoUrl, clip.file?.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-2 px-3 bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold rounded-xl text-center flex items-center justify-center gap-1 transition-colors"
                        >
                          <Download className="w-4 h-4" />
                          <span>Mở / Tải MP4</span>
                        </a>
                      ) : (
                        <span className="flex-1 py-2 text-center text-slate-400 font-medium">Chưa có file</span>
                      )}

                      <button
                        onClick={() => handleCopyEmbed(clip)}
                        className={`py-2 px-3 rounded-xl font-bold flex items-center gap-1 transition-all cursor-pointer ${
                          copiedId === clip.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                        title="Sao chép mã nhúng iframe cho LMS"
                      >
                        {copiedId === clip.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedId === clip.id ? 'Đã chép' : 'Mã iFrame'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : loadError ? null : (
          /* Empty State */
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
            <div className="w-16 h-16 bg-brand-50 text-brand-600 rounded-full flex items-center justify-center mx-auto">
              <Film className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h2 className="text-base font-bold text-slate-800">
                Chưa có video bài giảng nào trong Thư viện học liệu
              </h2>
              <p className="text-[13px] text-slate-500">
                {selectedSubject || searchQuery
                  ? 'Không tìm thấy video nào phù hợp với bộ lọc hiện tại. Thử xóa bộ lọc để xem tất cả.'
                  : 'Các bài giảng sau khi được Reviewer phê duyệt và xuất bản từ Producer Studio sẽ xuất hiện ở đây.'}
              </p>
            </div>
            {canPublish && script.id && (script.videoStatus === 'PUBLISHED' || script.videoStatus === 'APPROVED') ? (
              <button
                onClick={onOpenPublishModal}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-[13px] font-bold rounded-xl cursor-pointer"
              >
                Xuất Bản Bài Giảng Hiện Tại ({script.title})
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Modal Chi Tiết Hồ Sơ STEM */}
      {selectedStemClip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Hồ sơ kiểm định STEM — ${selectedStemClip.title}`}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedStemClip(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-emerald-700">
                  Hồ Sơ Học Liệu STEM
                </p>
                <h2 className="text-base font-extrabold text-slate-900 leading-snug mt-0.5 line-clamp-2">
                  {selectedStemClip.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStemClip(null)}
                aria-label="Đóng hồ sơ STEM"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-[18px] h-[18px]" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              <StemLearningCard item={selectedStemClip} />
            </div>
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedStemClip(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-[13px] font-bold transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
