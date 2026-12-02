import React from 'react';
import { BarChart2, Plus, Trash2 } from 'lucide-react';
import type { DataChartProps, SceneData } from '../../../../types/stem';

interface Props {
  scene: DataChartProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

export const DataChartInspector: React.FC<Props> = ({ scene, updateSceneProperty }) => {
  const dataPoints = scene.dataPoints || [];

  const updateChartPoint = (index: number, patch: Partial<DataChartProps['dataPoints'][number]>) =>
    updateSceneProperty((s) =>
      s.type === 'DATA_CHART'
        ? { ...s, dataPoints: (s.dataPoints || []).map((point, i) => (i === index ? { ...point, ...patch } : point)) }
        : s
    );

  return (
    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-bold text-emerald-950 block text-[11px] flex items-center gap-1">
          <BarChart2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Thông Số Trục & Dữ Liệu Cột:</span>
        </span>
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
          <span className="text-[10px] font-bold text-slate-700">Các Cột Biểu Đồ (Bars):</span>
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
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs"
          >
            <Plus className="w-3 h-3" />
            <span>Thêm Cột</span>
          </button>
        </div>

        {dataPoints.map((pt, pIdx) => (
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
                type="number"
                step="0.1"
                value={pt.value}
                onChange={(e) => updateChartPoint(pIdx, { value: parseFloat(e.target.value) || 0 })}
                className="w-16 p-1 border border-slate-200 rounded text-[11px] font-bold text-center text-emerald-700"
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
                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  title="Xóa cột này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
