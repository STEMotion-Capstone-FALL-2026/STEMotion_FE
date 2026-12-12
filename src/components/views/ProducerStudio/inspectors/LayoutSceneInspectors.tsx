import React from 'react';
import { Award, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { quizOptions } from '../../../../lib/quizOptions';
import { SUBJECT_OPTIONS } from '../../../../lib/stemCurriculum';
import type {
  ComparisonSplitProps,
  OutroProps,
  ProcessTimelineProps,
  STEMQuizProps,
  STEMSubject,
  SceneData,
  TitleHeroProps,
} from '../../../../types/stem';

export const TitleHeroInspector: React.FC<{
  scene: TitleHeroProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => (
  <div className="p-3 bg-brand-50/70 border border-brand-200 rounded-xl space-y-2">
    <span className="font-bold text-brand-950 block text-[13px] uppercase">
      Thông Số Tiêu Đề Hero & Huy Hiệu:
    </span>
    <div>
      <label className="text-xs text-slate-600 font-bold block mb-0.5">Môn học (Màu tiêu đề):</label>
      <select
        value={scene.subject || 'Physics'}
        onChange={(e) =>
          updateSceneProperty((s) =>
            s.type === 'TITLE_HERO' ? { ...s, subject: e.target.value as STEMSubject } : s
          )
        }
        className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium cursor-pointer"
      >
        {SUBJECT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label className="text-xs text-slate-600 font-bold block mb-0.5">Mô tả phụ (Subtitle):</label>
      <textarea
        rows={2}
        value={scene.subtitle || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, subtitle: e.target.value } as SceneData))}
        className="w-full p-2 border border-slate-200 rounded-lg text-[13px] bg-white"
        placeholder="Câu tóm lược chủ đề hoặc câu hỏi gợi mở..."
      />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className="text-xs text-slate-600 font-bold block mb-0.5">Chữ Huy Hiệu (Badge):</label>
        <input
          type="text"
          value={scene.badgeText || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, badgeText: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium"
          placeholder="STEMotion Studio"
        />
      </div>
      <div>
        <label className="text-xs text-slate-600 font-bold block mb-0.5">Cấp độ / Phân loại:</label>
        <input
          type="text"
          value={scene.gradeLevel || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, gradeLevel: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium"
          placeholder="Tiểu học / THCS / THPT"
        />
      </div>
    </div>
  </div>
);

export const ComparisonSplitInspector: React.FC<{
  scene: ComparisonSplitProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const legacy = scene as ComparisonSplitProps & {
    leftTitle?: string;
    rightTitle?: string;
    leftPoints?: string[];
    rightPoints?: string[];
  };
  const titleA = scene.topicA?.title ?? legacy.leftTitle ?? '';
  const badgeA = scene.topicA?.badge ?? '';
  const pointsA = scene.topicA?.points ?? legacy.leftPoints ?? [];
  const titleB = scene.topicB?.title ?? legacy.rightTitle ?? '';
  const badgeB = scene.topicB?.badge ?? '';
  const pointsB = scene.topicB?.points ?? legacy.rightPoints ?? [];

  const updateTopicA = (patch: Partial<ComparisonSplitProps['topicA']>) =>
    updateSceneProperty((s) => {
      if (s.type !== 'COMPARISON_SPLIT') return s;
      const { leftTitle: _lt, leftPoints: _lp, ...rest } = s as any;
      return {
        ...rest,
        topicA: {
          ...s.topicA,
          title: s.topicA?.title ?? _lt ?? '',
          badge: s.topicA?.badge ?? '',
          points: s.topicA?.points ?? _lp ?? [],
          ...patch,
        },
      };
    });

  const updateTopicB = (patch: Partial<ComparisonSplitProps['topicB']>) =>
    updateSceneProperty((s) => {
      if (s.type !== 'COMPARISON_SPLIT') return s;
      const { rightTitle: _rt, rightPoints: _rp, ...rest } = s as any;
      return {
        ...rest,
        topicB: {
          ...s.topicB,
          title: s.topicB?.title ?? _rt ?? '',
          badge: s.topicB?.badge ?? '',
          points: s.topicB?.points ?? _rp ?? [],
          ...patch,
        },
      };
    });

  return (
    <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-bold text-amber-950 block text-[13px]">
          Thông Số So Sánh Đối Chiếu:
        </span>
      </div>

      <div className="p-2 bg-brand-50/60 border border-brand-200 rounded-lg space-y-1.5">
        <span className="text-xs text-brand-800 font-bold block">Chủ Đề A (Cột Trái):</span>
        <div>
          <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Nhãn huy hiệu (Badge):</span>
          <input
            type="text"
            placeholder="VD: Mô Hình 1"
            value={badgeA}
            onChange={(e) => updateTopicA({ badge: e.target.value })}
            className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
          />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Tiêu đề Cột A:</span>
          <input
            type="text"
            placeholder="Tiêu đề Cột A"
            value={titleA}
            onChange={(e) => updateTopicA({ title: e.target.value })}
            className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium"
          />
        </div>
        <span className="text-[11px] text-slate-500 font-semibold block">Gạch đầu dòng (Mỗi dòng 1 ý):</span>
        <textarea
          rows={3}
          placeholder="Nhập các đặc trưng, mỗi dòng 1 ý..."
          value={pointsA.join('\n')}
          onChange={(e) => updateTopicA({ points: e.target.value.split('\n') })}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white leading-relaxed"
        />
      </div>

      <div className="p-2 bg-amber-50/60 border border-amber-200 rounded-lg space-y-1.5">
        <span className="text-xs text-amber-800 font-bold block">Chủ Đề B (Cột Phải):</span>
        <div>
          <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Nhãn huy hiệu (Badge):</span>
          <input
            type="text"
            placeholder="VD: Mô Hình 2"
            value={badgeB}
            onChange={(e) => updateTopicB({ badge: e.target.value })}
            className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
          />
        </div>
        <div>
          <span className="text-[11px] text-slate-500 font-semibold block mb-0.5">Tiêu đề Cột B:</span>
          <input
            type="text"
            placeholder="Tiêu đề Cột B"
            value={titleB}
            onChange={(e) => updateTopicB({ title: e.target.value })}
            className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium"
          />
        </div>
        <span className="text-[11px] text-slate-500 font-semibold block">Gạch đầu dòng (Mỗi dòng 1 ý):</span>
        <textarea
          rows={3}
          placeholder="Nhập các đặc trưng, mỗi dòng 1 ý..."
          value={pointsB.join('\n')}
          onChange={(e) => updateTopicB({ points: e.target.value.split('\n') })}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white leading-relaxed"
        />
      </div>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Kết Luận Sư Phạm:</span>
        <textarea
          rows={2}
          value={scene.conclusion || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, conclusion: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
        />
      </div>
    </div>
  );
};

export const ProcessTimelineInspector: React.FC<{
  scene: ProcessTimelineProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const stages = scene.stages || [];

  const updateStage = (
    index: number,
    patch: Partial<ProcessTimelineProps['stages'][number]>
  ) =>
    updateSceneProperty((s) =>
      s.type === 'PROCESS_TIMELINE'
        ? {
            ...s,
            stages: (s.stages || []).map((stage, i) =>
              i === index ? { ...stage, ...patch } : stage
            ),
          }
        : s
    );

  const handleAddStage = () =>
    updateSceneProperty((s) => {
      if (s.type !== 'PROCESS_TIMELINE') return s;
      const curStages = s.stages || [];
      const nextNum = curStages.length + 1;
      return {
        ...s,
        stages: [
          ...curStages,
          {
            stageNumber: nextNum,
            title: `Giai Đoạn ${nextNum}`,
            description: 'Mô tả nội dung của giai đoạn này...',
            badge: `Pha ${nextNum}`,
          },
        ],
      };
    });

  const handleDeleteStage = (index: number) =>
    updateSceneProperty((s) => {
      if (s.type !== 'PROCESS_TIMELINE' || (s.stages?.length ?? 0) <= 1) return s;
      return {
        ...s,
        stages: s.stages
          .filter((_, i) => i !== index)
          .map((stage, i) => ({ ...stage, stageNumber: i + 1 })),
      };
    });

  return (
    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
      <span className="font-bold text-emerald-950 block text-[13px]">
        Thông Số Chu Trình & Tiến Trình:
      </span>
      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Tên Chu Trình:</span>
        <input
          type="text"
          value={scene.processTitle || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, processTitle: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
        />
      </div>
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            Các Giai Đoạn / Pha ({stages.length}):
          </span>
          <button
            type="button"
            onClick={handleAddStage}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Pha</span>
          </button>
        </div>

        {stages.map((stg, sIdx) => (
          <div key={sIdx} className="p-2 border border-emerald-200 rounded-lg bg-white space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-mono font-bold text-emerald-700 shrink-0">
                {String(stg.stageNumber || sIdx + 1).padStart(2, '0')}
              </span>
              <input
                type="text"
                value={stg.badge || ''}
                placeholder={`Nhãn (VD: Pha ${sIdx + 1})`}
                onChange={(e) => updateStage(sIdx, { badge: e.target.value })}
                className="flex-1 px-1.5 py-0.5 border border-slate-200 rounded text-xs font-mono bg-slate-50 text-slate-700"
              />
              {stages.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteStage(sIdx)}
                  className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                  title="Xóa pha này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              value={stg.title}
              placeholder="Tiêu đề giai đoạn..."
              onChange={(e) => updateStage(sIdx, { title: e.target.value })}
              className="w-full p-1 border border-slate-100 rounded text-[13px] font-bold"
            />
            <input
              type="text"
              value={stg.description}
              placeholder="Mô tả chi tiết giai đoạn..."
              onChange={(e) => updateStage(sIdx, { description: e.target.value })}
              className="w-full p-1 border border-slate-100 rounded text-[13px]"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export const StemQuizInspector: React.FC<{
  scene: STEMQuizProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const options = quizOptions(scene.options);
  const canAddOption = options.length < 6;
  const canDeleteOption = options.length > 2;

  const handleAddOption = () =>
    updateSceneProperty((s) => {
      if (s.type !== 'STEM_QUIZ') return s;
      const cur = [...quizOptions(s.options)];
      if (cur.length >= 6) return s;
      const letter = String.fromCharCode(65 + cur.length);
      return { ...s, options: [...cur, `Phương án ${letter}`] };
    });

  const handleDeleteOption = (idx: number) =>
    updateSceneProperty((s) => {
      if (s.type !== 'STEM_QUIZ') return s;
      const cur = [...quizOptions(s.options)];
      if (cur.length <= 2) return s;
      const nextOptions = cur.filter((_, i) => i !== idx);
      const curCorrect = s.correctIndex ?? 0;
      const nextCorrect =
        idx < curCorrect
          ? Math.max(0, curCorrect - 1)
          : Math.min(curCorrect, nextOptions.length - 1);
      return { ...s, options: nextOptions, correctIndex: nextCorrect };
    });

  return (
    <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-3">
      <span className="font-bold text-rose-950 block text-[13px] flex items-center gap-1">
        <HelpCircle className="w-4 h-4 text-rose-600" />
        <span>Thông Số Câu Hỏi &amp; {options.length} Lựa Chọn (Quiz):</span>
      </span>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Câu Hỏi Nhận Thức:</span>
        <textarea
          rows={3}
          value={scene.question || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, question: e.target.value } as SceneData))}
          className="w-full p-2 border border-slate-200 rounded text-[13px] bg-white font-medium leading-relaxed"
          placeholder="Nhập nội dung câu hỏi kiểm tra..."
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-600 font-bold block">
            Các phương án (chọn đáp án đúng):
          </span>
          {canAddOption && (
            <button
              type="button"
              onClick={handleAddOption}
              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Đáp Án</span>
            </button>
          )}
        </div>
        {options.map((option, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const isCorrect = scene.correctIndex === idx;

          return (
            <div
              key={idx}
              className={`p-1.5 rounded-lg border flex items-center gap-1.5 bg-white transition-all ${
                isCorrect ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/40' : 'border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  updateSceneProperty((s) =>
                    s.type === 'STEM_QUIZ' && idx < quizOptions(s.options).length ? { ...s, correctIndex: idx } : s
                  )
                }
                className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-[13px] shrink-0 transition-colors cursor-pointer ${
                  isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title={isCorrect ? 'Đáp án chính xác' : 'Bấm để chọn làm đáp án đúng'}
              >
                {letter}
              </button>
              <input
                type="text"
                value={option}
                onChange={(e) => {
                  const value = e.target.value;
                  updateSceneProperty((s) =>
                    s.type === 'STEM_QUIZ'
                      ? { ...s, options: quizOptions(s.options).map((text, i) => (i === idx ? value : text)) }
                      : s
                  );
                }}
                className="flex-1 min-w-0 p-1 border border-slate-100 rounded text-[13px]"
                placeholder={`Nội dung phương án ${letter}...`}
              />
              {isCorrect && <span className="text-[11px] font-bold text-emerald-600 font-mono shrink-0">ĐÚNG ✓</span>}
              {canDeleteOption && (
                <button
                  type="button"
                  onClick={() => handleDeleteOption(idx)}
                  className="p-1 text-slate-400 hover:text-rose-600 rounded shrink-0 cursor-pointer"
                  title="Xóa phương án này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Lời Giải Thích Chi Tiết:</span>
        <textarea
          rows={2}
          value={scene.explanation || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white leading-relaxed"
          placeholder="Giải thích vì sao đáp án đó là đúng..."
        />
      </div>
    </div>
  );
};

export const OutroInspector: React.FC<{
  scene: OutroProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const summaryPoints = scene.summaryPoints || [];

  return (
    <div className="p-3 bg-brand-50/70 border border-brand-200 rounded-xl space-y-2.5">
      <span className="font-bold text-brand-950 block text-[13px] flex items-center gap-1">
        <Award className="w-4 h-4 text-brand-600" />
        <span>Thông Số Thẻ Tổng Kết & Bài Học Kế Tiếp (Outro):</span>
      </span>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Bài Học Tiếp Theo (Next Lesson):</span>
        <input
          type="text"
          value={scene.nextLessonSuggestion || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, nextLessonSuggestion: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white font-medium"
          placeholder="Tên bài học tiếp theo..."
        />
      </div>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-0.5">Tác Giả / Nhóm Sản Xuất:</span>
        <input
          type="text"
          value={scene.instructorName || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, instructorName: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-[13px] bg-white"
          placeholder="STEMotion Studio"
        />
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">Điểm Cốt Lõi Cần Nhớ:</span>
          <button
            type="button"
            onClick={() => {
              updateSceneProperty((s) => {
                if (s.type !== 'OUTRO') return s;
                return { ...s, summaryPoints: [...(s.summaryPoints || []), 'Điểm cốt lõi mới cần ghi nhớ'] };
              });
            }}
            className="px-2 py-0.5 rounded bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm Ý</span>
          </button>
        </div>

        {summaryPoints.map((pt, ptIdx) => (
          <div key={ptIdx} className="flex items-center gap-1.5 p-1 bg-white border border-brand-200 rounded-lg">
            <span className="text-brand-600 font-bold font-mono text-[13px] pl-1">✓</span>
            <input
              type="text"
              value={pt}
              onChange={(e) => {
                const value = e.target.value;
                updateSceneProperty((s) =>
                  s.type === 'OUTRO'
                    ? { ...s, summaryPoints: s.summaryPoints.map((point, i) => (i === ptIdx ? value : point)) }
                    : s
                );
              }}
              className="flex-1 p-1 border-0 text-[13px] font-medium text-slate-800 outline-hidden"
            />
            {summaryPoints.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  updateSceneProperty((s) =>
                    s.type === 'OUTRO' && (s.summaryPoints?.length ?? 0) > 1
                      ? { ...s, summaryPoints: s.summaryPoints.filter((_, index) => index !== ptIdx) }
                      : s
                  );
                }}
                className="p-1 text-slate-400 hover:text-rose-600 rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
