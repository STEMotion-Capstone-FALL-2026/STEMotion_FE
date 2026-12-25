import React from 'react';
import type { SceneData, SceneDirectorConfig } from '../../../types/stem';
import { LAYOUT_VARIANTS_BY_SCENE, getSceneDirector, patchSceneDirector, resolveLayoutVariant } from '../../../remotion/flat/sceneDirector';
import { DirectorFields } from '../../scenes/DirectorFields';
import { Disclosure } from '../../ui/Disclosure';

interface SceneDirectorControlsProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

const DEFAULTS: Partial<SceneDirectorConfig> = {
  ambienceOverride: undefined, backdropPattern: 'none', cameraOverride: 'auto', transitionIn: 'none',
  captionStyle: 'default', soundMode: 'auto', mascotMode: 'auto', focusMode: 'auto',
};

export const SceneDirectorControls: React.FC<SceneDirectorControlsProps> = ({ selectedScene, updateSceneProperty }) => {
  const variants = LAYOUT_VARIANTS_BY_SCENE[selectedScene.type] || [];
  const activeVariant = resolveLayoutVariant(selectedScene);
  const director = getSceneDirector(selectedScene);
  const changed = (Object.keys(DEFAULTS) as (keyof SceneDirectorConfig)[]).some((key) => director[key] && director[key] !== DEFAULTS[key]);
  const patch = (next: Partial<SceneDirectorConfig>) => updateSceneProperty((s) => patchSceneDirector(s, next));

  return (
    <div className="space-y-4">
      {variants.length > 1 && (
        <div>
          <p className="field-label">Bố cục</p>
          <div className="grid grid-cols-2 gap-1.5">
            {variants.map((v) => (
              <button key={v.id} type="button" onClick={() => patch({ layoutVariant: v.id })} title={v.hint} aria-pressed={activeVariant === v.id} className="choice !justify-start text-left">{v.label}</button>
            ))}
          </div>
        </div>
      )}
      <Disclosure className="space-y-3 border-t border-slate-200 pt-4" summary="Hình và tiếng của cảnh" defaultOpen>
        <DirectorFields director={director} onPatch={patch} />
        {changed && <button type="button" onClick={() => patch({ ...DEFAULTS, arrivalOverride: 'auto' })} className="btn btn-secondary btn-sm mt-3">Đặt lại theo mẫu</button>}
      </Disclosure>
    </div>
  );
};
