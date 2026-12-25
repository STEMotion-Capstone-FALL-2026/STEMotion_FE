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
import { Select } from '../../../ui/Select';

export const TitleHeroInspector: React.FC<{
  scene: TitleHeroProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => (
  <div className="panel !p-3 space-y-2">
    <span className="heading-group flex items-center gap-1.5">
      Tiêu đề mở đầu
    </span>
    <div>
      <label className="field-label field-label-sm">Môn học (đổi màu tiêu đề)</label>
      <Select size="sm"
        value={scene.subject || 'Physics'}
        onChange={(e) =>
          updateSceneProperty((s) =>
            s.type === 'TITLE_HERO' ? { ...s, subject: e.target.value as STEMSubject } : s
          )
        }
       
      >
        {SUBJECT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </div>
    <div>
      <label className="field-label field-label-sm">Mô tả phụ</label>
      <textarea
        rows={2}
        value={scene.subtitle || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, subtitle: e.target.value } as SceneData))}
        className="field"
        placeholder="Câu tóm lược chủ đề hoặc câu hỏi gợi mở"
      />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className="field-label field-label-sm">Chữ trên huy hiệu</label>
        <input
          type="text"
          value={scene.badgeText || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, badgeText: e.target.value } as SceneData))}
          className="field field-sm"
          placeholder="STEMotion"
        />
      </div>
      <div>
        <label className="field-label field-label-sm">Cấp học</label>
        <input
          type="text"
          value={scene.gradeLevel || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, gradeLevel: e.target.value } as SceneData))}
          className="field field-sm"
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
    <div className="panel !p-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="heading-group flex items-center gap-1.5">
          Hai cột so sánh
        </span>
      </div>

      <div className="panel !p-3 space-y-1.5">
        <span className="heading-group">Cột trái</span>
        <div>
          <span className="field-label field-label-sm">Nhãn huy hiệu</span>
          <input
            type="text"
            placeholder="Ví dụ: mô hình 1"
            value={badgeA}
            onChange={(e) => updateTopicA({ badge: e.target.value })}
            className="field field-sm"
          />
        </div>
        <div>
          <span className="field-label field-label-sm">Tiêu đề cột trái</span>
          <input
            type="text"
            placeholder="Tiêu đề cột trái"
            value={titleA}
            onChange={(e) => updateTopicA({ title: e.target.value })}
            className="field field-sm"
          />
        </div>
        <span className="field-label field-label-sm">Các ý, mỗi dòng một ý</span>
        <textarea
          rows={3}
          placeholder="Mỗi dòng một ý"
          value={pointsA.join('\n')}
          onChange={(e) => updateTopicA({ points: e.target.value.split('\n') })}
          className="field"
        />
      </div>

      <div className="panel !p-3 space-y-1.5">
        <span className="heading-group">Cột phải</span>
        <div>
          <span className="field-label field-label-sm">Nhãn huy hiệu</span>
          <input
            type="text"
            placeholder="Ví dụ: mô hình 2"
            value={badgeB}
            onChange={(e) => updateTopicB({ badge: e.target.value })}
            className="field field-sm"
          />
        </div>
        <div>
          <span className="field-label field-label-sm">Tiêu đề cột phải</span>
          <input
            type="text"
            placeholder="Tiêu đề cột phải"
            value={titleB}
            onChange={(e) => updateTopicB({ title: e.target.value })}
            className="field field-sm"
          />
        </div>
        <span className="field-label field-label-sm">Các ý, mỗi dòng một ý</span>
        <textarea
          rows={3}
          placeholder="Mỗi dòng một ý"
          value={pointsB.join('\n')}
          onChange={(e) => updateTopicB({ points: e.target.value.split('\n') })}
          className="field"
        />
      </div>

      <div>
        <span className="field-label field-label-sm">Kết luận</span>
        <textarea
          rows={2}
          value={scene.conclusion || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, conclusion: e.target.value } as SceneData))}
          className="field"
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
    <div className="panel !p-3 space-y-2.5">
      <span className="heading-group flex items-center gap-1.5">
        Quy trình
      </span>
      <div>
        <span className="field-label field-label-sm">Tên quy trình</span>
        <input
          type="text"
          value={scene.processTitle || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, processTitle: e.target.value } as SceneData))}
          className="field field-sm"
        />
      </div>
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm !mb-0">
            Các Giai Đoạn / Pha ({stages.length})
          </span>
          <button
            type="button"
            onClick={handleAddStage}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm giai đoạn</span>
          </button>
        </div>

        {stages.map((stg, sIdx) => (
          <div key={sIdx} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-600">
                {String(stg.stageNumber || sIdx + 1).padStart(2, '0')}
              </span>
              <input
                type="text"
                value={stg.badge || ''}
                placeholder={`Nhãn (ví dụ: Pha ${sIdx + 1})`}
                onChange={(e) => updateStage(sIdx, { badge: e.target.value })}
                className="field field-sm flex-1"
              />
              {stages.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteStage(sIdx)}
                  className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                  title="Xóa giai đoạn này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              value={stg.title}
              placeholder="Tiêu đề giai đoạn"
              onChange={(e) => updateStage(sIdx, { title: e.target.value })}
              className="field field-sm"
            />
            <input
              type="text"
              value={stg.description}
              placeholder="Mô tả chi tiết giai đoạn"
              onChange={(e) => updateStage(sIdx, { description: e.target.value })}
              className="field field-sm"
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
    <div className="panel !p-3 space-y-3">
      <span className="heading-group flex items-center gap-1.5">
        <HelpCircle className="w-4 h-4 text-rose-600" />
        <span>Câu hỏi trắc nghiệm</span>
      </span>

      <div>
        <span className="field-label field-label-sm">Câu hỏi</span>
        <textarea
          rows={3}
          value={scene.question || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, question: e.target.value } as SceneData))}
          className="field"
          placeholder="Nhập nội dung câu hỏi kiểm tra"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm">
            Các phương án (chọn đáp án đúng)
          </span>
          {canAddOption && (
            <button
              type="button"
              onClick={handleAddOption}
              className="btn btn-secondary btn-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm phương án</span>
            </button>
          )}
        </div>
        {options.map((option, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const isCorrect = scene.correctIndex === idx;

          return (
            <div
              key={idx}
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() =>
                  updateSceneProperty((s) =>
                    s.type === 'STEM_QUIZ' && idx < quizOptions(s.options).length ? { ...s, correctIndex: idx } : s
                  )
                }
                aria-pressed={isCorrect} className="choice"
                title={isCorrect ? 'Đáp án đúng' : 'Chọn làm đáp án đúng'}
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
                className="field field-sm flex-1 min-w-0"
                placeholder={`Nội dung phương án ${letter}`}
              />
              {isCorrect && <span className="badge badge-success">Đúng</span>}
              {canDeleteOption && (
                <button
                  type="button"
                  onClick={() => handleDeleteOption(idx)}
                  className="btn btn-ghost !text-rose-700 btn-sm btn-icon shrink-0"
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
        <span className="field-label field-label-sm">Lời giải thích</span>
        <textarea
          rows={2}
          value={scene.explanation || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value } as SceneData))}
          className="field"
          placeholder="Giải thích vì sao đáp án đó là đúng"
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
    <div className="panel !p-3 space-y-2.5">
      <span className="heading-group flex items-center gap-1.5">
        <Award className="w-4 h-4 text-brand-600" />
        <span>Tổng kết và bài tiếp theo</span>
      </span>

      <div>
        <span className="field-label field-label-sm">Bài học tiếp theo</span>
        <input
          type="text"
          value={scene.nextLessonSuggestion || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, nextLessonSuggestion: e.target.value } as SceneData))}
          className="field field-sm"
          placeholder="Tên bài học tiếp theo"
        />
      </div>

      <div>
        <span className="field-label field-label-sm">Người thực hiện</span>
        <input
          type="text"
          value={scene.instructorName || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, instructorName: e.target.value } as SceneData))}
          className="field field-sm"
          placeholder="STEMotion"
        />
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm !mb-0">Điểm cần nhớ</span>
          <button
            type="button"
            onClick={() => {
              updateSceneProperty((s) => {
                if (s.type !== 'OUTRO') return s;
                return { ...s, summaryPoints: [...(s.summaryPoints || []), 'Điểm cốt lõi mới cần ghi nhớ'] };
              });
            }}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm ý</span>
          </button>
        </div>

        {summaryPoints.map((pt, ptIdx) => (
          <div key={ptIdx} className="flex items-center gap-1.5">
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
              className="field field-sm flex-1"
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
                className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                title="Xóa ý này"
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
