import { useDialog } from '../../hooks/useDialog';
import React, { useEffect, useRef, useState } from 'react';
import { PlusCircle, X, Sparkles, Loader2, Route } from 'lucide-react';
import { STEMSubject } from '../../types/stem';
import { LessonApproach, describeApproach, scriptService } from '../../services/scriptService';
import { notifyError } from '../../lib/toast';
import {
  EDUCATION_LEVELS,
  EducationLevelCode,
  getEducationLevelConfig,
  getSubjectsForLevelAndGrade,
} from '../../lib/stemCurriculum';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    subject: STEMSubject,
    grade: string,
    useAi: boolean,
    targetDurationSec?: number,
    /** How the video should lead through the lesson; empty lets the AI choose. */
    approach?: string
  ) => Promise<void> | void;
  /** A topic typed on the dashboard; it fills the title field when the dialog opens. */
  initialTitle?: string;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  initialTitle,
}) => {
  const [newProjTitle, setNewProjTitle] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevelCode>('LOWER_SECONDARY');
  const [newProjGrade, setNewProjGrade] = useState('Lớp 8');
  const [subjectChoiceKey, setSubjectChoiceKey] = useState('THCS_KHTN');
  // Writers write the script; an AI draft is an optional suggestion they review first.
  const [useAi, setUseAi] = useState(false);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const submitting = useRef(false);
  // 'auto': the AI invents an approach; 'own': the writer's idea; a number: one of the suggestions.
  const [approachChoice, setApproachChoice] = useState<'auto' | 'own' | number>('auto');
  const [ownApproach, setOwnApproach] = useState('');
  const [suggestions, setSuggestions] = useState<LessonApproach[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);

  const dialog = useDialog(isOpen, 'Tạo dự án', onClose, isLoading);

  useEffect(() => {
    // Only a topic from the dashboard replaces the field; otherwise what the writer typed before stays.
    if (isOpen && initialTitle?.trim()) setNewProjTitle(initialTitle.trim());
  }, [isOpen, initialTitle]);

  if (!isOpen) return null;

  const levelConfig = getEducationLevelConfig(educationLevel);
  const subjectOptions = getSubjectsForLevelAndGrade(educationLevel, newProjGrade);
  const activeSubjectOption =
    subjectOptions.find((opt) => opt.key === subjectChoiceKey) ?? subjectOptions[0];
  const newProjSubject: STEMSubject = activeSubjectOption.value;

  const syncSubjectKeyForOptions = (nextLevel: EducationLevelCode, nextGrade: string) => {
    const nextOptions = getSubjectsForLevelAndGrade(nextLevel, nextGrade);
    if (nextOptions.some((o) => o.key === subjectChoiceKey)) return;
    const sameBackend = nextOptions.find((o) => o.value === newProjSubject);
    setSubjectChoiceKey((sameBackend ?? nextOptions[0]).key);
  };

  const handleLevelChange = (nextLevel: EducationLevelCode) => {
    setEducationLevel(nextLevel);
    const config = getEducationLevelConfig(nextLevel);
    setNewProjGrade(config.defaultGrade);
    syncSubjectKeyForOptions(nextLevel, config.defaultGrade);
  };

  const handleGradeChange = (nextGrade: string) => {
    setNewProjGrade(nextGrade);
    syncSubjectKeyForOptions(educationLevel, nextGrade);
  };

  const suggest = async () => {
    if (!newProjTitle.trim() || isSuggesting) return;
    setIsSuggesting(true);
    try {
      const options = await scriptService.suggestApproaches(newProjTitle.trim(), newProjSubject, newProjGrade);
      setSuggestions(options);
      if (options.length) setApproachChoice(0);
    } catch (err: any) {
      notifyError(err, 'Chưa gợi ý được, thử lại sau.');
    } finally {
      setIsSuggesting(false);
    }
  };

  const chosenApproach =
    approachChoice === 'own'
      ? ownApproach.trim()
      : typeof approachChoice === 'number' && suggestions[approachChoice]
        ? describeApproach(suggestions[approachChoice])
        : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim() || submitting.current || isSuggesting) return;
    submitting.current = true;
    setIsLoading(true);
    try {
      await onCreate(newProjTitle.trim(), newProjSubject, newProjGrade, useAi, targetDurationSec, useAi ? chosenApproach : undefined);
      setNewProjTitle('');
      setSuggestions([]);
      setApproachChoice('auto');
      setOwnApproach('');
      onClose();
    } catch (error: any) {
      notifyError(error, 'Chưa tạo được dự án. Nội dung vẫn được giữ để thử lại.');
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div role="dialog" aria-modal="true" aria-labelledby="create-project-heading" aria-busy={isLoading} ref={dialog} className="bg-white rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 space-y-4 text-[13px]">
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <h3 id="create-project-heading" className="text-[15px] font-bold text-slate-900 flex items-center space-x-1.5">
            <PlusCircle className="w-[18px] h-[18px] text-brand-600" />
            <span>Tạo Dự Án Kịch Bản Video Mới</span>
          </h3>
          <button onClick={onClose} disabled={isLoading} aria-label="Đóng tạo dự án" className="text-slate-400 hover:text-slate-600 disabled:opacity-50">
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <fieldset disabled={isLoading} className="space-y-3">
          <div>
            <label htmlFor="project-title" className="font-bold text-slate-700 block mb-1">Chủ đề bài học STEM:</label>
            <input
              id="project-title"
              type="text"
              required
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
              placeholder="VD: Điều gì xảy ra nếu bạn rơi vào Hố Đen?, Hệ miễn dịch..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="project-level" className="font-bold text-slate-700 block mb-1">Cấp học (GDPT 2018):</label>
              <select
                id="project-level"
                value={educationLevel}
                onChange={(e) => handleLevelChange(e.target.value as EducationLevelCode)}
                className="w-full p-2 border border-slate-200 rounded-lg bg-white"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl.code} value={lvl.code}>{lvl.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="project-grade" className="font-bold text-slate-700 block mb-1">Khối lớp:</label>
              <select
                id="project-grade"
                value={newProjGrade}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg bg-white"
              >
                {levelConfig.grades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="project-subject" className="font-bold text-slate-700 block mb-1">Môn Học:</label>
              <select
                id="project-subject"
                value={activeSubjectOption.key}
                onChange={(e) => setSubjectChoiceKey(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg bg-white"
              >
                {subjectOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
          <p className="text-[13px] text-slate-500 -mt-1">{levelConfig.referenceNote}</p>

          {useAi && (
            <div>
              <label className="font-bold text-slate-700 block mb-1">Độ sâu & Số lượng phân cảnh (AI Pacing):</label>
              <select
                value={targetDurationSec}
                onChange={(e) => setTargetDurationSec(Number(e.target.value))}
                className="w-full p-2 border border-brand-200 rounded-lg bg-brand-50/40 font-semibold text-brand-950"
              >
                <option value={0}>✨ Tự động co giãn theo độ sâu chủ đề (4 – 9 cảnh)</option>
                <option value={60}>⚡ Ngắn gọn / Cô đọng (4 – 5 cảnh | ~60s)</option>
                <option value={90}>📘 Tiêu chuẩn bài giảng (6 – 7 cảnh | ~90s)</option>
                <option value={135}>🚀 Chuyên sâu nhiều tầng kiến thức (8 – 10 cảnh | ~135s)</option>
              </select>
            </div>
          )}

          {useAi && (
            <div className="space-y-2 border border-amber-200 bg-amber-50/50 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-amber-950 flex items-center gap-1.5">
                  <Route className="w-4 h-4 text-amber-600" />
                  Cách dẫn dắt video
                </label>
                <button
                  type="button"
                  onClick={suggest}
                  disabled={!newProjTitle.trim() || isSuggesting}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-bold flex items-center gap-1"
                >
                  {isSuggesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {suggestions.length ? 'Gợi ý khác' : 'Gợi ý 3 cách'}
                </button>
              </div>
              <p className="text-xs text-amber-900/70">
                Cùng một bài có thể dạy theo nhiều cách. Chọn một gợi ý, tự viết ý tưởng, hoặc để AI tự nghĩ.
              </p>

              <label className="flex items-start gap-2 cursor-pointer">
                <input type="radio" className="mt-0.5" checked={approachChoice === 'auto'} onChange={() => setApproachChoice('auto')} />
                <span className="font-semibold text-slate-800">Để AI tự chọn cách hợp nhất</span>
              </label>

              {suggestions.map((s, i) => (
                <label
                  key={`${s.name}-${i}`}
                  className={`flex items-start gap-2 cursor-pointer p-2 rounded-lg border ${
                    approachChoice === i ? 'border-amber-400 bg-white' : 'border-transparent'
                  }`}
                >
                  <input type="radio" className="mt-0.5" checked={approachChoice === i} onChange={() => setApproachChoice(i)} />
                  <span className="space-y-0.5">
                    <span className="font-bold text-slate-900 block">{s.name}</span>
                    {s.hook && <span className="italic text-slate-600 block">“{s.hook}”</span>}
                    {s.flow.length > 0 && <span className="text-xs text-slate-500 block">{s.flow.join(' → ')}</span>}
                    {s.whyItFits && <span className="text-xs text-emerald-700 block">{s.whyItFits}</span>}
                  </span>
                </label>
              ))}

              <label className="flex items-start gap-2 cursor-pointer">
                <input type="radio" className="mt-0.5" checked={approachChoice === 'own'} onChange={() => setApproachChoice('own')} />
                <span className="font-semibold text-slate-800">Ý tưởng của tôi</span>
              </label>
              {approachChoice === 'own' && (
                <textarea
                  rows={2}
                  maxLength={800}
                  value={ownApproach}
                  onChange={(e) => setOwnApproach(e.target.value)}
                  placeholder="VD: Dạy như một gameshow; điều tra vì sao cầu chì bị cháy; phỏng vấn một hạt electron…"
                  className="w-full p-2 border border-amber-200 rounded-lg bg-white"
                />
              )}
            </div>
          )}

          <div className="flex items-center space-x-2 bg-brand-50/80 border border-brand-200 p-2.5 rounded-xl">
            <input
              type="checkbox"
              id="useAiGenerate"
              checked={useAi}
              onChange={(e) => setUseAi(e.target.checked)}
              className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4 cursor-pointer"
            />
            <label htmlFor="useAiGenerate" className="text-brand-950 font-medium cursor-pointer select-none">
              <span className="font-bold flex items-center gap-1.5 text-[13px] text-brand-950">
                <Sparkles className="w-4 h-4 text-brand-600" />
                Nhờ AI gợi ý bản nháp kịch bản
              </span>
              <span className="text-xs text-brand-600 block">Bạn xem từng cảnh rồi quyết định dùng hay tự viết; không bật thì mở dự án trống để tự viết.</span>
            </label>
          </div>

          <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="px-3.5 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 font-semibold disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isLoading || isSuggesting}
              className="px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-bold flex items-center space-x-1.5 disabled:opacity-75"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{useAi ? 'AI đang soạn bản nháp...' : 'Đang tạo dự án...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{useAi ? 'Xem bản nháp AI' : 'Tạo & mở Writer Studio'}</span>
                </>
              )}
            </button>
          </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
};
