import React from 'react';
import {
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Edit3,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { TablePagination } from './TablePagination';
import { ADMIN_VISUAL_THEME_OPTIONS, SUBJECT_LABELS, SCENE_TYPE_OPTIONS } from './adminConstants';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { formatTemplateDisplayName, getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import type { AdminPortalState } from './useAdminPortal';
import { EditTemplateModal } from './EditTemplateModal';
import { TemplateConfigEditor } from './TemplateConfigEditor';
import { parseTemplateSlots, validateTemplateDraft } from '../../../lib/templateCatalog';

export const AdminTemplatesTab: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const {
    templates,
    loadingTemplates,
    templateSubjectFilter,
    setTemplateSubjectFilter,
    showNewTemplateForm,
    setShowNewTemplateForm,
    newTemplate,
    setNewTemplate,
    setEditingTemplate,
    templateSortField,
    templateSortOrder,
    templatePage,
    setTemplatePage,
    templatePageSize,
    setTemplatePageSize,
    filteredTemplates,
    sortedTemplates,
    totalTemplatePages,
    paginatedTemplates,
    handleTemplateSort,
    handleToggleTemplateActive,
    handleCreateTemplate,
    handleDeleteTemplate,
  } = portal;

  return (
    <div className="space-y-6">
      {/* Subject Balance Overview Cards (Review 1 requirement) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'] as const).map(
          (subj) => {
            const meta = SUBJECT_LABELS[subj];
            const count = templates.filter((t) => t.category === subj).length;
            const activeCount = templates.filter(
              (t) => t.category === subj && t.isActive
            ).length;
            return (
              <button
                key={subj}
                onClick={() =>
                  setTemplateSubjectFilter((prev) => (prev === subj ? 'ALL' : subj))
                }
                className={`text-left p-4 rounded-xl border transition ${
                  templateSubjectFilter === subj
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div
                  className={`text-xs font-mono font-bold ${
                    templateSubjectFilter === subj ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {meta.pillar}
                </div>
                <div className="text-[15px] font-extrabold mt-0.5">{meta.label}</div>
                <div
                  className={`text-[13px] mt-2 font-semibold ${
                    templateSubjectFilter === subj ? 'text-emerald-300' : 'text-slate-600'
                  }`}
                >
                  {activeCount}/{count} mẫu đang bật
                </div>
              </button>
            );
          }
        )}
      </div>

      {/* Template Registry Header & Add Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900">
              Danh Mục Mẫu Hoạt Họa Remotion STEM
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Quản lý metadata, cấu hình schema JSON và trạng thái kích hoạt của các mẫu phân cảnh đồ họa Remotion STEM.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {templateSubjectFilter !== 'ALL' && (
              <button
                onClick={() => { setTemplateSubjectFilter('ALL'); setTemplatePage(1); }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-[13px] font-bold"
              >
                Hiển thị tất cả môn ({templates.length})
              </button>
            )}
            <button
              onClick={() => setShowNewTemplateForm((v) => !v)}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-[13px] font-bold flex items-center gap-1.5"
            >
              <Plus className="w-[18px] h-[18px]" />
              <span>Đăng ký Mẫu Template mới</span>
            </button>
          </div>
        </div>

        {showNewTemplateForm && (
          <form
            onSubmit={handleCreateTemplate}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 text-[13px]"
          >
            {/* Preset Buttons for Non-Technical Users */}
            <div className="md:col-span-4 p-3 bg-brand-50/80 border border-brand-100 rounded-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 font-bold text-brand-900 text-[13px]">
                  <Sparkles className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>Mẫu Cấu Hình Nhanh (Dành cho người không biết lập trình):</span>
                </div>
                <span className="text-xs text-brand-600 font-medium">
                  Bấm 1 chạm để tự động điền JSON chuẩn
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: '🎨 Thiết kế Tự do (Canva Mode)',
                    type: 'COMPOSED',
                    name: 'Bố cục Lắp ghép Khối STEM Tự do',
                  },
                  {
                    label: '📐 Toán học (Công thức & Đồ thị)',
                    type: 'MATH_FORMULA',
                    name: 'Công thức & Đồ thị Toán học Động',
                  },
                  {
                    label: '⚛️ Vật Lý (Quang học / Mạch điện)',
                    type: 'DIAGRAM_EXPLAINER',
                    name: 'Mô phỏng Hiện tượng Vật Lý',
                  },
                  {
                    label: '🧪 Hóa Học (Phản ứng & Nhiệt kế)',
                    type: 'CHEMICAL_REACTION',
                    name: 'Phản ứng & Phương trình Hóa học',
                  },
                  {
                    label: '🎯 Trắc nghiệm Kahoot Tương tác',
                    type: 'STEM_QUIZ',
                    name: 'Thử thách Trắc nghiệm 4 Ô Màu',
                  },
                  {
                    label: '🔄 Chu trình Kỹ thuật / Sinh học',
                    type: 'PROCESS_TIMELINE',
                    name: 'Chu trình Thiết kế Kỹ thuật STEM',
                  },
                  {
                    label: '💻 Tin Học (Mã nguồn & Bộ nhớ)',
                    type: 'ALGORITHM_WALKTHROUGH',
                    name: 'Minh họa Thuật toán Tin học',
                  },
                ].map((preset) => {
                  const opt =
                    SCENE_TYPE_OPTIONS.find((o) => o.value === preset.type) || SCENE_TYPE_OPTIONS[0];
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setNewTemplate({
                          ...newTemplate,
                          name: preset.name,
                          category: opt.category,
                          previewUrl: opt.value,
                          propsSchema: opt.defaultSchema,
                          defaultVisualTheme: opt.theme,
                          recommendedSubjects: opt.recommended,
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-brand-100 text-brand-800 border border-brand-200 text-[13px] font-bold shadow-2xs transition cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">
                Tên Mẫu Hoạt Họa (Template Name)
              </label>
              <input
                required
                placeholder="VD: Mô phỏng Quang hợp tế bào thực vật..."
                value={newTemplate.name}
                onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Môn STEM Chính</label>
              <select
                value={newTemplate.category}
                onChange={(e) =>
                  setNewTemplate({ ...newTemplate, category: e.target.value })
                }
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
              <label className="font-bold text-slate-700 block mb-1">
                Loại Phân Cảnh (SceneType)
              </label>
              <select
                value={newTemplate.previewUrl}
                onChange={(e) => {
                  const selectedVal = e.target.value;
                  const matched = SCENE_TYPE_OPTIONS.find((opt) => opt.value === selectedVal);
                  setNewTemplate({
                    ...newTemplate,
                    previewUrl: selectedVal,
                    propsSchema: matched ? matched.defaultSchema : newTemplate.propsSchema,
                    category: matched ? matched.category : newTemplate.category,
                    defaultVisualTheme: matched?.theme || newTemplate.defaultVisualTheme,
                    recommendedSubjects: matched?.recommended || newTemplate.recommendedSubjects,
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
            <div className="md:col-span-3">
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700">
                  Cấu trúc Dữ liệu AI (Props Schema JSON)
                </label>
                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Tự động sinh theo phân cảnh
                </span>
              </div>
              <input
                value={newTemplate.propsSchema}
                onChange={(e) =>
                  setNewTemplate({ ...newTemplate, propsSchema: e.target.value })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-mono text-[13px]"
                title="Nếu không rành lập trình, bạn chỉ cần giữ nguyên giá trị tự sinh này."
              />
              <p className="text-xs text-slate-400 mt-1">
                💡 <b>Dành cho người không biết code:</b> Hệ thống đã tự động điền cấu trúc chuẩn. Bạn không cần chỉnh sửa gì thêm!
              </p>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Theme Mặc Định</label>
              <select
                value={newTemplate.defaultVisualTheme}
                onChange={(e) =>
                  setNewTemplate({ ...newTemplate, defaultVisualTheme: e.target.value })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold"
              >
                {ADMIN_VISUAL_THEME_OPTIONS.map((th) => (
                  <option key={th.value || 'none'} value={th.value}>
                    {th.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="font-bold text-slate-700 block mb-1">
                Môn Khuyến Nghị (recommendedSubjects)
              </label>
              <div className="flex flex-wrap gap-4 pt-1">
                {['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'].map((subj) => {
                  const checked = newTemplate.recommendedSubjects.includes(subj);
                  return (
                    <label key={subj} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...newTemplate.recommendedSubjects, subj]
                            : newTemplate.recommendedSubjects.filter((s) => s !== subj);
                          setNewTemplate({ ...newTemplate, recommendedSubjects: next });
                        }}
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span>{formatSubjectByGrade(subj)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-4">
              <TemplateConfigEditor
                name={newTemplate.name}
                category={newTemplate.category}
                sceneType={newTemplate.previewUrl}
                defaultVisualTheme={newTemplate.defaultVisualTheme}
                propsSchema={newTemplate.propsSchema}
                slots={newTemplate.slots}
                onChangeSlots={(slots) => setNewTemplate({ ...newTemplate, slots })}
                validationErrors={(() => {
                  const parsed = parseTemplateSlots(newTemplate.slots);
                  return validateTemplateDraft({
                    name: newTemplate.name || 'Mẫu mới',
                    previewUrl: newTemplate.previewUrl,
                    propsSchema: newTemplate.propsSchema,
                    defaultProps: parsed.defaultProps,
                    description: parsed.description,
                  }).errors;
                })()}
              />
            </div>
            <div className="flex items-end justify-end gap-2 md:col-span-4">
              <button
                type="button"
                onClick={() => setShowNewTemplateForm(false)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={(() => {
                  const parsed = parseTemplateSlots(newTemplate.slots);
                  return !validateTemplateDraft({
                    name: newTemplate.name,
                    previewUrl: newTemplate.previewUrl,
                    propsSchema: newTemplate.propsSchema,
                    defaultProps: parsed.defaultProps,
                    description: parsed.description,
                  }).valid;
                })()}
                className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Lưu Template
              </button>
            </div>
          </form>
        )}
        <EditTemplateModal portal={portal} />
              {loadingTemplates ? (
                <p className="text-[13px] text-slate-400 py-6">Đang tải danh mục Remotion Templates...</p>
              ) : filteredTemplates.length === 0 ? (
                <p className="text-[13px] text-slate-400 py-6">Chưa có mẫu hoạt họa nào trong danh mục này.</p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="py-2.5 pr-4">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('name')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Tên Mẫu Remotion Template</span>
                              {templateSortField === 'name' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                                ) : (
                                  <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('category')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Môn & Trụ Cột STEM</span>
                              {templateSortField === 'category' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                                ) : (
                                  <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('previewUrl')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Composition Binding</span>
                              {templateSortField === 'previewUrl' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                                ) : (
                                  <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 px-3">Props Schema</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleTemplateSort('isActive')}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 focus:outline-none cursor-pointer"
                            >
                              <span>Trạng thái</span>
                              {templateSortField === 'isActive' ? (
                                templateSortOrder === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-brand-600" />
                                ) : (
                                  <ArrowDown className="w-3.5 h-3.5 text-brand-600" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 hover:text-slate-500" />
                              )}
                            </button>
                          </th>
                          <th className="py-2.5 pl-3 text-right whitespace-nowrap">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                      {paginatedTemplates.map((tpl) => {
                        const subjMeta =
                          SUBJECT_LABELS[tpl.category] || SUBJECT_LABELS.Physics;
                        return (
                          <tr key={tpl.id} className="hover:bg-slate-50/80">
                            <td className="py-3.5 pr-4 font-bold text-slate-900">
                              <div title={tpl.name}>{formatTemplateDisplayName(tpl.name, tpl.previewUrl)}</div>
                              <div className="flex flex-wrap gap-1 mt-1 font-normal">
                                {tpl.defaultVisualTheme && (
                                  <span className="px-1.5 py-0.2 rounded bg-brand-50 text-brand-700 text-xs font-mono border border-brand-200">
                                    Theme: {tpl.defaultVisualTheme}
                                  </span>
                                )}
                                {tpl.recommendedSubjects && tpl.recommendedSubjects.length > 0 && (
                                  <span className="px-1.5 py-0.2 rounded bg-brand-50 text-brand-700 text-xs font-medium border border-brand-200">
                                    Môn: {tpl.recommendedSubjects.map((s) => formatSubjectByGrade(s)).join(', ')}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${subjMeta.badgeClass}`}
                              >
                                {subjMeta.label} • {subjMeta.pillar}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-[13px] text-brand-700 font-bold">
                              <div>{getSceneTypeLabel(tpl.previewUrl || 'ILLUSTRATED_EXPLAINER')}</div>
                              <div className="text-xs font-mono text-slate-400 font-normal">
                                {tpl.previewUrl || 'ILLUSTRATED_EXPLAINER'}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono text-xs text-slate-500 max-w-xs truncate">
                              {tpl.propsSchema || '{}'}
                            </td>
                            <td className="py-3.5 px-3">
                              <button
                                onClick={() => void handleToggleTemplateActive(tpl)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                                  tpl.isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-300'
                                }`}
                              >
                                {tpl.isActive ? (
                                  <>
                                    <ToggleRight className="w-4 h-4 text-emerald-600" />
                                    <span>ACTIVE</span>
                                  </>
                                ) : (
                                  <>
                                    <ToggleLeft className="w-4 h-4 text-slate-400" />
                                    <span>INACTIVE</span>
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="py-3.5 pl-3 text-right">
                              <button
                                onClick={() => setEditingTemplate(tpl)}
                                className="p-1.5 text-slate-400 hover:text-brand-600 rounded-lg hover:bg-brand-50 transition mr-1"
                                title="Sửa mẫu hoạt họa"
                              >
                                <Edit3 className="w-[18px] h-[18px]" />
                              </button>
                              <button
                                onClick={() => void handleDeleteTemplate(tpl)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                                title="Xóa mẫu hoạt họa"
                              >
                                <Trash2 className="w-[18px] h-[18px]" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={templatePage}
                  totalPages={totalTemplatePages}
                  totalItems={sortedTemplates.length}
                  pageSize={templatePageSize}
                  onPageChange={setTemplatePage}
                  onPageSizeChange={setTemplatePageSize}
                  pageSizeOptions={[5, 8, 15, 30]}
                />
              </>
            )}
          </div>
        </div>
  );
};
