import React from 'react';
import { Edit3, Layers, Plus, Trash2 } from 'lucide-react';
import { TablePagination } from './TablePagination';
import { ADMIN_VISUAL_THEME_OPTIONS, SCENE_TYPE_OPTIONS } from './adminConstants';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { formatTemplateDisplayName, getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import type { AdminPortalState } from './useAdminPortal';
import { EditTemplateModal, templateErrors } from './EditTemplateModal';
import { TemplateForm } from './TemplateForm';
import { Dialog } from '../../ui/Dialog';
import { SortHeader } from '../../ui/SortHeader';
import { Empty, Loading } from '../../ui/States';

const SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'] as const;

/** Starting points: one click fills the form. */
const STARTERS = [
  { label: 'Tự lắp ghép', type: 'COMPOSED', name: 'Cảnh tự lắp từ các khối' },
  { label: 'Toán học', type: 'MATH_FORMULA', name: 'Công thức và đồ thị' },
  { label: 'Vật lí', type: 'DIAGRAM_EXPLAINER', name: 'Mô phỏng hiện tượng vật lí' },
  { label: 'Hóa học', type: 'CHEMICAL_REACTION', name: 'Phản ứng và phương trình hóa học' },
  { label: 'Trắc nghiệm', type: 'STEM_QUIZ', name: 'Trắc nghiệm bốn ô màu' },
  { label: 'Quy trình', type: 'PROCESS_TIMELINE', name: 'Quy trình thiết kế kỹ thuật' },
  { label: 'Tin học', type: 'ALGORITHM_WALKTHROUGH', name: 'Minh họa thuật toán' },
];

export const AdminTemplatesTab: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    actions, templates, loadingTemplates, templateSubjectFilter, setTemplateSubjectFilter, showNewTemplateForm, setShowNewTemplateForm, newTemplate, setNewTemplate, setEditingTemplate,
    templateSortField, templateSortOrder, templatePage, setTemplatePage, templatePageSize, setTemplatePageSize, filteredTemplates, sortedTemplates, totalTemplatePages, paginatedTemplates,
    handleTemplateSort, handleToggleTemplateActive, handleCreateTemplate, handleDeleteTemplate,
  } = portal;
  const sort = (field: Parameters<typeof handleTemplateSort>[0], label: string) => (
    <SortHeader active={templateSortField === field} order={templateSortOrder} onSort={() => handleTemplateSort(field)}>{label}</SortHeader>
  );
  const show = (subject: typeof templateSubjectFilter) => { setTemplateSubjectFilter(subject); setTemplatePage(1); };
  const errors = showNewTemplateForm ? templateErrors(newTemplate) : [];
  const closeNew = () => setShowNewTemplateForm(false);

  return (
    <section aria-labelledby="templates-title" className="card space-y-4 text-sm text-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="templates-title" className="heading-section">Kho mẫu cảnh</h2>
          <p className="text-slate-600">Các mẫu đang bật là mẫu Writer và Producer chọn được.</p>
        </div>
        <button type="button" onClick={() => setShowNewTemplateForm(true)} className="btn btn-primary"><Plus aria-hidden="true" className="h-4 w-4" /> Thêm mẫu cảnh</button>
      </div>

      <div className="tabs" role="group" aria-label="Lọc theo môn">
        <button type="button" aria-pressed={templateSubjectFilter === 'ALL'} onClick={() => show('ALL')} className="tab">Tất cả</button>
        {SUBJECTS.map((subject) => {
          const own = templates.filter((t) => t.category === subject);
          return (
            <button key={subject} type="button" aria-pressed={templateSubjectFilter === subject} onClick={() => show(subject)} className="tab" title={`${own.filter((t) => t.isActive).length} trong ${own.length} mẫu đang bật`}>
              {formatSubjectByGrade(subject)} <span className="font-normal tabular-nums">{own.filter((t) => t.isActive).length}/{own.length}</span>
            </button>
          );
        })}
      </div>

      {loadingTemplates ? <Loading what="kho mẫu cảnh" />
        : filteredTemplates.length === 0 ? <Empty title={templateSubjectFilter === 'ALL' ? 'Chưa có mẫu cảnh nào.' : 'Môn này chưa có mẫu cảnh nào.'} />
        : <>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr>{sort('name', 'Tên mẫu')}{sort('category', 'Môn chính')}{sort('previewUrl', 'Loại cảnh')}<th>Phong cách</th>{sort('isActive', 'Trạng thái')}<th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {paginatedTemplates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td>
                      <span className="font-semibold text-slate-900" title={tpl.name}>{formatTemplateDisplayName(tpl.name, tpl.previewUrl)}</span>
                      {(tpl.recommendedSubjects?.length ?? 0) > 0 && <span className="block text-[13px] text-slate-600">Hợp với {tpl.recommendedSubjects!.map((s) => formatSubjectByGrade(s)).join(', ')}</span>}
                    </td>
                    <td className="whitespace-nowrap">{formatSubjectByGrade(tpl.category)}</td>
                    <td className="whitespace-nowrap">{getSceneTypeLabel(tpl.previewUrl || 'ILLUSTRATED_EXPLAINER')}</td>
                    <td>{ADMIN_VISUAL_THEME_OPTIONS.find((o) => o.value === (tpl.defaultVisualTheme || ''))?.label ?? tpl.defaultVisualTheme}</td>
                    <td>
                      <label className="check-row whitespace-nowrap" title={tpl.isActive ? 'Bỏ tích để ẩn khỏi kho mẫu' : 'Tích để hiện trong kho mẫu'}>
                        <input type="checkbox" className="check" checked={tpl.isActive} onChange={() => void handleToggleTemplateActive(tpl)} /> {tpl.isActive ? 'Đang bật' : 'Đang tắt'}
                      </label>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => setEditingTemplate(tpl)} className="btn btn-secondary btn-sm"><Edit3 aria-hidden="true" className="h-4 w-4" /> Sửa</button>
                        <button type="button" onClick={() => void handleDeleteTemplate(tpl)} aria-label={`Xóa mẫu "${formatTemplateDisplayName(tpl.name, tpl.previewUrl)}"`} title="Xóa mẫu" className="btn btn-ghost btn-sm btn-icon !text-rose-700"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination currentPage={templatePage} totalPages={totalTemplatePages} totalItems={sortedTemplates.length} pageSize={templatePageSize} onPageChange={setTemplatePage} onPageSizeChange={setTemplatePageSize} pageSizeOptions={[5, 8, 15, 30]} />
        </>}

      {showNewTemplateForm && (
        <Dialog title="Thêm mẫu cảnh" icon={Layers} size="full" onClose={closeNew} busy={actions.pending} onSubmit={handleCreateTemplate}
          footer={<>
            {newTemplate.name && errors.length > 0 && <p className="mr-auto min-w-0 flex-1 text-[13px] text-rose-700">{errors[0]}</p>}
            {!newTemplate.name && <p className="mr-auto text-[13px] text-slate-700">Còn thiếu: tên mẫu.</p>}
            <button type="button" onClick={closeNew} className="btn btn-secondary">Hủy</button>
            <button type="submit" disabled={errors.length > 0} className="btn btn-primary">Lưu mẫu</button>
          </>}>
          <div>
            <p className="field-label">Điền sẵn theo</p>
            <div className="flex flex-wrap gap-1.5">
              {STARTERS.map((starter) => (
                <button key={starter.type} type="button" className="choice" aria-pressed={newTemplate.previewUrl === starter.type && newTemplate.name === starter.name} onClick={() => {
                  const opt = SCENE_TYPE_OPTIONS.find((o) => o.value === starter.type) || SCENE_TYPE_OPTIONS[0];
                  setNewTemplate({ ...newTemplate, name: starter.name, category: opt.category, previewUrl: opt.value, propsSchema: opt.defaultSchema, defaultVisualTheme: opt.theme, recommendedSubjects: opt.recommended });
                }}>{starter.label}</button>
              ))}
            </div>
          </div>
          <TemplateForm draft={newTemplate} errors={newTemplate.name ? errors : []} onChange={(patch) => {
            const matched = patch.previewUrl ? SCENE_TYPE_OPTIONS.find((o) => o.value === patch.previewUrl) : undefined;
            setNewTemplate({ ...newTemplate, ...patch, ...(matched && { recommendedSubjects: matched.recommended }) });
          }} />
        </Dialog>
      )}
      <EditTemplateModal portal={portal} />
    </section>
  );
};
