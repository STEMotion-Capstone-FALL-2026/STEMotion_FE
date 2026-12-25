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
    <div className="panel !p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="heading-group flex items-center gap-1.5">
          <BarChart2 className="w-4 h-4 text-emerald-600" />
          <span>Số liệu biểu đồ</span>
        </span>
      </div>

      {/* Chọn dạng biểu đồ: Cột / Đường */}
      <div>
        <span className="field-label field-label-sm">Dạng biểu đồ</span>
        <div className="grid grid-cols-2 gap-1.5 text-[13px]">
          {(
            [
              { id: 'bar', label: 'Biểu đồ cột', Icon: BarChart2 },
              { id: 'line', label: 'Biểu đồ đường', Icon: TrendingUp },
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
              aria-pressed={activeChartType === id} className="choice"
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="field-label field-label-sm">Tên trục dọc</span>
          <input
            type="text"
            value={scene.yAxisLabel || ''}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, yAxisLabel: e.target.value } as SceneData))}
            className="field field-sm"
            placeholder="Ví dụ: Chu kỳ T (s)"
          />
        </div>
        <div>
          <span className="field-label field-label-sm">Tên trục ngang</span>
          <input
            type="text"
            value={scene.xAxisLabel || ''}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, xAxisLabel: e.target.value } as SceneData))}
            className="field field-sm"
            placeholder="Ví dụ: Chiều dài l (m)"
          />
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm !mb-0">
            {activeChartType === 'line' ? 'Các điểm dữ liệu' : 'Các cột'}
          </span>
          <button
            type="button"
            onClick={() => {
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
                      value: 0,
                      color: 'linear-gradient(to top, #059669, #34d399)',
                    },
                  ],
                };
              });
            }}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{activeChartType === 'line' ? 'Thêm điểm' : 'Thêm cột'}</span>
          </button>
        </div>

        {dataPoints.map((pt, pIdx) => {
          const displayedValue = draftValues[pIdx] !== undefined ? draftValues[pIdx] : String(pt.value ?? 0);
          return (
            <div key={pIdx} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-600">#{pIdx + 1}</span>
                <input
                  type="text"
                  value={pt.label}
                  onChange={(e) => updateChartPoint(pIdx, { label: e.target.value })}
                  className="field field-sm flex-1"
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
                  className="field field-sm w-16 text-center"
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
                    className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                    title="Xóa điểm dữ liệu này"
                  >
                    <Trash2 className="w-4 h-4" />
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
