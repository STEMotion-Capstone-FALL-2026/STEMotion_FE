import React, { useEffect, useState } from 'react';
import { Calculator, Layers, Plus, Trash2 } from 'lucide-react';
import type {
  ChemicalReactionProps,
  CircuitDiagram,
  DiagramExplainerProps,
  GeometrySpaceProps,
  SceneData,
} from '../../../../types/stem';

const FLASK_COLOR_PRESETS: { value: string; label: string }[] = [
  { value: '#38bdf8', label: 'Xanh lam (CuSO₄ / Nước)' },
  { value: '#10b981', label: 'Xanh lục (FeCl₂ / Ni²⁺)' },
  { value: '#f59e0b', label: 'Vàng cam (FeCl₃ / Cr₂O₇²⁻)' },
  { value: '#f43f5e', label: 'Hồng đỏ (Phenolphtalein)' },
  { value: '#a855f7', label: 'Tím (KMnO₄)' },
  { value: '#cbd5e1', label: 'Không màu / Trắng sữa' },
];

export const ChemicalReactionInspector: React.FC<{
  scene: ChemicalReactionProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const currentFlaskColor = scene.flaskColor || '#38bdf8';
  return (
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
        <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Điều kiện phản ứng:</span>
        <input
          type="text"
          value={scene.condition || ''}
          placeholder="VD: Đốt nóng (t° > 500°C), xúc tác..."
          onChange={(e) => updateSceneProperty((s) => ({ ...s, condition: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
        />
      </div>
      <div>
        <span className="text-[10px] text-slate-500 font-bold block mb-1">Màu dung dịch trong bình:</span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {FLASK_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => updateSceneProperty((s) => ({ ...s, flaskColor: preset.value } as SceneData))}
              title={preset.label}
              style={{ backgroundColor: preset.value }}
              className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                currentFlaskColor.toLowerCase() === preset.value.toLowerCase()
                  ? 'ring-2 ring-rose-600 scale-110 border-white'
                  : 'border-slate-300 opacity-85 hover:opacity-100'
              }`}
            />
          ))}
          <label
            className="flex items-center gap-1 px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-600 cursor-pointer hover:border-rose-400"
            title="Chọn màu tùy ý"
          >
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(currentFlaskColor) ? currentFlaskColor : '#38bdf8'}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, flaskColor: e.target.value } as SceneData))}
              className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
            />
            <span>{currentFlaskColor}</span>
          </label>
        </div>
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
};

const GEOMETRY_SHAPE_OPTIONS: {
  value: GeometrySpaceProps['shapeType'];
  label: string;
  dimLabels: { a: string; b: string; c: string; autoBtn: string; autoTitle: string };
}[] = [
  {
    value: 'pythagoras_triangle',
    label: 'Tam giác vuông Pytago',
    dimLabels: { a: 'Cạnh a:', b: 'Cạnh b:', c: 'Cạnh huyền c:', autoBtn: 'Tính c', autoTitle: 'Tự tính cạnh huyền c = √(a² + b²)' },
  },
  {
    value: 'cone_3d',
    label: 'Hình nón tròn xoay 3D',
    dimLabels: { a: 'Bán kính r:', b: 'Chiều cao h:', c: 'Đường sinh l:', autoBtn: 'Tính l', autoTitle: 'Tự tính đường sinh l = √(r² + h²)' },
  },
  {
    value: 'circle_trig',
    label: 'Đường tròn lượng giác',
    dimLabels: { a: 'Trục cos (a):', b: 'Trục sin (b):', c: 'Bán kính R:', autoBtn: 'Tính R', autoTitle: 'Tự tính bán kính R = √(a² + b²)' },
  },
];

export const GeometrySpaceInspector: React.FC<{
  scene: GeometrySpaceProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const dims = scene.dimensions || { a: 3, b: 4, c: 5 };
  const activeShape = scene.shapeType || 'pythagoras_triangle';
  const shapeOption =
    GEOMETRY_SHAPE_OPTIONS.find((opt) => opt.value === activeShape) || GEOMETRY_SHAPE_OPTIONS[0];
  const [draftDims, setDraftDims] = useState<Partial<Record<'a' | 'b' | 'c', string>>>({});

  useEffect(() => {
    setDraftDims({});
  }, [scene.id]);

  const updateDimension = (key: 'a' | 'b' | 'c', value: number) =>
    updateSceneProperty((s) =>
      s.type === 'GEOMETRY_SPACE'
        ? {
            ...s,
            dimensions: {
              a: s.dimensions?.a ?? 3,
              b: s.dimensions?.b ?? 4,
              c: s.dimensions?.c ?? 5,
              [key]: value,
            },
          }
        : s
    );

  const handleDimChange = (key: 'a' | 'b' | 'c', raw: string) => {
    if (!/^\d*\.?\d*$/.test(raw)) return;
    setDraftDims((prev) => ({ ...prev, [key]: raw }));
    if (raw === '' || raw === '.') return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      updateDimension(key, parsed);
    }
  };

  const handleDimBlur = (key: 'a' | 'b' | 'c') => {
    setDraftDims((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleAutoComputeC = () => {
    const a = dims.a > 0 ? dims.a : 3;
    const b = dims.b > 0 ? dims.b : 4;
    const computedC = Math.round(Math.hypot(a, b) * 100) / 100;
    updateDimension('c', computedC);
    setDraftDims((prev) => {
      const next = { ...prev };
      delete next.c;
      return next;
    });
  };

  return (
    <div className="p-3 bg-cyan-50/70 border border-cyan-200 rounded-xl space-y-2">
      <span className="font-bold text-cyan-950 block text-[11px]">
        Thông Số Hình Học & Định Lý:
      </span>
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Loại Mô Hình Hình Học:</span>
        <select
          value={activeShape}
          onChange={(e) => {
            const shapeType = e.target.value as GeometrySpaceProps['shapeType'];
            updateSceneProperty((s) => (s.type === 'GEOMETRY_SPACE' ? { ...s, shapeType } : s));
          }}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium cursor-pointer"
        >
          {GEOMETRY_SHAPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tên Định Lý:</span>
        <input
          type="text"
          value={scene.theoremName || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, theoremName: e.target.value } as SceneData))}
          className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
        />
      </div>
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Công Thức LaTeX:</span>
        <input
          type="text"
          value={scene.formulaLatex || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, formulaLatex: e.target.value } as SceneData))}
          placeholder="VD: a^2 + b^2 = c^2"
          className="w-full p-1.5 border border-cyan-300 rounded text-xs font-mono bg-white text-cyan-900"
        />
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-slate-600 font-bold">Kích thước cạnh (&gt; 0):</span>
          <button
            type="button"
            onClick={handleAutoComputeC}
            className="px-1.5 py-0.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
            title={shapeOption.dimLabels.autoTitle}
          >
            <Calculator className="w-2.5 h-2.5" />
            <span>{shapeOption.dimLabels.autoBtn}</span>
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { key: 'a', label: shapeOption.dimLabels.a, fallback: 3 },
              { key: 'b', label: shapeOption.dimLabels.b, fallback: 4 },
              { key: 'c', label: shapeOption.dimLabels.c, fallback: 5 },
            ] as const
          ).map(({ key, label, fallback }) => (
            <div key={key}>
              <span className="text-[10px] text-slate-600 block">{label}</span>
              <input
                type="text"
                inputMode="decimal"
                value={draftDims[key] !== undefined ? draftDims[key] : String(dims[key] ?? fallback)}
                onChange={(e) => handleDimChange(key, e.target.value)}
                onBlur={() => handleDimBlur(key)}
                className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold font-mono"
              />
            </div>
          ))}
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
  { value: 'optics', label: 'Thấu kính hội tụ & Tia Laser (Optics)' },
  { value: 'wave', label: 'Giao thoa Sóng động (Wave)' },
];

export const DiagramExplainerInspector: React.FC<{
  scene: DiagramExplainerProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}> = ({ scene, updateSceneProperty }) => {
  const labels = scene.labels || [];
  const circuits = scene.circuits || [];
  const activeSvgType: NonNullable<DiagramExplainerProps['svgType']> =
    scene.motionVersion === 1 ? (scene.svgType || 'pendulum') : 'pendulum';
  const updateDiagramLabel = (index: number, patch: Partial<DiagramExplainerProps['labels'][number]>) =>
    updateSceneProperty((s) =>
      s.type === 'DIAGRAM_EXPLAINER'
        ? { ...s, labels: (s.labels || []).map((label, i) => (i === index ? { ...label, ...patch } : label)) }
        : s
    );

  const handleAddCircuit = () => {
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      const current = s.circuits || [];
      const letter = String.fromCharCode(65 + (current.length % 26));
      const nextCircuit: CircuitDiagram = {
        id: `circuit-${Date.now()}-${current.length + 1}`,
        label: `Sơ đồ ${letter}`,
        branches: [{ id: `branch-${Date.now()}-1`, bulbs: 1 }],
      };
      return { ...s, svgType: 'circuit', motionVersion: 1, circuits: [...current, nextCircuit] };
    });
  };

  const handleRenameCircuit = (circuitId: string, label: string) => {
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      return {
        ...s,
        circuits: (s.circuits || []).map((c) => (c.id === circuitId ? { ...c, label } : c)),
      };
    });
  };

  const handleDeleteCircuit = (circuitId: string) => {
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      const remaining = (s.circuits || []).filter((c) => c.id !== circuitId);
      return {
        ...s,
        circuits: remaining.length > 0 ? remaining : undefined,
      };
    });
  };

  const handleAddBranch = (circuitId: string) => {
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      return {
        ...s,
        circuits: (s.circuits || []).map((c) =>
          c.id === circuitId
            ? {
                ...c,
                branches: [...c.branches, { id: `branch-${Date.now()}-${c.branches.length + 1}`, bulbs: 1 }],
              }
            : c
        ),
      };
    });
  };

  const handleDeleteBranch = (circuitId: string, branchIndex: number) => {
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      return {
        ...s,
        circuits: (s.circuits || []).map((c) =>
          c.id === circuitId && c.branches.length > 1
            ? { ...c, branches: c.branches.filter((_, i) => i !== branchIndex) }
            : c
        ),
      };
    });
  };

  const handleChangeBranchBulbs = (circuitId: string, branchIndex: number, rawBulbs: number) => {
    const bulbs = Number.isFinite(rawBulbs) ? Math.max(1, Math.min(6, Math.round(rawBulbs))) : 1;
    updateSceneProperty((s) => {
      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
      return {
        ...s,
        circuits: (s.circuits || []).map((c) =>
          c.id === circuitId
            ? {
                ...c,
                branches: c.branches.map((b, i) => (i === branchIndex ? { ...b, bulbs } : b)),
              }
            : c
        ),
      };
    });
  };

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

      {activeSvgType === 'circuit' && (
        <div className="space-y-2 pt-1 border-t border-purple-200/70">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-700">
              Sơ Đồ Mạch Điện Độc Lập ({circuits.length})
            </span>
            <button
              type="button"
              onClick={handleAddCircuit}
              className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Thêm sơ đồ</span>
            </button>
          </div>

          {circuits.length === 0 ? (
            <p className="text-[10px] text-slate-500 bg-white/80 border border-slate-200 rounded-lg p-2 leading-relaxed">
              Đang dùng hình mặc định (1 nguồn, 1 bóng). Bấm <b>Thêm sơ đồ</b> để tạo một hoặc nhiều sơ đồ mạch độc lập mắc nối tiếp / song song.
            </p>
          ) : (
            <div className="space-y-2">
              {circuits.map((circuit, cIdx) => {
                const circuitTitle = circuit.label || `Sơ đồ ${cIdx + 1}`;
                return (
                  <div
                    key={circuit.id}
                    data-circuit-editor={circuit.id}
                    className="p-2.5 border border-indigo-200 rounded-lg bg-white space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={`Tên sơ đồ ${cIdx + 1}`}
                        value={circuit.label}
                        onChange={(e) => handleRenameCircuit(circuit.id, e.target.value)}
                        className="flex-1 p-1 border border-slate-200 rounded text-xs font-bold text-slate-800"
                        placeholder={`Sơ đồ ${String.fromCharCode(65 + (cIdx % 26))}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteCircuit(circuit.id)}
                        aria-label={`Xóa sơ đồ ${circuitTitle}`}
                        title="Xóa sơ đồ này"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5 pl-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-slate-600">
                          Nhánh song song ({circuit.branches.length}):
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddBranch(circuit.id)}
                          aria-label={`Thêm nhánh cho ${circuitTitle}`}
                          className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Thêm nhánh</span>
                        </button>
                      </div>

                      {circuit.branches.map((branch, bIdx) => (
                        <div
                          key={branch.id || bIdx}
                          className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2 py-1"
                        >
                          <span className="text-[10px] font-semibold text-slate-700">
                            Nhánh {bIdx + 1}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <label className="flex items-center gap-1 text-[10px] text-slate-600">
                              <span>Số bóng nối tiếp:</span>
                              <input
                                type="number"
                                min={1}
                                max={6}
                                aria-label={`Số bóng nhánh ${bIdx + 1} của ${circuitTitle}`}
                                value={branch.bulbs}
                                onChange={(e) =>
                                  handleChangeBranchBulbs(circuit.id, bIdx, Number(e.target.value))
                                }
                                className="w-12 p-0.5 text-center border border-slate-300 rounded text-xs font-bold bg-white"
                              />
                            </label>
                            {circuit.branches.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleDeleteBranch(circuit.id, bIdx)}
                                aria-label={`Xóa nhánh ${bIdx + 1} của ${circuitTitle}`}
                                title="Xóa nhánh này"
                                className="p-0.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
