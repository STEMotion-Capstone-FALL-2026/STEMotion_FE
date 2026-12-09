import React, { useState } from 'react';
import { Clapperboard, LayoutTemplate, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import type {
  BackdropPatternId,
  FlatAmbience,
  SceneCameraSetting,
  SceneCaptionStyle,
  SceneData,
  SceneDirectorConfig,
  SceneFocusMode,
  SceneMascotMode,
  SceneSoundMode,
  SceneTransitionId,
} from '../../../types/stem';
import {
  AMBIENCE_OPTIONS,
  BACKDROP_PATTERN_OPTIONS,
  CAMERA_OVERRIDE_OPTIONS,
  CAPTION_STYLE_OPTIONS,
  FOCUS_MODE_OPTIONS,
  LAYOUT_VARIANTS_BY_SCENE,
  MASCOT_MODE_OPTIONS,
  SOUND_MODE_OPTIONS,
  TRANSITION_IN_OPTIONS,
  getSceneDirector,
  patchSceneDirector,
  resolveLayoutVariant,
} from '../../../remotion/flat/sceneDirector';

interface SceneDirectorControlsProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: SceneData) => SceneData) => void;
}

export const SceneDirectorControls: React.FC<SceneDirectorControlsProps> = ({
  selectedScene,
  updateSceneProperty,
}) => {
  const [directorOpen, setDirectorOpen] = useState(true);
  const variants = LAYOUT_VARIANTS_BY_SCENE[selectedScene.type] || [];
  const activeVariant = resolveLayoutVariant(selectedScene);
  const director = getSceneDirector(selectedScene);

  const hasCustomDirector = Boolean(
    director.layoutVariant ||
      director.ambienceOverride ||
      (director.backdropPattern && director.backdropPattern !== 'none') ||
      (director.cameraOverride && director.cameraOverride !== 'auto') ||
      (director.transitionIn && director.transitionIn !== 'none') ||
      (director.captionStyle && director.captionStyle !== 'default') ||
      (director.soundMode && director.soundMode !== 'auto') ||
      (director.mascotMode && director.mascotMode !== 'auto') ||
      (director.focusMode && director.focusMode !== 'auto')
  );

  const applyDirectorPatch = (patch: Partial<SceneDirectorConfig>) => {
    updateSceneProperty((s) => patchSceneDirector(s, patch));
  };

  const resetDirector = () => {
    updateSceneProperty((s) =>
      patchSceneDirector(s, {
        layoutVariant: undefined,
        ambienceOverride: undefined,
        backdropPattern: 'none',
        cameraOverride: 'auto',
        arrivalOverride: 'auto',
        transitionIn: 'none',
        captionStyle: 'default',
        soundMode: 'auto',
        mascotMode: 'auto',
        focusMode: 'auto',
      })
    );
  };

  return (
    <div className="space-y-3">
      {/* 1. Layout Variant Switcher */}
      {variants.length > 1 && (
        <div className="p-3 bg-gradient-to-br from-violet-50/90 via-indigo-50/70 to-sky-50/80 border border-indigo-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-indigo-950 flex items-center gap-1.5">
              <LayoutTemplate className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Biến thể Bố cục Mẫu ({variants.length} kiểu):</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {variants.map((v) => {
              const active = activeVariant === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => applyDirectorPatch({ layoutVariant: v.id })}
                  title={v.hint}
                  className={`text-left px-2.5 py-2 rounded-lg border transition-all cursor-pointer flex flex-col justify-between gap-0.5 ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                      : 'bg-white hover:bg-indigo-50/80 text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="text-[11px] font-bold leading-tight">{v.label}</span>
                  <span
                    className={`text-[9px] font-mono ${
                      active ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {v.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Per-Scene Director Controls */}
      <div className="p-3 bg-slate-50/90 border border-slate-200 rounded-xl space-y-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setDirectorOpen((o) => !o)}
            className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            {directorOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            )}
            <Clapperboard className="w-3.5 h-3.5 text-rose-600" />
            <span>Đạo diễn Cảnh (Nền, Camera, Hiệu ứng)</span>
          </button>

          {hasCustomDirector && (
            <button
              type="button"
              onClick={resetDirector}
              className="px-1.5 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
              title="Đặt lại toàn bộ tùy chọn đạo diễn về mặc định của mẫu"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Mặc định</span>
            </button>
          )}
        </div>

        {directorOpen && (
          <div className="space-y-2 pt-1 border-t border-slate-200/70">
            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                Bối cảnh không gian nền (Ambience):
              </label>
              <select
                aria-label="Bối cảnh không gian nền"
                value={director.ambienceOverride || ''}
                onChange={(e) =>
                  applyDirectorPatch({
                    ambienceOverride: (e.target.value || undefined) as FlatAmbience | undefined,
                  })
                }
                className="w-full p-1.5 border border-slate-200 rounded-lg text-xs bg-white font-medium cursor-pointer"
              >
                {AMBIENCE_OPTIONS.map((opt) => (
                  <option key={opt.id || 'auto'} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                Họa tiết lớp học / kỹ thuật (Pattern):
              </label>
              <select
                aria-label="Họa tiết lớp học"
                value={director.backdropPattern || 'none'}
                onChange={(e) =>
                  applyDirectorPatch({ backdropPattern: e.target.value as BackdropPatternId })
                }
                className="w-full p-1.5 border border-slate-200 rounded-lg text-xs bg-white font-medium cursor-pointer"
              >
                {BACKDROP_PATTERN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Góc máy Camera:
                </label>
                <select
                  aria-label="Góc máy Camera"
                  value={director.cameraOverride || 'auto'}
                  onChange={(e) =>
                    applyDirectorPatch({ cameraOverride: e.target.value as SceneCameraSetting })
                  }
                  className="w-full p-1.5 border border-slate-200 rounded-lg text-[11px] bg-white font-medium cursor-pointer"
                >
                  {CAMERA_OVERRIDE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Chuyển cảnh vào:
                </label>
                <select
                  aria-label="Chuyển cảnh vào"
                  value={director.transitionIn || 'none'}
                  onChange={(e) =>
                    applyDirectorPatch({ transitionIn: e.target.value as SceneTransitionId })
                  }
                  className="w-full p-1.5 border border-slate-200 rounded-lg text-[11px] bg-white font-medium cursor-pointer"
                >
                  {TRANSITION_IN_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                Kiểu hiển thị Phụ đề (Captions):
              </label>
              <select
                aria-label="Kiểu hiển thị Phụ đề"
                value={director.captionStyle || 'default'}
                onChange={(e) =>
                  applyDirectorPatch({ captionStyle: e.target.value as SceneCaptionStyle })
                }
                className="w-full p-1.5 border border-slate-200 rounded-lg text-xs bg-white font-medium cursor-pointer"
              >
                {CAPTION_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                Âm thanh Đa lớp (BGM & Hiệu ứng SFX):
              </label>
              <select
                aria-label="Âm thanh Đa lớp"
                value={director.soundMode || 'auto'}
                onChange={(e) =>
                  applyDirectorPatch({ soundMode: e.target.value as SceneSoundMode })
                }
                className="w-full p-1.5 border border-slate-200 rounded-lg text-xs bg-white font-medium cursor-pointer"
              >
                {SOUND_MODE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Trợ lý Robot STEM:
                </label>
                <select
                  aria-label="Trợ lý Robot STEM"
                  value={director.mascotMode || 'auto'}
                  onChange={(e) =>
                    applyDirectorPatch({ mascotMode: e.target.value as SceneMascotMode })
                  }
                  className="w-full p-1.5 border border-slate-200 rounded-lg text-[11px] bg-white font-medium cursor-pointer"
                >
                  {MASCOT_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Nhấn Tiêu điểm:
                </label>
                <select
                  aria-label="Nhấn Tiêu điểm"
                  value={director.focusMode || 'auto'}
                  onChange={(e) =>
                    applyDirectorPatch({ focusMode: e.target.value as SceneFocusMode })
                  }
                  className="w-full p-1.5 border border-slate-200 rounded-lg text-[11px] bg-white font-medium cursor-pointer"
                >
                  {FOCUS_MODE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
