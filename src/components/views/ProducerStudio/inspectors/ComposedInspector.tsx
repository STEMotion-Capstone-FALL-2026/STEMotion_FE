import React from 'react';
import { LayoutGrid, RotateCcw } from 'lucide-react';
import type {
  ComposedBlock,
  ComposedFrame,
  ComposedMotion,
  ComposedProps,
  ComposedSlot,
  FlatAmbience,
  SceneData,
} from '../../../../types/stem';
import { FRAMES, OVERLAY_KINDS, resolveSlot } from '../../../../remotion/composed/layout';

interface Props {
  scene: ComposedProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

const FRAME_LABELS: Record<ComposedFrame, string> = {
  center: 'Trung tâm (Trên / Chính / Dưới)',
  split: 'Chia đôi 2 cột (Trái / Phải)',
  thirds: 'Chia 3 cột (Trái / Giữa / Phải)',
  grid: 'Lưới 2×2 (4 góc)',
  sidebar: 'Khung chính + Cột phụ phải',
};

const AMBIENCE_LABELS: Record<FlatAmbience, string> = {
  space: 'Vũ trụ',
  cell: 'Tế bào',
  lab: 'Phòng thí nghiệm',
  ocean: 'Đại dương',
  lilac: 'Tím pastel (nền sáng)',
  sky: 'Xanh pastel (nền sáng)',
};

const SLOT_LABELS: Record<ComposedSlot, string> = {
  top: 'Trên cùng (top)',
  main: 'Chính giữa (main)',
  bottom: 'Dưới cùng (bottom)',
  left: 'Cột trái (left)',
  middle: 'Cột giữa (middle)',
  right: 'Cột phải (right)',
  side: 'Cột phụ phải (side)',
  tl: 'Góc trên-trái (tl)',
  tr: 'Góc trên-phải (tr)',
  bl: 'Góc dưới-trái (bl)',
  br: 'Góc dưới-phải (br)',
};

const MOTION_OPTIONS: { value: '' | ComposedMotion; label: string }[] = [
  { value: '', label: 'Mặc định' },
  { value: 'pop', label: 'Bật nảy (pop)' },
  { value: 'rise', label: 'Trồi lên (rise)' },
  { value: 'slide', label: 'Trượt vào (slide)' },
  { value: 'draw', label: 'Vẽ nét (draw)' },
  { value: 'type', label: 'Gõ chữ (type)' },
  { value: 'count', label: 'Đếm số (count)' },
];

const KIND_LABELS: Record<ComposedBlock['kind'], string> = {
  title: 'Tiêu đề',
  text: 'Văn bản',
  list: 'Danh sách',
  formula: 'Công thức',
  icon: 'Icon',
  icons: 'Nhóm Icon',
  number: 'Con số',
  chart: 'Biểu đồ',
  choice: 'Trắc nghiệm',
  arrow: 'Mũi tên',
  highlight: 'Tô sáng',
  guide: 'Trợ giảng',
};

const summarizeBlock = (block: ComposedBlock): string => {
  const b = block as any;
  const raw =
    b.text ||
    b.latex ||
    b.question ||
    b.label ||
    b.icon?.label ||
    b.icon?.name ||
    (Array.isArray(b.items) ? b.items[0] : '') ||
    block.id;
  return String(raw).slice(0, 32);
};

export const ComposedInspector: React.FC<Props> = ({ scene, updateSceneProperty }) => {
  const activeFrame: ComposedFrame = scene.frame && FRAMES[scene.frame] ? scene.frame : 'center';
  const activeAmbience: FlatAmbience = scene.ambience || 'space';
  const frameSlots = Object.keys(FRAMES[activeFrame]) as ComposedSlot[];
  const blocks = Array.isArray(scene.blocks) ? scene.blocks : [];

  const hasManualCoords = blocks.some(
    (b) =>
      b.x !== undefined || b.y !== undefined || b.w !== undefined || b.h !== undefined
  );

  const updateBlock = (index: number, updater: (block: ComposedBlock) => ComposedBlock) =>
    updateSceneProperty((s) => {
      if (s.type !== 'COMPOSED') return s;
      return {
        ...s,
        blocks: (s.blocks || []).map((blk, i) => (i === index ? updater(blk) : blk)),
      };
    });

  const handleAutoLayout = () =>
    updateSceneProperty((s) => {
      if (s.type !== 'COMPOSED') return s;
      return {
        ...s,
        blocks: (s.blocks || []).map((blk) => {
          const { x: _x, y: _y, w: _w, h: _h, ...rest } = blk;
          return rest as ComposedBlock;
        }),
      };
    });

  return (
    <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-bold text-indigo-950 text-[11px] flex items-center gap-1">
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
          <span>Cảnh Lắp Ghép (Composed):</span>
        </span>
        {hasManualCoords && (
          <button
            type="button"
            onClick={handleAutoLayout}
            className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-2xs cursor-pointer"
            title="Xóa tọa độ kéo tay (x, y, w, h) để các khối tự dàn đều theo khung bố cục"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Sắp lại khung</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div>
          <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Bố cục khung (Frame):</span>
          <select
            value={activeFrame}
            onChange={(e) => {
              const nextFrame = e.target.value as ComposedFrame;
              updateSceneProperty((s) =>
                s.type === 'COMPOSED' ? { ...s, frame: nextFrame } : s
              );
            }}
            className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium cursor-pointer"
          >
            {(Object.keys(FRAME_LABELS) as ComposedFrame[]).map((f) => (
              <option key={f} value={f}>
                {FRAME_LABELS[f]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Bối cảnh nền (Ambience):</span>
          <select
            value={activeAmbience}
            onChange={(e) => {
              const nextAmbience = e.target.value as FlatAmbience;
              updateSceneProperty((s) =>
                s.type === 'COMPOSED' ? { ...s, ambience: nextAmbience } : s
              );
            }}
            className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium cursor-pointer"
          >
            {(Object.keys(AMBIENCE_LABELS) as FlatAmbience[]).map((a) => (
              <option key={a} value={a}>
                {AMBIENCE_LABELS[a]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {blocks.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-indigo-200/70">
          <span className="text-[10px] font-bold text-slate-700 block">
            Vị trí vùng & Hiệu ứng từng khối ({blocks.length}/12):
          </span>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5 custom-scrollbar">
            {blocks.map((block, idx) => {
              const isOverlay = OVERLAY_KINDS.includes(block.kind);
              const resolvedSlot = resolveSlot(activeFrame, block.slot);
              return (
                <div
                  key={block.id || idx}
                  className="p-2 bg-white border border-indigo-200/80 rounded-lg space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold text-slate-800 truncate">
                      {idx + 1}. {summarizeBlock(block)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-[9px] font-bold shrink-0">
                      {KIND_LABELS[block.kind] || block.kind}
                    </span>
                  </div>

                  <div className={`grid ${isOverlay ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
                    {!isOverlay && (
                      <div>
                        <span className="text-[9px] text-slate-500 font-semibold block mb-0.5">
                          Vùng (Slot):
                        </span>
                        <select
                          value={resolvedSlot}
                          onChange={(e) => {
                            const nextSlot = e.target.value as ComposedSlot;
                            updateBlock(idx, (blk) => {
                              const { x: _x, y: _y, w: _w, h: _h, ...rest } = blk;
                              return { ...rest, slot: nextSlot } as ComposedBlock;
                            });
                          }}
                          className="w-full p-1 border border-slate-200 rounded text-[10px] bg-slate-50 cursor-pointer"
                        >
                          {frameSlots.map((slot) => (
                            <option key={slot} value={slot}>
                              {SLOT_LABELS[slot] || slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <span className="text-[9px] text-slate-500 font-semibold block mb-0.5">
                        Hiệu ứng vào:
                      </span>
                      <select
                        value={block.motion || ''}
                        onChange={(e) => {
                          const nextMotion = e.target.value as '' | ComposedMotion;
                          updateBlock(idx, (blk) => {
                            if (!nextMotion) {
                              const { motion: _m, ...rest } = blk;
                              return rest as ComposedBlock;
                            }
                            return { ...blk, motion: nextMotion };
                          });
                        }}
                        className="w-full p-1 border border-slate-200 rounded text-[10px] bg-slate-50 cursor-pointer"
                      >
                        {MOTION_OPTIONS.map((opt) => (
                          <option key={opt.value || 'default'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
