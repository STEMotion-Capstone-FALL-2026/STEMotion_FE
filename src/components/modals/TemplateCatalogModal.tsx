import { useDialog } from '../../hooks/useDialog';
import React, { useState } from 'react';
import { Library, X, Plus, Loader2, AlertTriangle, RefreshCw, Inbox } from 'lucide-react';
import { useActiveTemplates } from '../../hooks/useActiveTemplates';
import { formatTemplateDisplayName, getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import type { ResolvedTemplateItem } from '../../lib/templateCatalog';

interface TemplateCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: ResolvedTemplateItem) => void;
}

export const TemplateCatalogModal: React.FC<TemplateCatalogModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
}) => {
  const [templateCatalogFilter, setTemplateCatalogFilter] = useState<
    'ALL' | 'Math' | 'Physics' | 'Chemistry' | 'Biology' | 'ComputerScience'
  >('ALL');
  const { templates, loading, error, reload } = useActiveTemplates(isOpen);

  const dialog = useDialog(isOpen, 'Kho mẫu phân cảnh', onClose, false);

  if (!isOpen) return null;

  const filteredTemplates = templates.filter(
    (tpl) =>
      templateCatalogFilter === 'ALL' ||
      tpl.category === templateCatalogFilter ||
      tpl.recommendedSubjects.includes(templateCatalogFilter)
  );

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
      <div
        ref={dialog}
        className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-100 pb-3 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <Library className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>Kho Template Phân Cảnh STEMotion 4.0</span>
                {!loading && !error && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-mono font-bold">
                    {templates.length} Mẫu đang bật
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                Danh mục mẫu hoạt họa đang được Admin kích hoạt trên hệ thống — mỗi mẫu giữ cấu hình mặc định riêng
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng kho mẫu"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 border-b border-slate-100">
          {[
            { id: 'ALL', label: `Tất Cả (${templates.length})` },
            { id: 'Math', label: 'Toán Học' },
            { id: 'Physics', label: 'Vật Lý' },
            { id: 'Chemistry', label: 'Hóa Học' },
            { id: 'Biology', label: 'Sinh Học' },
            { id: 'ComputerScience', label: 'Tin Học' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTemplateCatalogFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
                templateCatalogFilter === tab.id
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body: Loading / Error / Empty / Active BE Templates */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-[220px]">
          {loading ? (
            <div role="status" className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <span>Đang tải danh mục mẫu phân cảnh từ máy chủ…</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="py-12 px-6 flex flex-col items-center justify-center text-center gap-3 bg-rose-50/70 border border-rose-200 rounded-xl"
            >
              <AlertTriangle className="w-7 h-7 text-rose-500" />
              <div className="space-y-1">
                <p className="font-bold text-rose-900">Không tải được danh mục mẫu phân cảnh</p>
                <p className="text-rose-700">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => void reload()}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : templates.length === 0 ? (
            <div className="py-14 px-6 flex flex-col items-center justify-center text-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl">
              <Inbox className="w-7 h-7 text-slate-400" />
              <p className="font-bold text-slate-700">Chưa có mẫu phân cảnh nào đang được bật</p>
              <p className="text-slate-500 max-w-md">
                Admin hiện chưa kích hoạt mẫu nào trong danh mục. Vui lòng bật ít nhất một mẫu ở trang Quản trị (Admin Portal) rồi tải lại.
              </p>
              <button
                type="button"
                onClick={() => void reload()}
                className="mt-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tải lại danh mục</span>
              </button>
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="py-14 px-6 text-center text-slate-500 bg-slate-50 border border-slate-200 rounded-xl">
              Không có mẫu nào đang bật cho môn học đã chọn.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  data-template-id={tpl.id}
                  className="border border-slate-200 rounded-xl p-3.5 hover:border-brand-500 hover:shadow-md transition-all flex flex-col justify-between group bg-white"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border truncate ${tpl.bgBadge}`}
                        title={tpl.sceneType}
                      >
                        {getSceneTypeLabel(tpl.sceneType)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">{tpl.durationLabel}</span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-xs group-hover:text-brand-600 transition-colors">
                      {formatTemplateDisplayName(tpl.name, tpl.sceneType)}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400 font-semibold truncate">
                      {tpl.subjectLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl);
                        onClose();
                      }}
                      className="px-3 py-1 bg-brand-50 group-hover:bg-brand-600 group-hover:text-white text-brand-700 font-bold rounded-lg transition-all text-xs flex items-center gap-1 shadow-2xs shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Chèn Vào Video</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center pt-3 border-t border-slate-100 text-[11px] text-slate-500 shrink-0 font-mono">
          <span>Danh mục đồng bộ trực tiếp từ Admin Template Registry</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-lg cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
