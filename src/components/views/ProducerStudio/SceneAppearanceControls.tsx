import { Minus, Plus } from 'lucide-react';
import type { SceneBase } from '../../../types/stem';
import { Disclosure } from '../../ui/Disclosure';

type Appearance = Pick<SceneBase, 'customFontSize' | 'cardScale' | 'cardWidth' | 'cardTheme'>;

interface AppearanceProps {
  selectedScene: Appearance;
  onChange: (patch: Appearance) => void;
}

/** One size: a slider for the exact value, and the usual values one click away. */
function SizeField({ label, shown, value, min, max, step, presets, onValue }: {
  label: string; shown: string; value: number; min: number; max: number; step: number; presets: { label: string; value: number }[]; onValue: (value: number) => void;
}) {
  const move = (by: number) => onValue(Number(Math.min(max, Math.max(min, value + by)).toFixed(2)));
  return (
    <div>
      <p className="mb-1 flex items-center justify-between"><span className="field-label !mb-0">{label}</span><span className="tabular-nums text-slate-700">{shown}</span></p>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => move(-step)} disabled={value <= min} aria-label={`Giảm ${label.toLowerCase()}`} className="btn btn-secondary btn-sm btn-icon"><Minus aria-hidden="true" className="h-4 w-4" /></button>
        <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onValue(Number(e.target.value))} className="min-w-0 flex-1 cursor-pointer accent-brand-600" />
        <button type="button" onClick={() => move(step)} disabled={value >= max} aria-label={`Tăng ${label.toLowerCase()}`} className="btn btn-secondary btn-sm btn-icon"><Plus aria-hidden="true" className="h-4 w-4" /></button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {presets.map((p) => <button key={p.value} type="button" onClick={() => onValue(p.value)} aria-pressed={value === p.value} className="choice">{p.label}</button>)}
      </div>
    </div>
  );
}

export function SceneAppearanceControls({ selectedScene, onChange }: AppearanceProps) {
  const fontSize = selectedScene.customFontSize || 30;
  const scale = selectedScene.cardScale || 1;
  return (
    <Disclosure className="space-y-3 border-t border-slate-200 pt-4" summary="Cỡ chữ và khung thẻ" defaultOpen>
      <div className="space-y-4">
        <SizeField label="Cỡ chữ" shown={`${fontSize} px`} value={fontSize} min={18} max={54} step={2} onValue={(customFontSize) => onChange({ customFontSize })}
          presets={[{ label: 'Nhỏ', value: 22 }, { label: 'Chuẩn', value: 30 }, { label: 'Lớn', value: 38 }, { label: 'Rất lớn', value: 48 }]} />
        <SizeField label="Cỡ khung thẻ" shown={`${Math.round(scale * 100)}%`} value={scale} min={0.75} max={1.45} step={0.05} onValue={(cardScale) => onChange({ cardScale })}
          presets={[{ label: 'Gọn', value: 0.85 }, { label: 'Chuẩn', value: 1 }, { label: 'Lớn', value: 1.15 }, { label: 'Rất lớn', value: 1.3 }]} />
        <div>
          <p className="field-label">Nền thẻ</p>
          <div className="grid grid-cols-4 gap-1.5">
            {([['dark', 'Tối'], ['contrast', 'Đậm'], ['glass', 'Kính mờ'], ['light', 'Sáng']] as const).map(([cardTheme, label]) => (
              <button key={cardTheme} type="button" onClick={() => onChange({ cardTheme })} aria-pressed={(selectedScene.cardTheme || 'dark') === cardTheme} className="choice">{label}</button>
            ))}
          </div>
        </div>
        <div>
          <p className="field-label">Độ rộng khung</p>
          <div className="grid grid-cols-3 gap-1.5">
            {([['standard', 'Chuẩn'], ['wide', 'Rộng'], ['full', 'Tràn viền']] as const).map(([cardWidth, label]) => (
              <button key={cardWidth} type="button" onClick={() => onChange({ cardWidth })} aria-pressed={(selectedScene.cardWidth || 'standard') === cardWidth} className="choice">{label}</button>
            ))}
          </div>
        </div>
      </div>
    </Disclosure>
  );
}
