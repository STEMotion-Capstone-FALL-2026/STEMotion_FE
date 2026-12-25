import React from 'react';
import { ADMIN_VISUAL_THEME_OPTIONS, SCENE_TYPE_OPTIONS } from './adminConstants';
import { formatSubjectByGrade } from '../../../lib/stemCurriculum';
import { Disclosure } from '../../ui/Disclosure';
import { Select } from '../../ui/Select';
import { TemplateConfigEditor } from './TemplateConfigEditor';

export interface TemplateDraft {
  name: string;
  category: string;
  previewUrl: string;
  propsSchema: string;
  defaultVisualTheme: string;
  recommendedSubjects: string[];
  slots: string;
}

const SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'ComputerScience', 'Math'];

/** The fields of a scene template, the same for a new one and for one being changed. */
export const TemplateForm: React.FC<{ draft: TemplateDraft; onChange: (patch: Partial<TemplateDraft>) => void; errors: string[] }> = ({ draft, onChange, errors }) => (
  <>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="field-label field-required">Tên mẫu</span>
        <input required value={draft.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Ví dụ: Quang hợp ở tế bào thực vật" className="field" />
      </label>
      <div>
        <span className="field-label">Loại cảnh</span>
        <Select aria-label="Loại cảnh" value={draft.previewUrl} onChange={(e) => {
          const matched = SCENE_TYPE_OPTIONS.find((opt) => opt.value === e.target.value);
          onChange({
            previewUrl: e.target.value,
            ...(matched && { propsSchema: matched.defaultSchema, category: matched.category, defaultVisualTheme: matched.theme }),
          });
        }}>
          {SCENE_TYPE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </Select>
      </div>
      <div>
        <span className="field-label">Môn chính</span>
        <Select aria-label="Môn chính" value={draft.category} onChange={(e) => onChange({ category: e.target.value })}>
          {SUBJECTS.map((subject) => <option key={subject} value={subject}>{formatSubjectByGrade(subject)}</option>)}
        </Select>
      </div>
      <div>
        <span className="field-label">Phong cách mặc định</span>
        <Select aria-label="Phong cách mặc định" value={draft.defaultVisualTheme} onChange={(e) => onChange({ defaultVisualTheme: e.target.value })}>
          {ADMIN_VISUAL_THEME_OPTIONS.map((th) => <option key={th.value || 'none'} value={th.value}>{th.label}</option>)}
        </Select>
      </div>
    </div>

    <fieldset>
      <legend className="field-label">Môn phù hợp</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {SUBJECTS.map((subject) => (
          <label key={subject} className="check-row">
            <input type="checkbox" className="check" checked={draft.recommendedSubjects.includes(subject)}
              onChange={(e) => onChange({ recommendedSubjects: e.target.checked ? [...draft.recommendedSubjects, subject] : draft.recommendedSubjects.filter((s) => s !== subject) })} />
            {formatSubjectByGrade(subject)}
          </label>
        ))}
      </div>
    </fieldset>

    <TemplateConfigEditor
      name={draft.name}
      category={draft.category}
      sceneType={draft.previewUrl}
      defaultVisualTheme={draft.defaultVisualTheme}
      propsSchema={draft.propsSchema}
      slots={draft.slots}
      onChangeSlots={(slots) => onChange({ slots })}
      validationErrors={errors}
    />

    <Disclosure summary="Cấu trúc dữ liệu cho AI (JSON)" className="border-t border-slate-200 pt-4">
      <input aria-label="Cấu trúc dữ liệu cho AI (JSON)" value={draft.propsSchema} onChange={(e) => onChange({ propsSchema: e.target.value })} className="field mt-2 font-mono text-[13px]" />
      <p className="field-hint">Điền sẵn theo loại cảnh. AI theo cấu trúc này khi tạo nội dung, chỉ sửa khi bạn hiểu định dạng.</p>
    </Disclosure>
  </>
);
