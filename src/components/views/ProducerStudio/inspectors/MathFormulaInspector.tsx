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
    <div className="p-3 bg-brand-50/60 border border-brand-200 rounded-xl space-y-3">
      <span className="font-bold text-brand-900 block text-[11px]">
        Công Thức Cốt Lõi (Main Equation):
      </span>
      <textarea
        rows={2}
        value={scene.latex || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, latex: e.target.value } as SceneData))}
        className="w-full p-2 border border-brand-300 rounded-lg font-mono text-xs text-brand-800 bg-white"
      />
      <p className="text-[10px] text-brand-600">
        * Nhập mã LaTeX (VD: <code>\sqrt&#123;...&#125;</code>, <code>x_1 + x_2 = -b/a</code>).
      </p>

      <div className="pt-2 border-t border-brand-200 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-brand-950 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-brand-600" />
            <span>Các Bước Diễn Giải ({steps.length} bước):</span>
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
            className="px-2 py-0.5 rounded bg-brand-600 text-white text-[10px] font-bold hover:bg-brand-700 flex items-center gap-1"
          >
            <Plus className="w-2.5 h-2.5" />
            <span>Thêm Bước</span>
          </button>
        </div>

        {steps.map((st, idx) => (
          <div key={idx} className="p-2 bg-white border border-brand-200 rounded-lg space-y-1.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-brand-700 font-mono">BƯỚC {idx + 1}</span>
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
                  className="text-slate-400 hover:text-rose-600 text-[10px] cursor-pointer"
                  title="Xóa bước này"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="Nhãn bước (VD: Chiều dài dây)"
                value={st.label || ''}
                onChange={(e) => updateMathStep(idx, { label: e.target.value })}
                className="p-1 border border-slate-200 rounded text-[11px] bg-slate-50"
              />
              <input
                type="text"
                placeholder="LaTeX (VD: l (m))"
                value={st.latexSnippet || ''}
                onChange={(e) => updateMathStep(idx, { latexSnippet: e.target.value })}
                className="p-1 border border-slate-200 rounded text-[11px] font-mono bg-slate-50 text-brand-900"
              />
            </div>
            <input
              type="text"
              placeholder="Lời giải thích ngắn gọn..."
              value={st.explanation || ''}
              onChange={(e) => updateMathStep(idx, { explanation: e.target.value })}
              className="w-full p-1 border border-slate-200 rounded text-[11px] bg-slate-50 text-slate-700"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
