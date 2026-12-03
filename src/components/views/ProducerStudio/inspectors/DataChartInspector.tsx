import React, { useEffect, useState } from 'react';
import { BarChart2, Plus, Trash2, TrendingUp } from 'lucide-react';
import type { DataChartProps, SceneData } from '../../../../types/stem';

interface Props {
  scene: DataChartProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

export const DataChartInspector: React.FC<Props> = ({ scene, updateSceneProperty }) => {
  const dataPoints = scene.dataPoints || [];
  const activeChartType: 'bar' | 'line' =
    scene.motionVersion === 1 && scene.chartType === 'line' ? 'line' : 'bar';
  const [draftValues, setDraftValues] = useState<Record<number, string>>({});

  useEffect(() => {
    setDraftValues({});
  }, [scene.id, dataPoints.length]);

  const updateChartPoint = (index: number, patch: Partial<DataChartProps['dataPoints'][number]>) =>
    updateSceneProperty((s) => {
      if (s.type !== 'DATA_CHART') return s;
      const nextPoints = (s.dataPoints || []).map((point, i) => (i === index ? { ...point, ...patch } : point));
      const needsMotionV1 = patch.value !== undefined && patch.value < 0;
      return {
        ...s,
        ...(needsMotionV1 ? { motionVersion: 1 as const } : {}),
        dataPoints: nextPoints,
      };
    });

  return (
    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-bold text-emerald-950 block text-[11px] flex items-center gap-1">
          <BarChart2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Thông Số Trục & Dữ Liệu Biểu Đồ:</span>
        </span>
      </div>

      {/* Chọn dạng biểu đồ: Cột / Đường */}
      <div>
        <span className="text-[10px] text-slate-600 font-bold block mb-1">Dạng Biểu Đồ:</span>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          {(
            [
              { id: 'bar', label: 'Biểu đồ Cột', Icon: BarChart2 },
              { id: 'line', label: 'Biểu đồ Đường', Icon: TrendingUp },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                updateSceneProperty((s) =>
                  s.type === 'DATA_CHART' ? { ...s, chartType: id, motionVersion: 1 } : s
                )
              }
              className={`py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                activeChartType === id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Nhãn Trục Y:</span>
          <input
            type="text"
            value={scene.yAxisLabel || ''}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, yAxisLabel: e.target.value } as SceneData))}
            className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
            placeholder="Ví dụ: Chu kỳ T (s)"
          />
        </div>
        <div>
          <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Nhãn Trục X:</span>
          <input
            type="text"
            value={scene.xAxisLabel || ''}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, xAxisLabel: e.target.value } as SceneData))}
            className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
            placeholder="Ví dụ: Chiều dài l (m)"
          />
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-700">
            {activeChartType === 'line' ? 'Các Điểm Dữ Liệu (Points):' : 'Các Cột Biểu Đồ (Bars):'}
          </span>
          <button
            type="button"
            onClick={() => {
              const value = Math.round((Math.random() * 4 + 1) * 100) / 100;
              updateSceneProperty((s) => {
                if (s.type !== 'DATA_CHART') return s;
                const currentPoints = s.dataPoints || [];
                const nextNum = currentPoints.length + 1;
                return {
                  ...s,
                  dataPoints: [
                    ...currentPoints,
                    {
                      label: `Mẫu ${nextNum}`,
                      value,
                      color: 'linear-gradient(to top, #059669, #34d399)',
                    },
                  ],
                };
              });
            }}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{activeChartType === 'line' ? 'Thêm Điểm' : 'Thêm Cột'}</span>
          </button>
        </div>

        {dataPoints.map((pt, pIdx) => {
          const displayedValue = draftValues[pIdx] !== undefined ? draftValues[pIdx] : String(pt.value ?? 0);
          return (
            <div key={pIdx} className="p-2 border border-emerald-200 rounded-lg bg-white space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-mono font-bold text-emerald-700 shrink-0">#{pIdx + 1}</span>
                <input
                  type="text"
                  value={pt.label}
                  onChange={(e) => updateChartPoint(pIdx, { label: e.target.value })}
                  className="flex-1 p-1 border border-slate-200 rounded text-[11px] font-medium"
                  placeholder="Nhãn (ví dụ l = 0.25m)"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={displayedValue}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!/^-?\d*\.?\d*$/.test(raw)) return;
                    setDraftValues((prev) => ({ ...prev, [pIdx]: raw }));
                    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') return;
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed)) {
                      updateChartPoint(pIdx, { value: parsed });
                    }
                  }}
                  onBlur={() => {
                    const raw = draftValues[pIdx];
                    if (raw === '') {
                      updateChartPoint(pIdx, { value: 0 });
                    }
                    setDraftValues((prev) => {
                      const next = { ...prev };
                      delete next[pIdx];
                      return next;
                    });
                  }}
                  className="w-16 p-1 border border-slate-200 rounded text-[11px] font-bold text-center text-emerald-700 font-mono"
                  placeholder="Giá trị"
                />
                {dataPoints.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSceneProperty((s) =>
                        s.type === 'DATA_CHART' && (s.dataPoints?.length ?? 0) > 1
                          ? { ...s, dataPoints: s.dataPoints.filter((_, index) => index !== pIdx) }
                          : s
                      );
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    title="Xóa điểm dữ liệu này"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
