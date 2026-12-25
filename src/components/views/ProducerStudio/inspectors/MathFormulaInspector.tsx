import React from 'react';
import { Plus, Sparkles, X } from 'lucide-react';
import type { MathFormulaProps, SceneData } from '../../../../types/stem';

interface Props {
  scene: MathFormulaProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

export const MathFormulaInspector: React.FC<Props> = ({ scene, updateSceneProperty }) => {
  const steps = scene.steps || [];

  const updateMathStep = (index: number, patch: Partial<{ label: string; latexSnippet: string; explanation: string }>) =>
    updateSceneProperty((s) =>
      s.type === 'MATH_FORMULA'
        ? { ...s, steps: (s.steps || []).map((step, i) => (i === index ? { ...step, ...patch } : step)) }
        : s
    );

  return (
    <div className="panel !p-3 space-y-3">
      <span className="heading-group flex items-center gap-1.5">
        Công thức chính
      </span>
      <textarea
        rows={2}
        value={scene.latex || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, latex: e.target.value } as SceneData))}
        className="field font-mono"
      />
      <p className="text-[13px] text-brand-600">
        * Nhập mã LaTeX (ví dụ: <code>\sqrt&#123;...&#125;</code>, <code>x_1 + x_2 = -b/a</code>).
      </p>

      <div className="pt-2 border-t border-brand-200 space-y-2">
        <div className="flex items-center justify-between">
          <span className="heading-group flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Các bước diễn giải ({steps.length} bước)</span>
          </span>
          <button
            type="button"
            onClick={() => {
              updateSceneProperty((s) => {
                if (s.type !== 'MATH_FORMULA') return s;
                const curSteps = s.steps || [];
                const nextNum = curSteps.length + 1;
                return {
                  ...s,
                  steps: [
                    ...curSteps,
                    {
                      label: `Bước ${nextNum}`,
                      latexSnippet: `x_${nextNum} = ...`,
                      explanation: 'Mô tả diễn giải chi tiết cho bước này...',
                    },
                  ],
                };
              });
            }}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3 h-3" />
            <span>Thêm bước</span>
          </button>
        </div>

        {steps.map((st, idx) => (
          <div key={idx} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="field-label field-label-sm !mb-0">Bước {idx + 1}</span>
              {steps.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    updateSceneProperty((s) =>
                      s.type === 'MATH_FORMULA' && (s.steps?.length ?? 0) > 1
                        ? { ...s, steps: (s.steps || []).filter((_, i) => i !== idx) }
                        : s
                    );
                  }}
                  className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                  title="Xóa bước này"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="Nhãn bước (ví dụ: Chiều dài dây)"
                value={st.label || ''}
                onChange={(e) => updateMathStep(idx, { label: e.target.value })}
                className="field field-sm"
              />
              <input
                type="text"
                placeholder="LaTeX (ví dụ: l (m))"
                value={st.latexSnippet || ''}
                onChange={(e) => updateMathStep(idx, { latexSnippet: e.target.value })}
                className="field field-sm font-mono"
              />
            </div>
            <input
              type="text"
              placeholder="Lời giải thích ngắn gọn"
              value={st.explanation || ''}
              onChange={(e) => updateMathStep(idx, { explanation: e.target.value })}
              className="field field-sm"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
