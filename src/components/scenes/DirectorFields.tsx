import React from 'react';
import type { SceneDirectorConfig } from '../../types/stem';
import {
  AMBIENCE_OPTIONS,
  BACKDROP_PATTERN_OPTIONS,
  CAMERA_OVERRIDE_OPTIONS,
  CAPTION_STYLE_OPTIONS,
  FOCUS_MODE_OPTIONS,
  MASCOT_MODE_OPTIONS,
  SOUND_MODE_OPTIONS,
  TRANSITION_IN_OPTIONS,
} from '../../remotion/flat/sceneDirector';
import { Select } from '../ui/Select';

type Key = 'ambienceOverride' | 'backdropPattern' | 'cameraOverride' | 'transitionIn' | 'captionStyle' | 'soundMode' | 'mascotMode' | 'focusMode';

const FIELDS: { key: Key; label: string; fallback: string; options: { id: string; label: string }[] }[] = [
  { key: 'ambienceOverride', label: 'Nền', fallback: '', options: AMBIENCE_OPTIONS },
  { key: 'backdropPattern', label: 'Họa tiết nền', fallback: 'none', options: BACKDROP_PATTERN_OPTIONS },
  { key: 'cameraOverride', label: 'Góc máy', fallback: 'auto', options: CAMERA_OVERRIDE_OPTIONS },
  { key: 'transitionIn', label: 'Chuyển cảnh vào', fallback: 'none', options: TRANSITION_IN_OPTIONS },
  { key: 'captionStyle', label: 'Phụ đề', fallback: 'default', options: CAPTION_STYLE_OPTIONS },
  { key: 'soundMode', label: 'Âm thanh', fallback: 'auto', options: SOUND_MODE_OPTIONS },
  { key: 'mascotMode', label: 'Robot dẫn chuyện', fallback: 'auto', options: MASCOT_MODE_OPTIONS },
  { key: 'focusMode', label: 'Nhấn trọng tâm', fallback: 'auto', options: FOCUS_MODE_OPTIONS },
];

/** Background, camera, captions and sound of one scene: the Producer sets them per scene, the Admin as a template's defaults. */
export const DirectorFields: React.FC<{ director: SceneDirectorConfig; onPatch: (patch: Partial<SceneDirectorConfig>) => void; className?: string }> = ({ director, onPatch, className = 'grid grid-cols-2 gap-x-2 gap-y-3' }) => (
  <div className={className}>
    {FIELDS.map(({ key, label, fallback, options }) => (
      <div key={key} className="min-w-0">
        <span className="field-label field-label-sm">{label}</span>
        <Select size="sm" aria-label={label} value={director[key] || fallback} onChange={(e) => onPatch({ [key]: e.target.value || undefined })}>
          {options.map((o) => <option key={o.id || 'auto'} value={o.id}>{o.label}</option>)}
        </Select>
      </div>
    ))}
  </div>
);
