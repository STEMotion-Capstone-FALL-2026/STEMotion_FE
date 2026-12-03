import React from 'react';
import { Edit3, X } from 'lucide-react';
import { SCENE_TYPE_OPTIONS } from './adminConstants';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import type { AdminPortalState } from './useAdminPortal';
import { TemplateConfigEditor } from './TemplateConfigEditor';
import { parseTemplateSlots, validateTemplateDraft } from '../../../lib/templateCatalog';

export const EditTemplateModal: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { editingTemplate, setEditingTemplate, editDialog, handleUpdateTemplateSubmit } = portal;
  if (!editingTemplate) return null;

  const parsedSlots = parseTemplateSlots(editingTemplate.slots);
  const validation = validateTemplateDraft({
    name: editingTemplate.name,
    previewUrl: editingTemplate.previewUrl || '',
    propsSchema: editingTemplate.propsSchema,
    defaultProps: parsedSlots.defaultProps,
    description: parsedSlots.description,
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div ref={editDialog} className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Sửa Mẫu Remotion Template</h2>
          </div>
          <button
            onClick={() => setEditingTemplate(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleUpdateTemplateSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tên Mẫu</label>
            <input
              required
              value={editingTemplate.name}
              onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Môn STEM Chính</label>
              <select
                value={editingTemplate.category}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, category: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
              >
                <option value="Physics">Vật lí</option>
                <option value="Chemistry">Hóa học</option>
                <option value="Biology">Sinh học</option>
                <option value="ComputerScience">Tin học</option>
                <option value="Math">Toán học</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Theme Mặc Định</label>
              <select
                value={editingTemplate.defaultVisualTheme || ''}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, defaultVisualTheme: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
              >
                <option value="">(Không gán theme)</option>
                <option value="default">Hiện đại (Indigo)</option>
                <option value="cyber">Dark Cyber (Tin / Lý)</option>
                <option value="emerald">Nature Lab (Sinh / Hóa)</option>
                <option value="sunset">Sáng tạo (Sunset)</option>
                <option value="academic">Học thuật (Toán)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Loại Phân Cảnh (SceneType)</label>
            <select
              value={editingTemplate.previewUrl || ''}
              onChange={(e) => {
                const selectedVal = e.target.value;
                const matched = SCENE_TYPE_OPTIONS.find((opt) => opt.value === selectedVal);
                setEditingTemplate({
                  ...editingTemplate,
                  previewUrl: selectedVal,
                  propsSchema: matched ? matched.defaultSchema : editingTemplate.propsSchema,
                  category: matched ? matched.category : editingTemplate.category,
                  defaultVisualTheme: matched?.theme || editingTemplate.defaultVisualTheme,
                });
              }}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
            >
              {SCENE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">Props Schema (JSON Metadata)</label>
              <span className="text-[10px] text-slate-400">Tùy biến tham số AI sinh</span>
            </div>
            <input
              value={editingTemplate.propsSchema || ''}
              onChange={(e) => setEditingTemplate({ ...editingTemplate, propsSchema: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Môn Khuyến Nghị (recommendedSubjects)
            </label>
            <div className="flex flex-wrap gap-4 pt-1">
              {['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'].map((subj) => {
                const cur = editingTemplate.recommendedSubjects || [];
                const checked = cur.includes(subj);
                return (
                  <label key={subj} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...cur, subj]
                          : cur.filter((s) => s !== subj);
                        setEditingTemplate({ ...editingTemplate, recommendedSubjects: next });
                      }}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>{formatSubjectByGrade(subj)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <TemplateConfigEditor
            name={editingTemplate.name}
            category={editingTemplate.category}
            sceneType={editingTemplate.previewUrl || ''}
            defaultVisualTheme={editingTemplate.defaultVisualTheme}
            propsSchema={editingTemplate.propsSchema || ''}
            slots={editingTemplate.slots}
            onChangeSlots={(slots) => setEditingTemplate({ ...editingTemplate, slots })}
            validationErrors={validation.errors}
          />

          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            Thay đổi tên, cấu hình hoặc trạng thái bật/tắt chỉ áp dụng cho các cảnh tạo mới sau này. Các dự án và phân cảnh đã lưu trước đó vẫn giữ nguyên cấu hình của chúng.
          </p>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingTemplate(null)}
              className="px-4 py-2 border border-slate-300 text-slate-600 font-bold rounded-xl cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!validation.valid}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Lưu Thay Đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
