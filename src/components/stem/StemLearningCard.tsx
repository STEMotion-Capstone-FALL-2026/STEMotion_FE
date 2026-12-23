import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { LearningCard, LibraryItem } from '../../services/libraryService';
import { formatSubjectByGrade } from '../../lib/stemCurriculum';
import { CurriculumCard } from '../curriculum/CurriculumCard';
import { contextLabel } from './stemLabels';
import { DEFAULT_CRITERIA_KEYS } from './StemRubricPanel';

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

export function formatSubjectList(subjectKeys?: string[], gradeKey?: string): string {
  if (!subjectKeys || subjectKeys.length === 0) return 'Chưa khai báo';
  return Array.from(new Set(subjectKeys.map((k) => formatSubjectByGrade(k, gradeKey)))).join(', ');
}

export function isStemVerifiedCard(card?: LearningCard | null): boolean {
  return Boolean(card?.snapshotId && card.verificationStatus !== 'LEGACY_UNMAPPED');
}

/** Rubrics without their own wording use the six built-in criteria, stored by key. */
const criterionName = (nameOrKey: string) => DEFAULT_CRITERIA_KEYS.find((c) => c.key === nameOrKey)?.label ?? nameOrKey;

/** One line under each clip: what it teaches, and the way into its detail. */
export function StemLearningSummaryBadge({ item, onOpenDetail }: { item: LibraryItem; onOpenDetail: (item: LibraryItem) => void }) {
  const card = item.learningCard;
  const teaches = item.curriculum
    ? item.curriculum.text
    : isStemVerifiedCard(card)
      ? card?.objectives?.find((o) => o.learnerAction)?.learnerAction
      : undefined;
  return (
    <button
      type="button"
      onClick={() => onOpenDetail(item)}
      aria-label={`Xem video ${item.title}`}
      className="w-full text-left rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 hover:border-emerald-300 px-3 py-2.5 transition-colors cursor-pointer min-h-[60px]"
    >
      <span className="block text-[13px] text-slate-800 line-clamp-2">
        {teaches ? <><b>Học sinh sẽ:</b> {teaches}</> : 'Chưa có hồ sơ STEM, chỉ xem và tải video.'}
      </span>
      <span className="mt-1 inline-flex items-center gap-0.5 text-[13px] font-semibold text-emerald-700">
        Xem video và hồ sơ <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </span>
    </button>
  );
}

const Row = ({ label, children }: { label: string; children?: React.ReactNode }) =>
  children ? (
    <p>
      <span className="font-semibold text-slate-900">{label}: </span>
      {children}
    </p>
  ) : null;

const Part = ({ number, title, children }: { number: number; title: string; children: React.ReactNode }) => (
  <section aria-label={title} className="space-y-2">
    <h3 className="flex items-center gap-2 font-bold text-[15px] text-slate-900">
      <span aria-hidden="true" className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs flex items-center justify-center">{number}</span>
      {title}
    </h3>
    {children}
  </section>
);

/**
 * What makes the clip a STEM lesson and not just a video: the requirement it teaches with its source, what students
 * have to do, and who approved it. Everything here comes from the edition that was approved and published.
 */
export function StemLearningCard({ item }: { item: LibraryItem }) {
  const card = isStemVerifiedCard(item.learningCard) ? item.learningCard! : null;
  const contexts = [card?.context?.primary, ...(card?.context?.secondary ?? [])].filter((c): c is NonNullable<typeof c> => Boolean(c));
  const documents = Array.from(new Set((card?.sources ?? []).filter((s) => s.kind === 'SOURCE').map((s) => s.title || s.citation).filter(Boolean)));
  const approval = item.approval;

  return (
    <div className="space-y-5 text-[13px] text-slate-700 leading-relaxed">
      <Part number={1} title="Dạy đúng yêu cầu của chương trình">
        {item.curriculum ? (
          <CurriculumCard outcome={item.curriculum} />
        ) : (
          <p>Video này được làm trước khi hệ thống yêu cầu chọn yêu cầu cần đạt, nên chưa đối chiếu với Chương trình 2018.</p>
        )}
        {card && (
          <p>
            {formatGradeLabel(card.gradeKey)} · {formatEducationLevel(card.educationLevel, card.gradeKey)} · {formatSubjectList(card.subjectKeys, card.gradeKey)}
          </p>
        )}
        {card?.objectives?.map((o) => (
          <p key={o.key}>
            <span className="font-semibold text-slate-900">Học sinh sẽ: </span>
            {o.learnerAction || 'chưa ghi'}
            {o.observableEvidence && `. Biết qua: ${o.observableEvidence}`}
          </p>
        ))}
        {documents.length > 0 && <Row label="Văn bản áp dụng">{documents.join('; ')}</Row>}
      </Part>

      <Part number={2} title="Học sinh phải làm, không chỉ xem">
        {card?.studentTasks?.length ? (
          <>
            <Row label="Vấn đề thực tế">{card.openingProblem}</Row>
            {card.studentTasks.map((t, i) => (
              <div key={t.key} className="rounded-lg border border-slate-200 p-3 space-y-1">
                <p className="font-semibold text-slate-900">Nhiệm vụ {i + 1}: {t.learnerAction || 'chưa ghi'}</p>
                <Row label="Vật liệu">{t.materials}</Row>
                <Row label="An toàn">{t.safety}</Row>
                <Row label="Giáo viên">{t.teacherSupport}</Row>
                <Row label="Sản phẩm để đánh giá">{t.assessmentEvidence}</Row>
              </div>
            ))}
            {card.safetyNotes && (
              <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
                <b>Lưu ý an toàn: </b>{card.safetyNotes}
              </p>
            )}
            <Row label="Clip dạy phần">{card.scopeOfClip}</Row>
            {contexts.map((c, i) => (
              <Row key={i} label={i === 0 ? 'Dùng khi' : 'Cũng dùng được khi'}>
                {[contextLabel(c.key).toLowerCase(), c.condition, c.adaptations].filter(Boolean).join('; ')}
              </Row>
            ))}
          </>
        ) : (
          <p>Video này chưa ghi nhiệm vụ cho học sinh.</p>
        )}
      </Part>

      <Part number={3} title="Có người chịu trách nhiệm">
        {approval ? (
          <>
            <p>
              Reviewer <b>{approval.reviewerName}</b> đã duyệt video ngày {new Date(approval.approvedAt).toLocaleDateString('vi-VN')}.
              {' '}Hệ thống không cho người dựng video tự duyệt video của mình.
            </p>
            {approval.criteria.length > 0 && (
              <>
                <p>Đã chấm theo {approval.criteria.length} tiêu chí:</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {approval.criteria.map((c) => <li key={c}>{criterionName(c)}</li>)}
                </ul>
              </>
            )}
          </>
        ) : (
          <p>Không tìm thấy lượt duyệt video trong lịch sử.</p>
        )}
        <p>Kịch bản do {item.ownerName} viết{item.workspaceName ? `, ${item.workspaceName}` : ''}.</p>
      </Part>
    </div>
  );
}
