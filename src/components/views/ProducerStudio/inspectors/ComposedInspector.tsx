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
import { Select } from '../../../ui/Select';

interface Props {
  scene: ComposedProps;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

const FRAME_LABELS: Record<ComposedFrame, string> = {
  center: 'Trung tâm (Trên / Chính / Dưới)',
  split: 'Chia đôi 2 cột (Trái / Phải)',
  thirds: 'Chia 3 cột (Trái / Giữa / Phải)',
  grid: 'Lưới 2×2 (4 góc)',
  sidebar: 'Khung chính và cột phụ',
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
  top: 'Trên cùng',
  main: 'Chính giữa',
  bottom: 'Dưới cùng',
  left: 'Cột trái',
  middle: 'Cột giữa',
  right: 'Cột phải',
  side: 'Cột phụ phải',
  tl: 'Góc trên-trái (tl)',
  tr: 'Góc trên-phải (tr)',
  bl: 'Góc dưới-trái (bl)',
  br: 'Góc dưới-phải (br)',
};

const MOTION_OPTIONS: { value: '' | ComposedMotion; label: string }[] = [
  { value: '', label: 'Mặc định' },
  { value: 'pop', label: 'Bật nảy' },
  { value: 'rise', label: 'Trồi lên' },
  { value: 'slide', label: 'Trượt vào' },
  { value: 'draw', label: 'Vẽ nét' },
  { value: 'type', label: 'Gõ chữ' },
  { value: 'count', label: 'Đếm số' },
];

const KIND_LABELS: Record<ComposedBlock['kind'], string> = {
  title: 'Tiêu đề',
  text: 'Văn bản',
  list: 'Danh sách',
  formula: 'Công thức',
  icon: 'Icon',
  icons: 'Nhóm biểu tượng',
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
    <div className="panel !p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-1.5">
        <span className="heading-group flex items-center gap-1.5">
          <LayoutGrid className="w-4 h-4 text-brand-600" />
          <span>Cảnh lắp ghép</span>
        </span>
        {hasManualCoords && (
          <button
            type="button"
            onClick={handleAutoLayout}
            className="btn btn-secondary btn-sm"
            title="Xóa tọa độ kéo tay (x, y, w, h) để các khối tự dàn đều theo khung bố cục"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Sắp lại khung</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div>
          <span className="field-label field-label-sm">Bố cục khung</span>
          <Select size="sm"
            value={activeFrame}
            onChange={(e) => {
              const nextFrame = e.target.value as ComposedFrame;
              updateSceneProperty((s) =>
                s.type === 'COMPOSED' ? { ...s, frame: nextFrame } : s
              );
            }}
           
          >
            {(Object.keys(FRAME_LABELS) as ComposedFrame[]).map((f) => (
              <option key={f} value={f}>
                {FRAME_LABELS[f]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <span className="field-label field-label-sm">Bối cảnh nền</span>
          <Select size="sm"
            value={activeAmbience}
            onChange={(e) => {
              const nextAmbience = e.target.value as FlatAmbience;
              updateSceneProperty((s) =>
                s.type === 'COMPOSED' ? { ...s, ambience: nextAmbience } : s
              );
            }}
           
          >
            {(Object.keys(AMBIENCE_LABELS) as FlatAmbience[]).map((a) => (
              <option key={a} value={a}>
                {AMBIENCE_LABELS[a]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {blocks.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-brand-200/70">
          <span className="field-label field-label-sm">
            Vị trí vùng & Hiệu ứng từng khối ({blocks.length}/12)
          </span>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5 custom-scrollbar">
            {blocks.map((block, idx) => {
              const isOverlay = OVERLAY_KINDS.includes(block.kind);
              const resolvedSlot = resolveSlot(activeFrame, block.slot);
              return (
                <div
                  key={block.id || idx}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[13px] font-bold text-slate-800 truncate">
                      {idx + 1}. {summarizeBlock(block)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-brand-50 border border-brand-200 text-brand-700 font-mono text-[13px] font-bold shrink-0">
                      {KIND_LABELS[block.kind] || block.kind}
                    </span>
                  </div>

                  <div className={`grid ${isOverlay ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
                    {!isOverlay && (
                      <div>
                        <span className="field-label field-label-sm">
                          Vùng
                        </span>
                        <Select size="sm"
                          value={resolvedSlot}
                          onChange={(e) => {
                            const nextSlot = e.target.value as ComposedSlot;
                            updateBlock(idx, (blk) => {
                              const { x: _x, y: _y, w: _w, h: _h, ...rest } = blk;
                              return { ...rest, slot: nextSlot } as ComposedBlock;
                            });
                          }}
                         
                        >
                          {frameSlots.map((slot) => (
                            <option key={slot} value={slot}>
                              {SLOT_LABELS[slot] || slot}
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}

                    <div>
                      <span className="field-label field-label-sm">
                        Hiệu ứng vào
                      </span>
                      <Select size="sm"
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
                       
                      >
                        {MOTION_OPTIONS.map((opt) => (
                          <option key={opt.value || 'default'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </Select>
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
