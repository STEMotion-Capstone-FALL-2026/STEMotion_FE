import React from 'react';
import { Edit3 } from 'lucide-react';
import type { LegoPieceDescriptor } from '../../remotion/lego/catalog';
import { Dialog } from '../ui/Dialog';
import { STEM_ICON_PRESETS } from './legoPatchHelpers';

interface LegoTextEditModalProps {
  selectedPiece: LegoPieceDescriptor;
  isIconPiece: boolean;
  editPrimary: string;
  setEditPrimary: (val: string) => void;
  editSecondary: string;
  setEditSecondary: (val: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export const LegoTextEditModal: React.FC<LegoTextEditModalProps> = ({
  selectedPiece,
  isIconPiece,
  editPrimary,
  setEditPrimary,
  editSecondary,
  setEditSecondary,
  onSave,
  onClose,
}) => {
  const long = editPrimary.includes('\n') || editPrimary.length > 80;
  const primaryLabel = isIconPiece ? 'Nhãn dưới biểu tượng' : 'Nội dung chính';
  return (
    <div onPointerDown={(e) => e.stopPropagation()}>
      <Dialog title={`Sửa khối “${selectedPiece.label}”`} icon={Edit3} onClose={onClose} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); onSave(); }}
        footer={<>
          <button type="button" onClick={onClose} className="btn btn-secondary">Hủy</button>
          <button type="submit" className="btn btn-primary">Lưu thay đổi</button>
        </>}>
        <label className="block">
          <span className="field-label">{primaryLabel}</span>
          {long
            ? <textarea rows={4} value={editPrimary} onChange={(e) => setEditPrimary(e.target.value)} className="field" />
            : <input type="text" value={editPrimary} onChange={(e) => setEditPrimary(e.target.value)} className="field" />}
        </label>
        {selectedPiece.subTextValue !== undefined && (isIconPiece ? (
          <fieldset>
            <legend className="field-label">Biểu tượng</legend>
            <div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">
              {STEM_ICON_PRESETS.map((ic) => <button key={ic.id} type="button" aria-pressed={editSecondary === ic.id} onClick={() => setEditSecondary(ic.id)} className="tab">{ic.label}</button>)}
            </div>
          </fieldset>
        ) : (
          <label className="block">
            <span className="field-label">Nội dung phụ, công thức hoặc ghi chú</span>
            <textarea rows={3} value={editSecondary} onChange={(e) => setEditSecondary(e.target.value)} className="field" />
            <span className="field-hint">Nếu là danh sách, mỗi dòng một ý.</span>
          </label>
        ))}
      </Dialog>
    </div>
  );
};
