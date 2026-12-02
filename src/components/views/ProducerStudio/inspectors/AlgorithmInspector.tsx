import React from 'react';
import { Code2, Plus, Trash2 } from 'lucide-react';
import type { AlgorithmWalkthroughProps, SceneData } from '../../../../types/stem';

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
    <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
      <span className="font-bold text-amber-950 block text-[11px] flex items-center gap-1">
        <Code2 className="w-3.5 h-3.5 text-amber-600" />
        <span>Tùy Chỉnh Từng Khung Con (Sub-Components):</span>
      </span>

      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-1">Tỷ Lệ Chia Khung (Code vs Bộ Nhớ):</span>
        <div className="grid grid-cols-3 gap-1 text-[10px]">
          {[
            { label: '50 - 50', split: 'equal' },
            { label: 'Code 60%', split: 'code-heavy' },
            { label: 'Bộ Nhớ 60%', split: 'memory-heavy' },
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
              className={`py-1 rounded font-bold transition-all text-center cursor-pointer ${
                (scene.layoutSplit || 'equal') === item.split
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-2.5 bg-white border border-amber-200 rounded-lg space-y-1.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-amber-800 uppercase">Khung Trái: Mã Nguồn (Code Box)</span>
          <select
            aria-label="Ngôn ngữ lập trình"
            value={currentLanguage}
            onChange={(e) =>
              updateSceneProperty((s) =>
                s.type === 'ALGORITHM_WALKTHROUGH' ? { ...s, language: e.target.value } : s
              )
            }
            className="px-1.5 py-0.5 border border-amber-200 rounded bg-amber-50 text-[10px] font-mono font-bold text-amber-900 cursor-pointer"
          >
            {languageOptions.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={5}
          value={scene.codeSnippet || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, codeSnippet: e.target.value } as SceneData))}
          className="w-full p-2 border border-slate-200 rounded text-[11px] font-mono bg-slate-950 text-emerald-300 leading-relaxed"
          placeholder="Nhập code từng dòng..."
        />
      </div>

      <div className="p-2.5 bg-white border border-amber-200 rounded-lg space-y-2 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-amber-800 uppercase">
            Khung Phải: Các Bước Bộ Nhớ ({steps.length})
          </span>
          <button
            type="button"
            onClick={handleAddStep}
            className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Thêm Bước</span>
          </button>
        </div>

        {steps.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic">
            Chưa có bước thực thi nào. Bấm &ldquo;Thêm Bước&rdquo; để tạo bước đầu tiên.
          </p>
        ) : (
          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div key={idx} className="p-2 rounded-lg border border-amber-200/80 bg-amber-50/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-amber-800">
                    BƯỚC {idx + 1} / {steps.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="flex items-center gap-1 text-[9px] font-bold text-slate-500">
                      <span>Dòng:</span>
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
                        className="w-12 px-1 py-0.5 border border-slate-200 rounded bg-white text-[10px] font-mono font-bold text-center text-amber-800"
                        title={`Số dòng code được tô sáng (1 – ${maxCodeLines})`}
                      />
                    </label>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteStep(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Xóa bước này"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[9px] text-slate-500 font-bold block mb-0.5">
                    Biến Nhớ (Variables Snapshot):
                  </span>
                  <input
                    type="text"
                    value={step.variableState || ''}
                    onChange={(e) => updateAlgorithmStep(idx, { variableState: e.target.value })}
                    className="w-full p-1.5 border border-slate-200 rounded text-xs font-mono bg-slate-900 text-emerald-400"
                    placeholder="{ i: 0, arr: [2, 5, 8] }"
                  />
                </div>

                <div>
                  <span className="text-[9px] text-slate-500 font-bold block mb-0.5">
                    Giải Thích Thao Tác Bước:
                  </span>
                  <textarea
                    rows={2}
                    value={step.note || ''}
                    onChange={(e) => updateAlgorithmStep(idx, { note: e.target.value })}
                    className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white leading-relaxed"
                    placeholder="Mô tả thuật toán đang thực thi..."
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
