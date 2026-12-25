import React from 'react';
import { Pencil } from 'lucide-react';
import type { AdminPortalState } from './useAdminPortal';
import { parseTemplateSlots, validateTemplateDraft } from '../../../lib/templateCatalog';
import { formatTemplateDisplayName } from '../../../lib/sceneTypeLabels';
import { Dialog } from '../../ui/Dialog';
import { TemplateForm, type TemplateDraft } from './TemplateForm';

export const templateErrors = (draft: Pick<TemplateDraft, 'name' | 'previewUrl' | 'propsSchema' | 'slots'>) => {
  const parsed = parseTemplateSlots(draft.slots);
  return validateTemplateDraft({ name: draft.name, previewUrl: draft.previewUrl, propsSchema: draft.propsSchema, defaultProps: parsed.defaultProps, description: parsed.description }).errors;
};

export const EditTemplateModal: React.FC<{ portal: AdminPortalState }> = ({ portal }) => {
  const { editingTemplate, setEditingTemplate, handleUpdateTemplateSubmit, actions } = portal;
  if (!editingTemplate) return null;

  const draft: TemplateDraft = {
    name: editingTemplate.name,
    category: editingTemplate.category,
    previewUrl: editingTemplate.previewUrl || '',
    propsSchema: editingTemplate.propsSchema || '',
    defaultVisualTheme: editingTemplate.defaultVisualTheme || '',
    recommendedSubjects: editingTemplate.recommendedSubjects || [],
    slots: editingTemplate.slots || '',
  };
  const errors = templateErrors(draft);
  const close = () => setEditingTemplate(null);
  return (
    <Dialog title={`Sửa mẫu cảnh "${formatTemplateDisplayName(editingTemplate.name)}"`} label="Sửa mẫu cảnh" icon={Pencil} size="full" onClose={close} busy={actions.pending} onSubmit={handleUpdateTemplateSubmit}
      description="Thay đổi chỉ áp dụng cho cảnh tạo sau này. Các cảnh đã có giữ nguyên."
      footer={<>
        {errors.length > 0 && <p className="mr-auto min-w-0 flex-1 text-[13px] text-rose-700">{errors[0]}</p>}
        <button type="button" onClick={close} className="btn btn-secondary">Hủy</button>
        <button type="submit" disabled={errors.length > 0} className="btn btn-primary">Lưu thay đổi</button>
      </>}>
      <TemplateForm draft={draft} errors={errors} onChange={(patch) => setEditingTemplate({ ...editingTemplate, ...patch })} />
    </Dialog>
  );
};
