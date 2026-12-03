import React, { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { collabService, Proposal } from '../../services/collabService';
import {
  EDUCATION_LEVELS,
  getSubjectsForLevelAndGrade,
  inferEducationLevelFromGrade,
  type CurriculumSubjectOption,
} from '../../lib/stemCurriculum';

const UNSPECIFIED_GRADE_SUBJECTS: CurriculumSubjectOption[] = [
  { key: 'GENERAL_SCIENCE', value: 'Physics', label: 'Khoa học Tự nhiên / Khoa học / Vật lí' },
  { key: 'GENERAL_MATH', value: 'Math', label: 'Toán học' },
  { key: 'GENERAL_IT_TECH', value: 'ComputerScience', label: 'Tin học & Công nghệ' },
  { key: 'THPT_CHEM', value: 'Chemistry', label: 'Hóa học (cấp THPT)' },
  { key: 'THPT_BIO', value: 'Biology', label: 'Sinh học (cấp THPT)' },
];

const GRADE_GROUPS = EDUCATION_LEVELS.map((level) => ({
  label: `${level.label} — ${level.referenceNote.split('·')[1]?.trim() || level.referenceNote}`,
  options: level.grades.map((gradeLabel) => {
    const num = gradeLabel.replace(/\D+/g, '');
    return { value: `GRADE_${num}`, label: `${gradeLabel} (GRADE_${num})` };
  }),
}));

interface Props {
  isOpen: boolean;
  workspaceId: string;
  onClose: () => void;
  onProposed?: (proposal: Proposal) => void;
}

/** UC-29: a Writer proposes a project; a Leader of the workspace approves it in the dashboard. */
export const ProposeProjectModal: React.FC<Props> = ({ isOpen, workspaceId, onClose, onProposed }) => {
  const [title, setTitle] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [subjectKey, setSubjectKey] = useState('GENERAL_SCIENCE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const inferredLevel = inferEducationLevelFromGrade(gradeLevel);
  const subjectOptions = inferredLevel
    ? getSubjectsForLevelAndGrade(inferredLevel, gradeLevel)
    : UNSPECIFIED_GRADE_SUBJECTS;
  const activeSubject = subjectOptions.find((s) => s.key === subjectKey) ?? subjectOptions[0];

  const handleGradeChange = (nextGrade: string) => {
    const prevValue = activeSubject.value;
    setGradeLevel(nextGrade);
    const nextLevel = inferEducationLevelFromGrade(nextGrade);
    const nextOptions = nextLevel
      ? getSubjectsForLevelAndGrade(nextLevel, nextGrade)
      : UNSPECIFIED_GRADE_SUBJECTS;
    if (!nextOptions.some((o) => o.key === subjectKey)) {
      const sameBackend = nextOptions.find((o) => o.value === prevValue);
      setSubjectKey((sameBackend ?? nextOptions[0]).key);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const proposal = await collabService.propose(workspaceId, {
        title: title.trim(),
        subject: activeSubject.value,
        gradeLevel: gradeLevel.trim() || null,
      });
      onProposed?.(proposal);
      setTitle('');
      setGradeLevel('');
      setSubjectKey('GENERAL_SCIENCE');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được đề xuất');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form onSubmit={submit} role="dialog" aria-label="Đề xuất dự án"
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-500" />
            <h3 className="font-extrabold text-sm text-slate-900">Đề xuất dự án</h3>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng đề xuất dự án" className="p-1 rounded hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-slate-600">Leader của workspace sẽ duyệt đề xuất. Khi được duyệt, dự án được tạo ở trạng thái bản nháp và bạn là Biên kịch của dự án.</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Chủ đề bài học</span>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={255} required
              className="w-full border border-slate-300 rounded-lg px-3 py-2" placeholder="Ví dụ: Đòn bẩy trong đời sống" />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Khối lớp CT GDPT 2018 (không bắt buộc)</span>
            <select
              aria-label="Khối lớp"
              value={gradeLevel}
              onChange={(e) => handleGradeChange(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              <option value="">-- Chưa chọn khối lớp --</option>
              {GRADE_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Môn học</span>
            <select
              aria-label="Môn học"
              value={activeSubject.key}
              onChange={e => setSubjectKey(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {subjectOptions.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </fieldset>
        {error && <p role="alert" className="text-rose-700 bg-rose-50 p-2 rounded">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 rounded-lg border border-slate-300">Huỷ</button>
          <button type="submit" disabled={busy || !title.trim()} className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-50">
            {busy ? 'Đang gửi…' : 'Gửi đề xuất'}
          </button>
        </div>
      </form>
    </div>
  );
};
