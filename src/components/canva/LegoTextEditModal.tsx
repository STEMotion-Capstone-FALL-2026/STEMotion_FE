import React from 'react';
import { Edit3, Check, X } from 'lucide-react';
import type { LegoPieceDescriptor } from '../../remotion/lego/catalog';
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
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-50"
    >
      <div className="w-full max-w-lg bg-slate-900 border-2 border-blue-500 rounded-2xl shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-blue-400" />
            <span className="font-bold text-sm text-white">Chỉnh sửa: {selectedPiece.label}</span>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-mono uppercase text-slate-400 block mb-1">
              {isIconPiece ? 'Tên Nhãn Hiển Thị (VD: Electron, Nguyên tử, Năng lượng)' : 'Nội dung chính'}
            </label>
            {editPrimary.includes('\n') || editPrimary.length > 80 ? (
              <textarea
                rows={4}
                value={editPrimary}
                onChange={(e) => setEditPrimary(e.target.value)}
                autoFocus
                className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden"
              />
            ) : (
              <input
                type="text"
                value={editPrimary}
                onChange={(e) => setEditPrimary(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSave();
                  if (e.key === 'Escape') onClose();
                }}
                autoFocus
                className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden"
              />
            )}
          </div>

          {selectedPiece.subTextValue !== undefined && (
            <div>
              <label className="text-[11px] font-mono uppercase text-slate-400 block mb-1">
                {isIconPiece
                  ? 'Mã Biểu Tượng 3D (Icon Name)'
                  : 'Nội dung phụ / Công thức / Ghi chú (mỗi dòng 1 ý nếu là danh sách)'}
              </label>
              {isIconPiece ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editSecondary}
                    onChange={(e) => setEditSecondary(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2 text-xs text-white outline-hidden font-mono"
                  />
                  <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto p-1.5 bg-slate-950/80 rounded-xl border border-slate-800">
                    {STEM_ICON_PRESETS.map((ic) => (
                      <button
                        key={ic.id}
                        type="button"
                        onClick={() => setEditSecondary(ic.id)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-medium cursor-pointer transition-colors ${
                          editSecondary === ic.id
                            ? 'bg-blue-600 text-white font-bold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {ic.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <textarea
                  rows={3}
                  value={editSecondary}
                  onChange={(e) => setEditSecondary(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-2.5 text-sm text-white outline-hidden font-mono"
                />
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSave}
            className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-500/30"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Lưu Thay Đổi</span>
          </button>
        </div>
      </div>
    </div>
  );
};
