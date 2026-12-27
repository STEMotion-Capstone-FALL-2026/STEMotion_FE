import React, { useState } from 'react';
import { Library, Plus } from 'lucide-react';
import { useActiveTemplates } from '../../hooks/useActiveTemplates';
import { formatTemplateDisplayName, getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import type { ResolvedTemplateItem } from '../../lib/templateCatalog';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Empty, Loading } from '../ui/States';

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

  if (!isOpen) return null;

  const filteredTemplates = templates.filter(
    (tpl) =>
      templateCatalogFilter === 'ALL' ||
      tpl.category === templateCatalogFilter ||
      tpl.recommendedSubjects.includes(templateCatalogFilter)
  );

  const reloadButton = <button type="button" onClick={() => void reload()} className="btn btn-secondary btn-sm">Thử lại</button>;

  return (
    <Dialog title="Kho mẫu phân cảnh" icon={Library} size="xl" onClose={onClose} closeLabel="Đóng kho mẫu"
      description="Các mẫu Quản trị viên đang bật. Chèn xong bạn sửa được nội dung của cảnh."
      toolbar={
        <div className="tabs" role="group" aria-label="Lọc theo môn">
          {([['ALL', 'Tất cả'], ['Math', 'Toán học'], ['Physics', 'KHTN / Khoa học / Vật lí'], ['Chemistry', 'Hóa học'], ['Biology', 'Sinh học'], ['ComputerScience', 'Tin học & Công nghệ']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={templateCatalogFilter === id} onClick={() => setTemplateCatalogFilter(id)} className="tab">{label}</button>
          ))}
        </div>
      }>
      {loading ? <Loading what="kho mẫu phân cảnh" className="py-16" />
        : error ? <Notice tone="error" title="Không tải được kho mẫu phân cảnh." action={reloadButton}>{error}</Notice>
        : templates.length === 0 ? <Empty title="Chưa có mẫu phân cảnh nào đang được bật" action={reloadButton}>Hãy nhờ Quản trị viên bật mẫu rồi tải lại.</Empty>
        : filteredTemplates.length === 0 ? <Empty title="Chưa có mẫu nào đang bật cho môn này." />
        : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredTemplates.map((tpl) => (
              <div key={tpl.id} data-template-id={tpl.id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-brand-400">
                <p className="flex items-start justify-between gap-2 text-[13px] text-slate-600">
                  <span>{getSceneTypeLabel(tpl.sceneType)}</span>
                  <span className="shrink-0">{tpl.durationLabel}</span>
                </p>
                <h3 className="mt-1 font-semibold text-slate-900">{formatTemplateDisplayName(tpl.name, tpl.sceneType)}</h3>
                <p className="mt-1 flex-1 leading-relaxed text-slate-700">{tpl.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="min-w-0 text-[13px] text-slate-600">{tpl.subjectLabel}</span>
                  <button type="button" onClick={() => { onSelectTemplate(tpl); onClose(); }} className="btn btn-secondary btn-sm">
                    <Plus aria-hidden="true" className="h-4 w-4" /> Chèn vào video
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
    </Dialog>
  );
};
