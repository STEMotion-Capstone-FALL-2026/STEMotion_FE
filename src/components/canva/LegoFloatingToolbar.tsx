import React from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, ArrowDown, ArrowUp, Clock, Copy, Edit3, EyeOff, Lock, Maximize2, Minus, Plus, RotateCcw, Trash2, Type, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LegoComponentLayout } from '../../types/stem';
import type { LegoPieceDescriptor } from '../../remotion/lego/catalog';
import { LegoColorPicker } from './LegoColorPicker';

interface LegoFloatingToolbarProps {
  selectedPiece: LegoPieceDescriptor;
  selectedLayout: LegoComponentLayout;
  curFontSize: number;
  curScale: number;
  disabled: boolean;
  canDelete: boolean;
  canDuplicate?: boolean;
  onOpenTextEdit: (piece: LegoPieceDescriptor) => void;
  onUpdateLayout: (patch: Partial<LegoComponentLayout>) => void;
  onAlignCenterH?: () => void;
  onAlignCenterV?: () => void;
  onDuplicatePiece?: () => void;
  onResetPiece: () => void;
  onHidePiece: () => void;
  onDeletePiece: () => void;
  onClose: () => void;
}

/** One value of the chosen block, moved a step at a time. */
const Stepper: React.FC<{ icon: LucideIcon; name: string; shown: string; onStep: (direction: 1 | -1) => void }> = ({ icon: Icon, name, shown, onStep }) => (
  <div className="flex items-center gap-1" title={name}>
    <Icon aria-hidden="true" className="h-4 w-4 text-slate-300" />
    <button type="button" onClick={() => onStep(-1)} aria-label={`Giảm ${name.toLowerCase()}`} className="btn btn-dark btn-sm btn-icon"><Minus aria-hidden="true" className="h-4 w-4" /></button>
    <span className="min-w-11 text-center tabular-nums">{shown}</span>
    <button type="button" onClick={() => onStep(1)} aria-label={`Tăng ${name.toLowerCase()}`} className="btn btn-dark btn-sm btn-icon"><Plus aria-hidden="true" className="h-4 w-4" /></button>
  </div>
);

const Tool: React.FC<{ icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }> = ({ icon: Icon, label, onClick, danger }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} className={`btn btn-dark btn-sm btn-icon ${danger ? '!text-rose-300' : ''}`}><Icon aria-hidden="true" className="h-4 w-4" /></button>
);

/** What can be done to the block picked on the picture. */
export const LegoFloatingToolbar: React.FC<LegoFloatingToolbarProps> = ({
  selectedPiece, selectedLayout, curFontSize, curScale, disabled, canDelete, canDuplicate = false,
  onOpenTextEdit, onUpdateLayout, onAlignCenterH, onAlignCenterV, onDuplicatePiece, onResetPiece, onHidePiece, onDeletePiece, onClose,
}) => {
  const delay = selectedLayout.enterDelaySec ?? 0;
  const layer = selectedLayout.zIndex ?? 20;
  const within = (min: number, max: number, value: number, digits: number) => Number(Math.min(max, Math.max(min, value)).toFixed(digits));

  return (
    <div onPointerDown={(e) => e.stopPropagation()} role="toolbar" aria-label={`Sửa khối ${selectedPiece.label}`}
      className="absolute bottom-3 left-1/2 z-40 flex w-max max-w-[97%] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-slate-600 bg-slate-950/95 px-3 py-2 text-[13px] text-white shadow-2xl">
      <span className="max-w-40 truncate font-semibold">{selectedPiece.label}</span>
      {disabled ? (
        <span className="flex items-center gap-1.5 text-amber-300"><Lock aria-hidden="true" className="h-4 w-4" /> Chỉ xem được, bản dựng đang khóa.</span>
      ) : (
        <>
          {selectedPiece.buildTextPatch && (
            <button type="button" onClick={() => onOpenTextEdit(selectedPiece)} className="btn btn-dark btn-sm"><Edit3 aria-hidden="true" className="h-4 w-4" /> Sửa nội dung</button>
          )}
          <Stepper icon={Type} name="Cỡ chữ" shown={`${curFontSize} px`} onStep={(d) => onUpdateLayout({ fontSize: within(12, 96, curFontSize + 2 * d, 0) })} />
          <Stepper icon={Maximize2} name="Cỡ khối" shown={`${Math.round(curScale * 100)}%`} onStep={(d) => onUpdateLayout({ scale: within(0.4, 2.2, curScale + 0.08 * d, 2) })} />
          {!selectedPiece.isComposedBlock && !selectedPiece.isExtraBlock && (
            <Stepper icon={Clock} name="Giây xuất hiện" shown={`${delay.toLocaleString('vi-VN')} giây`} onStep={(d) => onUpdateLayout({ enterDelaySec: within(0, 15, delay + 0.5 * d, 1) })} />
          )}
          <div className="flex items-center gap-1">
            {onAlignCenterH && <Tool icon={AlignCenterHorizontal} label="Căn giữa theo chiều ngang" onClick={onAlignCenterH} />}
            {onAlignCenterV && <Tool icon={AlignCenterVertical} label="Căn giữa theo chiều dọc" onClick={onAlignCenterV} />}
            <Tool icon={ArrowUp} label="Đưa lên lớp trên" onClick={() => onUpdateLayout({ zIndex: Math.min(60, layer + 2) })} />
            <Tool icon={ArrowDown} label="Đưa xuống lớp dưới" onClick={() => onUpdateLayout({ zIndex: Math.max(1, layer - 2) })} />
          </div>
          <LegoColorPicker variant="popover-up" textColor={selectedLayout.textColor} frameColor={selectedLayout.frameColor} theme={selectedLayout.theme} onChange={onUpdateLayout} disabled={disabled} />
          <div className="flex items-center gap-1">
            {canDuplicate && onDuplicatePiece && <Tool icon={Copy} label="Nhân bản khối" onClick={onDuplicatePiece} />}
            <Tool icon={RotateCcw} label="Đặt lại vị trí và cỡ" onClick={onResetPiece} />
            <Tool icon={EyeOff} label="Ẩn khối khỏi video" onClick={onHidePiece} />
            {canDelete && <Tool icon={Trash2} label="Xóa khối" onClick={onDeletePiece} danger />}
          </div>
        </>
      )}
      <Tool icon={X} label="Đóng thanh công cụ" onClick={onClose} />
    </div>
  );
};
