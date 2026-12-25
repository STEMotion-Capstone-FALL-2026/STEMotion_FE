import React from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { FlatAmbience, FlatDetail, FlatLayout, IllustratedExplainerProps, IllustratedIcon } from '../../../types/stem';
import { STEM_ICONS, StemIconGroup, resolveStemIcon } from '../../../remotion/flat/stemIcons';
import { Select } from '../../ui/Select';

const MAX_ICONS = 6;

const AMBIENCE_LABELS: Record<FlatAmbience, string> = {
  space: 'Vũ trụ',
  cell: 'Tế bào',
  lab: 'Phòng thí nghiệm',
  ocean: 'Đại dương',
  lilac: 'Tím pastel (nền sáng)',
  sky: 'Xanh pastel (nền sáng)',
};

const LAYOUT_LABELS: Record<FlatLayout, string> = {
  focus: 'Tâm điểm (1 lớn, các icon quay quanh)',
  row: 'Hàng ngang (quy trình có mũi tên)',
  cluster: 'Lưới (nhóm khái niệm)',
  swarm: 'Đàn hạt (tế bào, quần thể, đám mây electron)',
  exchange: 'Tương tác (bên trao, bên nhận, thứ được trao)',
  zoom: 'Zoom xuyên tỉ lệ (từ vĩ mô vào vi mô)',
};

const DETAIL_LABELS: Record<FlatDetail, string> = {
  minimal: 'Tối giản (khuyên dùng)',
  rich: 'Nhiều chi tiết nền',
};

const GROUP_LABELS: Record<StemIconGroup, string> = {
  physics: 'Vật lý',
  chemistry: 'Hóa học',
  biology: 'Sinh học',
  earth: 'Khoa học Trái Đất',
  math: 'Toán học',
  technology: 'Công nghệ / Tin học',
  engineering: 'Kỹ thuật',
  general: 'Chung',
};

const GROUPS = Object.keys(GROUP_LABELS) as StemIconGroup[];

/** Producer controls for an ILLUSTRATED_EXPLAINER scene. */
export const IllustratedExplainerInspector: React.FC<{
  scene: IllustratedExplainerProps;
  updateSceneProperty: (updater: (s: any) => any) => void;
}> = ({ scene, updateSceneProperty }) => {
  const icons: IllustratedIcon[] = Array.isArray(scene.icons) ? scene.icons : [];
  const minIcons = scene.layout === 'exchange' || scene.layout === 'zoom' ? 2 : 1;

  const changeIcons = (change: (current: IllustratedIcon[]) => IllustratedIcon[]) =>
    updateSceneProperty((s) => s.type === 'ILLUSTRATED_EXPLAINER'
      ? { ...s, icons: change(Array.isArray(s.icons) ? s.icons : []) } : s);

  const updateIcon = (index: number, patch: Partial<IllustratedIcon>) =>
    changeIcons(current => current.map((ic, i) => (i === index ? { ...ic, ...patch } : ic)));

  return (
    <div className="panel !p-3 space-y-2.5">
      <span className="heading-group flex items-center gap-1.5">
        <Sparkles className="w-4 h-4 text-fuchsia-600" />
        <span>Hình minh họa</span>
      </span>

      <div>
        <span className="field-label field-label-sm">Tiêu đề lớn trên màn hình</span>
        <input
          type="text"
          value={scene.headline || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, headline: e.target.value }))}
          className="field field-sm"
        />
      </div>

      <div>
        <span className="field-label field-label-sm">Dòng phụ</span>
        <textarea
          rows={2}
          value={scene.caption || ''}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, caption: e.target.value }))}
          className="field"
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div>
          <span className="field-label field-label-sm">Bối cảnh nền</span>
          <Select size="sm"
            value={scene.ambience || 'space'}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, ambience: e.target.value }))}
           
          >
            {(Object.keys(AMBIENCE_LABELS) as FlatAmbience[]).map((a) => (
              <option key={a} value={a}>
                {AMBIENCE_LABELS[a]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <span className="field-label field-label-sm">Bố cục</span>
          <Select size="sm"
            value={scene.layout || 'focus'}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, layout: e.target.value }))}
           
          >
            {(Object.keys(LAYOUT_LABELS) as FlatLayout[]).map((l) => (
              <option key={l} value={l}>
                {LAYOUT_LABELS[l]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <span className="field-label field-label-sm">Mức chi tiết của nền</span>
        <Select size="sm"
          value={scene.detail || 'minimal'}
          onChange={(e) => updateSceneProperty((s) => ({ ...s, detail: e.target.value }))}
         
        >
          {(Object.keys(DETAIL_LABELS) as FlatDetail[]).map((d) => (
            <option key={d} value={d}>
              {DETAIL_LABELS[d]}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="field-label field-label-sm !mb-0">
            Biểu tượng ({icons.length}/{MAX_ICONS})
          </span>
          <button
            type="button"
            disabled={icons.length >= MAX_ICONS}
            onClick={() => changeIcons(current => current.length < MAX_ICONS ? [...current, { name: 'sparkle', label: '' }] : current)}
            className="btn btn-secondary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm</span>
          </button>
        </div>

        {icons.map((ic, idx) => {
          const { Icon } = resolveStemIcon(ic.name);
          return (
            <div key={idx} className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="w-7 h-7 rounded-full bg-fuchsia-600 flex items-center justify-center shrink-0">
                  <Icon size={16} weight="duotone" color="#ffffff" />
                </span>
                <Select size="sm"
                  value={ic.name}
                  onChange={(e) => updateIcon(idx, { name: e.target.value })}
                  className="flex-1 min-w-0"
                >
                  {GROUPS.map((g) => (
                    <optgroup key={g} label={GROUP_LABELS[g]}>
                      {STEM_ICONS.filter((s) => s.group === g).map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
                {icons.length > minIcons && (
                  <button
                    type="button"
                    onClick={() => changeIcons(current => current.length > minIcons ? current.filter((_, i) => i !== idx) : current)}
                    className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                    title="Xóa biểu tượng"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={ic.label || ''}
                placeholder="Nhãn hiển thị dưới biểu tượng"
                onChange={(e) => updateIcon(idx, { label: e.target.value })}
                className="field field-sm"
              />
            </div>
          );
        })}

        {scene.layout === 'swarm' && (
          <p className="text-[13px] text-fuchsia-800/80 leading-snug">
            Biểu tượng đầu tiên là nhân của đàn hạt; tối đa 3 biểu tượng còn lại xếp bên phải.
          </p>
        )}

        {scene.layout === 'exchange' && (
          <p className="text-[13px] text-fuchsia-800/80 leading-snug">
            Biểu tượng 1 là bên trao, 2 là bên nhận, 3 là thứ được trao đi (bỏ trống thì dùng tia sáng).
          </p>
        )}

        {scene.layout === 'zoom' && (
          <p className="text-[13px] text-fuchsia-800/80 leading-snug">
            Xếp từ lớn đến nhỏ: camera đi xuyên từ biểu tượng 1 vào 2, 3, 4 (tối đa 4 tầng).
          </p>
        )}

        {scene.layout === 'focus' && icons.length > 1 && (
          <p className="text-[13px] text-fuchsia-800/80 leading-snug">
            Biểu tượng đầu tiên là tâm điểm, các biểu tượng còn lại quay quanh nó.
          </p>
        )}
      </div>
    </div>
  );
};
