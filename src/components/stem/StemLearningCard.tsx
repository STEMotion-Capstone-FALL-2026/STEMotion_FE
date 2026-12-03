import React from 'react';
import { CheckCircle2, ChevronRight, Copy, Check, FileText, ShieldAlert, BookOpen, Users, Sparkles } from 'lucide-react';
import type { LearningCard, LearningCardSourceLocator, LibraryItem } from '../../services/libraryService';

const contextName = (key?: string) =>
  key === 'IN_CLASS_SCREEN'
    ? 'Chiếu chung trong lớp'
    : key === 'GROUP_PRACTICE'
      ? 'Thực hành nhóm'
      : 'Chưa đối chiếu';

const SUBJECT_LABELS: Record<string, string> = {
  Math: 'Toán học',
  Physics: 'Vật lý',
  Chemistry: 'Hóa học',
  Biology: 'Sinh học',
  ComputerScience: 'Tin học',
  Science: 'Khoa học',
  Technology: 'Công nghệ',
  NaturalScience: 'Khoa học tự nhiên',
};

const EDUCATION_LEVEL_LABELS: Record<string, string> = {
  PRIMARY: 'Tiểu học',
  LOWER_SECONDARY: 'THCS',
  UPPER_SECONDARY: 'THPT',
};

export function formatGradeLabel(gradeKey?: string): string {
  if (!gradeKey) return 'Chưa khai báo';
  const match = /^GRADE_(\d{1,2})$/i.exec(gradeKey.trim());
  if (match) return `Lớp ${match[1]}`;
  if (/^\d{1,2}$/.test(gradeKey.trim())) return `Lớp ${gradeKey.trim()}`;
  return gradeKey;
}

export function formatEducationLevel(educationLevel?: string, gradeKey?: string): string {
  if (educationLevel && EDUCATION_LEVEL_LABELS[educationLevel]) {
    return EDUCATION_LEVEL_LABELS[educationLevel];
  }
  if (gradeKey) {
    const match = /^(?:GRADE_)?(\d{1,2})$/i.exec(gradeKey.trim());
    if (match) {
      const g = Number(match[1]);
      if (g >= 1 && g <= 5) return 'Tiểu học';
      if (g >= 6 && g <= 9) return 'THCS';
      if (g >= 10 && g <= 12) return 'THPT';
    }
  }
  return educationLevel || 'Chưa đối chiếu';
}

export function formatSubjectList(subjectKeys?: string[]): string {
  if (!subjectKeys || subjectKeys.length === 0) return 'Chưa khai báo';
  return subjectKeys.map((k) => SUBJECT_LABELS[k] || k).join(', ');
}

export function isStemVerifiedCard(card?: LearningCard | null): boolean {
  return Boolean(card?.snapshotId && card.verificationStatus !== 'LEGACY_UNMAPPED');
}

export function formatSourceLocator(locator?: LearningCardSourceLocator): string {
  if (!locator) return '';
  if (typeof locator === 'string') return locator.trim();
  if (typeof locator === 'object') {
    const parts: string[] = [];
    if (typeof locator.fileName === 'string' && locator.fileName.trim()) {
      parts.push(locator.fileName.trim());
    }
    if (typeof locator.section === 'string' && locator.section.trim()) {
      parts.push(locator.section.trim());
    }
    if (locator.page != null && String(locator.page).trim()) {
      parts.push(`trang ${String(locator.page).trim()}`);
    }
    if (parts.length === 0 && typeof locator.sourceLogicalKey === 'string' && locator.sourceLogicalKey.trim()) {
      parts.push(locator.sourceLogicalKey.trim());
    }
    return parts.join(' · ');
  }
  return '';
}

/**
 * Compact summary block rendered inside MediaLibraryView grid cards.
 * Keeps all cards uniform height and opens the full STEM modal on click.
 */
export function StemLearningSummaryBadge({
  item,
  onOpenDetail,
}: {
  item: LibraryItem;
  onOpenDetail: (item: LibraryItem) => void;
}) {
  const card = item.learningCard;
  const verified = isStemVerifiedCard(card);

  if (!verified || !card) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 flex items-center justify-between gap-2 min-h-[60px]">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-600 truncate">Chưa đối chiếu hồ sơ STEM</p>
          <p className="text-[10px] text-slate-400 truncate mt-0.5">Học liệu lịch sử · Vẫn xem, tải và nhúng bình thường</p>
        </div>
      </div>
    );
  }

  const gradeText = formatGradeLabel(card.gradeKey);
  const levelText = formatEducationLevel(card.educationLevel, card.gradeKey);
  const subjectsText = formatSubjectList(card.subjectKeys);

  return (
    <button
      type="button"
      onClick={() => onOpenDetail(item)}
      aria-label={`Xem hồ sơ kiểm định STEM của ${item.title}`}
      className="w-full text-left rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 hover:border-emerald-300 px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer group min-h-[60px]"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="text-[11px] font-bold text-emerald-800 truncate">Đã kiểm định hồ sơ STEM</span>
          {card.capturedMode === 'STRICT' && (
            <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-200/70 text-emerald-900 shrink-0">
              Strict
            </span>
          )}
        </div>
        <p className="text-[10px] text-slate-600 truncate">
          {gradeText} · {levelText} · {subjectsText}
        </p>
      </div>
      <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
        <span>Xem hồ sơ</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </span>
    </button>
  );
}

export function StemLearningCard({ item }: { item: LibraryItem }) {
  const card = item.learningCard;
  const [copied, setCopied] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const verified = isStemVerifiedCard(card);

  const handleCopyCard = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ learningCard: card, videoUrl: item.videoUrl }, null, 2));
      setCopied(true);
      setMessage('Đã sao chép thẻ và liên kết học liệu.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setMessage('Chưa sao chép được. Vui lòng thử lại.');
    }
  };

  return (
    <section aria-label="Thẻ học liệu STEM" className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 text-xs text-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          {verified ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <p className="font-bold text-sm text-emerald-800">Đã kiểm định hồ sơ STEM</p>
            </>
          ) : (
            <p className="font-bold text-sm text-slate-600">Chưa đối chiếu hồ sơ STEM</p>
          )}
        </div>
        {verified && card?.capturedMode && (
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            Chế độ {card.capturedMode}
          </span>
        )}
      </div>

      {verified && card ? (
        <>
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">Khối lớp & Cấp học</span>
              <span className="font-semibold text-slate-800">
                Lớp: {formatGradeLabel(card.gradeKey)} · Cấp: {formatEducationLevel(card.educationLevel, card.gradeKey)}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">Môn tích hợp</span>
              <span className="font-semibold text-slate-800">Môn chính/phối hợp: {formatSubjectList(card.subjectKeys)}</span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">Bối cảnh tổ chức</span>
              <span className="font-medium text-slate-700">Bối cảnh chính: {contextName(card.context?.primary?.key)}</span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">Kênh phân phối</span>
              <span className="font-medium text-slate-700">
                Kênh sử dụng: {card.distributionChannels?.includes('DEPARTMENT_LIBRARY') ? 'Kho học liệu tổ chuyên môn' : 'Chưa khai báo'}
              </span>
            </div>
            {card.context?.secondary?.map((c, i) => (
              <div key={i} className="sm:col-span-2 text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
                Bối cảnh phụ: {contextName(c.key)} — {c.condition || 'Chưa nêu điều kiện'}; {c.adaptations || 'Chưa nêu điều chỉnh'}
              </div>
            ))}
          </div>

          {/* Learning Objectives */}
          {card.objectives && card.objectives.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <strong>Mục tiêu học tập</strong>
              </div>
              <ul className="space-y-1.5 pl-1">
                {card.objectives.map((o) => (
                  <li key={o.key} className="rounded-lg bg-indigo-50/50 border border-indigo-100 px-3 py-2 leading-relaxed">
                    <span className="font-medium text-slate-800">{o.learnerAction || 'Chưa khai báo'}</span>
                    {o.observableEvidence && (
                      <span className="block text-[11px] text-slate-600 mt-0.5">Minh chứng: {o.observableEvidence}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Scope of Clip */}
          {card.scopeOfClip && (
            <p className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 leading-relaxed">
              Phạm vi clip / hoạt động ngoài MP4: {card.scopeOfClip}
            </p>
          )}

          {/* Student Tasks */}
          {card.studentTasks && card.studentTasks.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <strong>Học sinh làm gì sau khi xem</strong>
              </div>
              <ul className="space-y-2 pl-1">
                {card.studentTasks.map((t) => (
                  <li key={t.key} className="rounded-lg border border-slate-200 p-2.5 space-y-1 leading-relaxed">
                    <p className="font-semibold text-slate-800">{t.learnerAction || 'Chưa khai báo'}</p>
                    <div className="text-[11px] text-slate-600 space-y-0.5">
                      {t.materials && <p>• Vật liệu: {t.materials}</p>}
                      {t.safety && <p>• An toàn: {t.safety}</p>}
                      {t.teacherSupport && <p>• Hỗ trợ: {t.teacherSupport}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Safety Notes */}
          <div className="rounded-lg bg-amber-50/80 border border-amber-200 px-3 py-2 flex items-start gap-2 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-900">Lưu ý an toàn: </span>
              <span className="text-amber-900">{card.safetyNotes || 'Chưa khai báo; cần giáo viên xem xét'}</span>
            </div>
          </div>

          {/* Sources */}
          {card.sources && card.sources.length > 0 && (
            <details className="rounded-lg border border-slate-200 px-3 py-2 bg-slate-50/50">
              <summary className="cursor-pointer font-semibold text-slate-700 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>Nguồn và phiên bản của học liệu ({card.sources.length})</span>
              </summary>
              <ul className="mt-2 space-y-1 pl-4 list-disc text-[11px] text-slate-600">
                {card.sources.map((s, i) => {
                  const locatorText = formatSourceLocator(s.locator);
                  return (
                    <li key={i}>
                      {s.title || s.citation || s.kind || 'Nguồn tham chiếu'} · bản {s.version ?? '?'}
                      {locatorText ? ` · ${locatorText}` : ''}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCopyCard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>Sao chép thẻ và liên kết</span>
            </button>
            {message && <p role="status" className="text-[11px] text-emerald-700 font-medium">{message}</p>}
          </div>
        </>
      ) : (
        <div className="flex items-start gap-2 text-slate-500 leading-relaxed">
          <FileText className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
          <p>Vẫn có thể xem, tải và nhúng video. Chưa xác định lớp, yêu cầu cần đạt hay bối cảnh từ hồ sơ lịch sử.</p>
        </div>
      )}
    </section>
  );
}
