import React, { useEffect, useRef, useState } from 'react';
import { PlusCircle, Sparkles } from 'lucide-react';
import { LessonApproach, describeApproach, scriptService } from '../../services/scriptService';
import { CurriculumOutcome, gradeLabel, lessonTopic } from '../../services/curriculumService';
import { CurriculumPicker } from '../curriculum/CurriculumPicker';
import { notifyError } from '../../lib/toast';
import { Dialog } from '../ui/Dialog';
import { Missing } from '../ui/Missing';
import { Select } from '../ui/Select';
import { Spinner } from '../ui/States';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    outcome: CurriculumOutcome,
    useAi: boolean,
    targetDurationSec?: number,
    /** How the video should lead through the lesson; empty lets the AI choose. */
    approach?: string
  ) => Promise<void> | void;
  /** What was typed on the dashboard; it starts the curriculum search and the title when the dialog opens. */
  initialTitle?: string;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  initialTitle,
}) => {
  const [newProjTitle, setNewProjTitle] = useState('');
  const [query, setQuery] = useState('');
  const [outcome, setOutcome] = useState<CurriculumOutcome | null>(null);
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

  useEffect(() => {
    // Only a topic from the dashboard replaces the fields; otherwise what the writer typed before stays.
    if (!isOpen || !initialTitle?.trim()) return;
    setNewProjTitle(initialTitle.trim());
    setQuery(initialTitle.trim());
    setOutcome(null);
  }, [isOpen, initialTitle]);

  if (!isOpen) return null;

  const suggest = async () => {
    if (!newProjTitle.trim() || !outcome || isSuggesting) return;
    setIsSuggesting(true);
    try {
      const options = await scriptService.suggestApproaches(lessonTopic(newProjTitle.trim(), outcome), outcome.subject, gradeLabel(outcome));
      setSuggestions(options);
      if (options.length) setApproachChoice(0);
    } catch (err: any) {
      notifyError(err, 'Không gợi ý được. Hãy thử lại sau.');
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
    if (!newProjTitle.trim() || !outcome || submitting.current || isSuggesting) return;
    submitting.current = true;
    setIsLoading(true);
    try {
      await onCreate(newProjTitle.trim(), outcome, useAi, targetDurationSec, useAi ? chosenApproach : undefined);
      setNewProjTitle('');
      setQuery('');
      setOutcome(null);
      setSuggestions([]);
      setApproachChoice('auto');
      setOwnApproach('');
      onClose();
    } catch (error: any) {
      notifyError(error, 'Không tạo được dự án. Nội dung vẫn còn, hãy thử lại.');
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  const choice = (checked: boolean, pick: () => void, body: React.ReactNode, key?: string) => (
    <label key={key} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 ${checked ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
      <input type="radio" name="approach" className="check mt-0.5" checked={checked} onChange={pick} />
      <span className="min-w-0 space-y-0.5">{body}</span>
    </label>
  );

  return (
    <Dialog title="Tạo kịch bản mới" label="Tạo dự án" icon={PlusCircle} onClose={onClose} closeLabel="Đóng tạo dự án" busy={isLoading} onSubmit={handleSubmit}
      footer={<>
        <Missing items={[!outcome && 'yêu cầu cần đạt', !newProjTitle.trim() && 'tên dự án']} />
        <button type="button" onClick={onClose} className="btn btn-secondary">Hủy</button>
        <button type="submit" disabled={isSuggesting || !outcome || !newProjTitle.trim()} className="btn btn-primary">
          {isLoading && <Spinner />}
          {isLoading ? (useAi ? 'AI đang soạn bản nháp…' : 'Đang tạo dự án…') : useAi ? 'Xem bản nháp AI' : 'Tạo và soạn kịch bản'}
        </button>
      </>}>
      <CurriculumPicker value={outcome} onChange={setOutcome} query={query} onQueryChange={setQuery} />

      <div>
        <label htmlFor="project-title" className="field-label field-required">Tên dự án</label>
        <input id="project-title" type="text" required value={newProjTitle} onChange={(e) => setNewProjTitle(e.target.value)} maxLength={255}
          placeholder="Ví dụ: Bình giữ nhiệt mini" className="field" />
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <label className="flex cursor-pointer items-start gap-2">
          <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} className="check mt-0.5" />
          <span>
            <span className="block font-semibold text-slate-900">Nhờ AI gợi ý bản nháp kịch bản</span>
            <span className="block text-[13px] text-slate-600">Bạn xem từng cảnh rồi quyết định dùng hay tự viết. Không bật thì mở dự án trống để tự viết.</span>
          </span>
        </label>

        {useAi && (
          <>
            <div>
              <span className="field-label">Độ dài video</span>
              <Select aria-label="Độ dài video" value={targetDurationSec} onChange={(e) => setTargetDurationSec(Number(e.target.value))}>
                <option value={0} data-hint="4 – 9 cảnh">Để AI chọn theo chủ đề</option>
                <option value={60} data-hint="4 – 5 cảnh">Ngắn, khoảng 1 phút</option>
                <option value={90} data-hint="6 – 7 cảnh">Vừa, khoảng 1 phút 30 giây</option>
                <option value={135} data-hint="8 – 10 cảnh">Dài, khoảng 2 phút 15 giây</option>
              </Select>
            </div>

            <div role="radiogroup" aria-label="Cách dẫn dắt video" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Cách dẫn dắt video</span>
                <button type="button" onClick={suggest} disabled={!newProjTitle.trim() || !outcome || isSuggesting} className="btn btn-secondary btn-sm">
                  {isSuggesting ? <Spinner /> : <Sparkles aria-hidden="true" className="h-4 w-4" />}
                  {suggestions.length ? 'Gợi ý khác' : 'Gợi ý 3 cách'}
                </button>
              </div>
              {choice(approachChoice === 'auto', () => setApproachChoice('auto'), <span className="font-medium">Để AI tự chọn cách hợp nhất</span>)}
              {suggestions.map((s, i) => choice(approachChoice === i, () => setApproachChoice(i), <>
                <span className="block font-semibold text-slate-900">{s.name}</span>
                {s.hook && <span className="block text-slate-700">“{s.hook}”</span>}
                {s.flow.length > 0 && <span className="block text-[13px] text-slate-600">{s.flow.join(' → ')}</span>}
                {s.whyItFits && <span className="block text-[13px] text-slate-600">{s.whyItFits}</span>}
              </>, `${s.name}-${i}`))}
              {choice(approachChoice === 'own', () => setApproachChoice('own'), <span className="font-medium">Ý tưởng của tôi</span>)}
              {approachChoice === 'own' && (
                <textarea rows={2} maxLength={800} aria-label="Ý tưởng của tôi" value={ownApproach} onChange={(e) => setOwnApproach(e.target.value)}
                  placeholder="Ví dụ: dạy như một gameshow, điều tra vì sao cầu chì bị cháy…" className="field" />
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
