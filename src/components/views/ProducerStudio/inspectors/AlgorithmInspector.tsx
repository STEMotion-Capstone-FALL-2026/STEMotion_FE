import React from 'react';
import { Code2, Plus, Trash2 } from 'lucide-react';
import type { AlgorithmWalkthroughProps, SceneData } from '../../../../types/stem';
import { Select } from '../../../ui/Select';

interface Props {
  scene: AlgorithmWalkthroughProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

const ALGORITHM_LANGUAGES: { value: string; label: string }[] = [
  { value: 'python', label: 'Python' },
  { value: 'cpp', label: 'C++' },
  { value: 'c', label: 'C' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'java', label: 'Java' },
];

export const AlgorithmInspector: React.FC<Props> = ({ scene, updateSceneProperty }) => {
  const steps = scene.steps || [];
  const maxCodeLines = Math.max(1, (scene.codeSnippet || '').split('\n').length);
  const currentLanguage = (scene.language || 'python').trim() || 'python';
  const languageOptions = ALGORITHM_LANGUAGES.some((l) => l.value === currentLanguage)
    ? ALGORITHM_LANGUAGES
    : [...ALGORITHM_LANGUAGES, { value: currentLanguage, label: currentLanguage.toUpperCase() }];

  const updateAlgorithmStep = (
    index: number,
    patch: Partial<{ lineHighlight: number; variableState: string; note: string }>
  ) =>
    updateSceneProperty((s) => {
      if (s.type !== 'ALGORITHM_WALKTHROUGH') return s;
      const curSteps = s.steps || [];
      return {
        ...s,
        steps: curSteps.map((st, i) => (i === index ? { ...st, ...patch } : st)),
      };
    });

  const handleAddStep = () =>
    updateSceneProperty((s) => {
      if (s.type !== 'ALGORITHM_WALKTHROUGH') return s;
      const curSteps = s.steps || [];
      const lineCount = Math.max(1, (s.codeSnippet || '').split('\n').length);
      const lastLine = curSteps[curSteps.length - 1]?.lineHighlight ?? 0;
      const nextLine = Math.min(lineCount, lastLine + 1);
      return {
        ...s,
        steps: [
          ...curSteps,
          {
            lineHighlight: nextLine,
            variableState: curSteps[curSteps.length - 1]?.variableState || '',
            note: `Mô tả thao tác ở bước ${curSteps.length + 1}...`,
          },
        ],
      };
    });

  const handleDeleteStep = (index: number) =>
    updateSceneProperty((s) => {
      if (s.type !== 'ALGORITHM_WALKTHROUGH' || (s.steps?.length ?? 0) <= 1) return s;
      return {
        ...s,
        steps: s.steps.filter((_, i) => i !== index),
      };
    });

  return (
    <div className="panel !p-3 space-y-3">
      <span className="heading-group flex items-center gap-1.5">
        <Code2 className="w-4 h-4 text-amber-600" />
        <span>Chỉnh từng khung</span>
      </span>

      <div>
        <span className="field-label field-label-sm">Tỷ lệ hai khung</span>
        <div className="grid grid-cols-3 gap-1 text-[13px]">
          {[
            { label: '50 - 50', split: 'equal' },
            { label: 'Code 60%', split: 'code-heavy' },
            { label: 'Bộ nhớ 60%', split: 'memory-heavy' },
          ].map((item) => (
            <button
              key={item.split}
              type="button"
              onClick={() =>
                updateSceneProperty((s) => ({
                  ...s,
                  layoutSplit: item.split as AlgorithmWalkthroughProps['layoutSplit'],
                } as SceneData))
              }
              aria-pressed={(scene.layoutSplit || 'equal') === item.split} className="choice"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="field-label field-label-sm !mb-0">Khung trái: mã nguồn</span>
          <Select size="sm"
            aria-label="Ngôn ngữ lập trình"
            value={currentLanguage}
            onChange={(e) =>
              updateSceneProperty((s) =>
                s.type === 'ALGORITHM_WALKTHROUGH' ? { ...s, language: e.target.value } : s
              )
            }
           
          >
            {languageOptions.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </Select>
        </div>
        <textarea
          rows={5}
          value={scene.codeSnippet || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, codeSnippet: e.target.value } as SceneData))}
          className="field font-mono"
          placeholder="Nhập code từng dòng"
        />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm !mb-0">
            Khung Phải: Các Bước Bộ Nhớ ({steps.length})
          </span>
          <button
            type="button"
            onClick={handleAddStep}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm bước</span>
          </button>
        </div>

        {steps.length === 0 ? (
          <p className="text-[13px] text-slate-600 italic">
            Chưa có bước thực thi nào. Bấm &ldquo;Thêm bước&rdquo; để tạo bước đầu tiên.
          </p>
        ) : (
          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div key={idx} className="panel !p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="field-label field-label-sm !mb-0">
                    Bước {idx + 1} / {steps.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="flex items-center gap-1 text-[13px] font-bold text-slate-600">
                      <span>Dòng</span>
                      <input
                        type="number"
                        min={1}
                        max={maxCodeLines}
                        value={step.lineHighlight || 1}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          if (!Number.isFinite(parsed)) return;
                          updateAlgorithmStep(idx, {
                            lineHighlight: Math.max(1, Math.min(maxCodeLines, parsed)),
                          });
                        }}
                        className="field field-sm w-12 text-center font-mono"
                        title={`Số dòng code được tô sáng (1 – ${maxCodeLines})`}
                      />
                    </label>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteStep(idx)}
                        className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                        title="Xóa bước này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <span className="field-label field-label-sm">
                    Biến Nhớ
                  </span>
                  <input
                    type="text"
                    value={step.variableState || ''}
                    onChange={(e) => updateAlgorithmStep(idx, { variableState: e.target.value })}
                    className="field field-sm"
                    placeholder="{ i: 0, arr: [2, 5, 8] }"
                  />
                </div>

                <div>
                  <span className="field-label field-label-sm">
                    Giải Thích Thao Tác Bước
                  </span>
                  <textarea
                    rows={2}
                    value={step.note || ''}
                    onChange={(e) => updateAlgorithmStep(idx, { note: e.target.value })}
                    className="field"
                    placeholder="Mô tả thuật toán đang thực thi"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
