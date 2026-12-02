import React from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import type {
  ChemicalReactionProps,
  DiagramExplainerProps,
  GeometrySpaceProps,
  SceneData,
} from '../../../../types/stem';

export const ChemicalReactionInspector: React.FC<{
  scene: ChemicalReactionProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => (
  <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-2">
    <span className="font-bold text-rose-950 block text-[11px]">
      Phương Trình Hóa Học & Phản Ứng:
    </span>
    <div>
      <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Mã LaTeX Phương Trình:</span>
      <input
        type="text"
        value={scene.equation || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, equation: e.target.value } as SceneData))}
        className="w-full p-1.5 border border-rose-300 rounded text-xs font-mono bg-white text-rose-900"
      />
    </div>
    <div>
      <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Chất tham gia:</span>
      <input
        type="text"
        value={scene.reactants || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, reactants: e.target.value } as SceneData))}
        className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
      />
    </div>
    <div>
      <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Sản phẩm thu được:</span>
      <input
        type="text"
        value={scene.products || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, products: e.target.value } as SceneData))}
        className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
      />
    </div>
    <div>
      <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Hiện tượng quan sát:</span>
      <textarea
        rows={2}
        value={scene.observation || ''}
        onChange={(e) => updateSceneProperty((s) => ({ ...s, observation: e.target.value } as SceneData))}
        className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
      />
    </div>
  </div>
);

export const GeometrySpaceInspector: React.FC<{
  scene: GeometrySpaceProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const dims = scene.dimensions || { a: 3, b: 4, c: 5 };
  const updateDimension = (key: 'a' | 'b' | 'c', value: number) =>
    updateSceneProperty((s) =>
      s.type === 'GEOMETRY_SPACE' ? { ...s, dimensions: { ...s.dimensions, [key]: value } } : s
    );

  return (
    <div className="p-3 bg-cyan-50/70 border border-cyan-200 rounded-xl space-y-2">
      <span className="font-bold text-cyan-950 block text-[11px]">
        Thông Số Hình Học & Định Lý:
      </span>
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tên Định Lý:</span>
        <input
          type="text"
          value={scene.theoremName || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, theoremName: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
        />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <div>
          <span className="text-[10px] text-slate-600 block">Cạnh a:</span>
          <input
            type="number"
            value={dims.a ?? 3}
            onChange={(e) => updateDimension('a', Number(e.target.value))}
            className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
          />
        </div>
        <div>
          <span className="text-[10px] text-slate-600 block">Cạnh b:</span>
          <input
            type="number"
            value={dims.b ?? 4}
            onChange={(e) => updateDimension('b', Number(e.target.value))}
            className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
          />
        </div>
        <div>
          <span className="text-[10px] text-slate-600 block">Cạnh huyền c:</span>
          <input
            type="number"
            value={dims.c ?? 5}
            onChange={(e) => updateDimension('c', Number(e.target.value))}
            className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
          />
        </div>
      </div>
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Ý Nghĩa Định Lý:</span>
        <textarea
          rows={2}
          value={scene.explanation || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
        />
      </div>
    </div>
  );
};

const DIAGRAM_SVG_OPTIONS: { value: NonNullable<DiagramExplainerProps['svgType']>; label: string }[] = [
  { value: 'pendulum', label: 'Con lắc đơn (Pendulum)' },
  { value: 'circuit', label: 'Mạch điện kín (Circuit)' },
  { value: 'atom', label: 'Mô hình nguyên tử (Atom)' },
  { value: 'cell', label: 'Mô hình tế bào (Cell)' },
];

export const DiagramExplainerInspector: React.FC<{
  scene: DiagramExplainerProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const labels = scene.labels || [];
  const activeSvgType: NonNullable<DiagramExplainerProps['svgType']> =
    scene.motionVersion === 1 ? (scene.svgType || 'pendulum') : 'pendulum';
  const updateDiagramLabel = (index: number, patch: Partial<DiagramExplainerProps['labels'][number]>) =>
    updateSceneProperty((s) =>
      s.type === 'DIAGRAM_EXPLAINER'
        ? { ...s, labels: (s.labels || []).map((label, i) => (i === index ? { ...label, ...patch } : label)) }
        : s
    );

  return (
    <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl space-y-2.5">
      <span className="font-bold text-purple-950 block text-[11px] flex items-center gap-1">
        <Layers className="w-3.5 h-3.5 text-purple-600" />
        <span>Thông Số Sơ Đồ & Các Nhãn Chú Thích:</span>
      </span>

      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Loại Mô Hình Sơ Đồ (SVG):</span>
        <select
          value={activeSvgType}
          onChange={(e) => {
            const svgType = e.target.value as NonNullable<DiagramExplainerProps['svgType']>;
            updateSceneProperty((s) =>
              s.type === 'DIAGRAM_EXPLAINER' ? { ...s, svgType, motionVersion: 1 } : s
            );
          }}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium cursor-pointer"
        >
          {DIAGRAM_SVG_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tiêu Đề Sơ Đồ:</span>
        <input
          type="text"
          value={scene.diagramTitle || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, diagramTitle: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
          placeholder="Ví dụ: Cơ chế dao động con lắc đơn"
        />
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-700">Các Nhãn Chú Thích (Labels):</span>
          <button
            type="button"
            onClick={() => {
              updateSceneProperty((s) => {
                if (s.type !== 'DIAGRAM_EXPLAINER') return s;
                const currentLabels = s.labels || [];
                const nextNum = currentLabels.length + 1;
                return {
                  ...s,
                  labels: [
                    ...currentLabels,
                    { name: `Bộ phận ${nextNum}`, description: 'Mô tả nguyên lý hoạt động của bộ phận mới', xPercent: 50, yPercent: 50 },
                  ],
                };
              });
            }}
            className="px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs"
          >
            <Plus className="w-3 h-3" />
            <span>Thêm Nhãn</span>
          </button>
        </div>

        {labels.map((lbl, lIdx) => (
          <div key={lIdx} className="p-2 border border-purple-200 rounded-lg bg-white space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-mono font-bold text-purple-700 shrink-0">{String(lIdx + 1).padStart(2, '0')}</span>
              <input
                type="text"
                value={lbl.name}
                onChange={(e) => updateDiagramLabel(lIdx, { name: e.target.value })}
                className="flex-1 p-1 border border-slate-200 rounded text-xs font-bold text-slate-800"
                placeholder="Tên bộ phận"
              />
              {labels.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    updateSceneProperty((s) =>
                      s.type === 'DIAGRAM_EXPLAINER' && (s.labels?.length ?? 0) > 1
                        ? { ...s, labels: s.labels.filter((_, index) => index !== lIdx) }
                        : s
                    );
                  }}
                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  title="Xóa nhãn này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={lbl.description}
              onChange={(e) => updateDiagramLabel(lIdx, { description: e.target.value })}
              className="w-full p-1 border border-slate-200 rounded text-[11px] text-slate-600"
              placeholder="Mô tả chức năng..."
            />
          </div>
        ))}
      </div>
    </div>
  );
};
