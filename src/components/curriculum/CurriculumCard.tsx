import React from 'react';
import { BookOpenCheck } from 'lucide-react';
import { CurriculumOutcome, gradeLabel } from '../../services/curriculumService';

/**
 * The requirement a project teaches, word for word, with where it is printed. A project made before
 * requirements were asked for says so instead.
 */
export const CurriculumCard: React.FC<{
  outcome?: CurriculumOutcome | null;
  /** What the reader is expected to do with it, e.g. the reviewer's question. */
  hint?: string;
  action?: React.ReactNode;
}> = ({ outcome, hint, action }) => {
  if (!outcome) {
    return (
      <section aria-label="Yêu cầu cần đạt" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
        <p className="font-bold">Chưa đối chiếu chương trình</p>
        <p className="mt-0.5">Dự án này được tạo trước khi hệ thống yêu cầu chọn yêu cầu cần đạt. Lớp và môn do người tạo tự chọn.</p>
      </section>
    );
  }
  return (
    <section aria-label="Yêu cầu cần đạt" className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-[13px]">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 font-bold text-emerald-900">
          <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          Yêu cầu cần đạt · {outcome.programme} {gradeLabel(outcome).toLowerCase()}
        </p>
        {action}
      </div>
      <blockquote className="mt-1.5 whitespace-pre-line text-slate-900">“{outcome.text}”</blockquote>
      <p className="mt-1.5 text-[13px] text-slate-600">{outcome.citation}</p>
      {hint && <p className="mt-1.5 text-[13px] font-semibold text-emerald-900">{hint}</p>}
    </section>
  );
};
