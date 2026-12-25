import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VIDEO_FONT } from '../../../lib/videoFont';
import { Player, type PlayerRef } from '@remotion/player';
import {
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildSceneFromTemplate,
  buildTemplateSlotsJson,
  isSupportedSceneType,
  parseTemplateSlots,
  resolveTemplateFromDto,
} from '../../../lib/templateCatalog';
import { renderSceneComponent, SceneErrorBoundary } from '../../../remotion/compositions/FullSTEMVideo';
import {
  AMBIENCE_OPTIONS,
  LAYOUT_VARIANTS_BY_SCENE,
  getSceneDirector,
  patchSceneDirector,
  resolveLayoutVariant,
} from '../../../remotion/flat/sceneDirector';
import { SceneSeedContext, VideoSeedContext, extractVisualTheme } from '../../../remotion/flat/variation';
import {
  LEGO_BLOCK_PRESET_CATALOG,
  createLegoBlockPreset,
  type LegoBlockPresetId,
} from '../../../remotion/lego/catalog';
import { StemMascotCompanion } from '../../../remotion/mascot/StemMascotCompanion';
import type {
  ComposedBlock,
  ComposedMotion,
  SceneData,
  SceneDirectorConfig,
  SceneType,
} from '../../../types/stem';
import { CanvaInteractiveOverlay } from '../../CanvaInteractiveOverlay';
import {
  ADMIN_COMPOSED_BLUEPRINTS,
  extractDefaultPropsFromScene,
} from './AdminComposedBlueprints';
import { formatSeconds } from '../../../lib/format';
import { ADMIN_VISUAL_THEME_OPTIONS } from './adminConstants';
import { DirectorFields } from '../../scenes/DirectorFields';
import { Disclosure } from '../../ui/Disclosure';
import { Notice } from '../../ui/Notice';
import { Select } from '../../ui/Select';

const AdminPreviewScene: React.FC<{ scene: SceneData; themeKey: string }> = ({ scene, themeKey }) => (
  <VideoSeedContext.Provider value={themeKey}>
    <SceneErrorBoundary key={scene.id} scene={scene}>
      <SceneSeedContext.Provider value={scene.id}>
        {renderSceneComponent(scene)}
      </SceneSeedContext.Provider>
      <StemMascotCompanion
        scene={scene}
        overlay={null}
        durationInFrames={Math.max(30, scene.durationInFrames || 150)}
        isFirst={false}
        isLast={false}
      />
    </SceneErrorBoundary>
  </VideoSeedContext.Provider>
);

const CARD_THEME_OPTIONS: [string, string][] = [
  ['dark', 'Tối'], ['glass', 'Kính mờ'], ['contrast', 'Đậm, viền sáng'], ['emerald', 'Xanh ngọc'], ['cyan', 'Xanh băng'], ['amber', 'Vàng hổ phách'], ['purple', 'Tím'], ['light', 'Sáng'],
];
const CARD_WIDTH_OPTIONS: [string, string][] = [['standard', 'Chuẩn'], ['wide', 'Rộng'], ['full', 'Tràn viền'], ['compact', 'Thu gọn']];
const AMBIENCES: [string, string][] = AMBIENCE_OPTIONS.filter((o) => o.id).map((o) => [o.id, o.label]);

/** The default values that belong to one kind of scene. A field with options is a dropdown. */
interface DefaultField { key: string; label: string; options?: [string, string][]; fallback?: string; placeholder?: string; mono?: boolean; wide?: boolean; type?: 'color' }
const TYPE_FIELDS: Partial<Record<string, DefaultField[]>> = {
  DATA_CHART: [
    { key: 'chartType', label: 'Kiểu biểu đồ', fallback: 'bar', options: [['bar', 'Cột'], ['line', 'Đường']] },
    { key: 'xAxisLabel', label: 'Tên trục ngang', placeholder: 'Ví dụ: Thời gian t (s)' },
    { key: 'yAxisLabel', label: 'Tên trục dọc', placeholder: 'Ví dụ: Vận tốc v (m/s)' },
  ],
  DIAGRAM_EXPLAINER: [
    { key: 'svgType', label: 'Mô hình', fallback: 'circuit', options: [['circuit', 'Mạch điện'], ['optics', 'Thấu kính hội tụ'], ['wave', 'Giao thoa sóng'], ['pendulum', 'Con lắc đơn'], ['atom', 'Nguyên tử'], ['cell', 'Tế bào']] },
    { key: 'diagramTitle', label: 'Tiêu đề sơ đồ', placeholder: 'Ví dụ: Đường truyền ba tia sáng đặc biệt', wide: true },
  ],
  GEOMETRY_SPACE: [
    { key: 'shapeType', label: 'Hình', fallback: 'pythagoras_triangle', options: [['pythagoras_triangle', 'Tam giác vuông'], ['cone_3d', 'Hình nón'], ['circle_trig', 'Đường tròn lượng giác']] },
    { key: 'formulaLatex', label: 'Công thức (LaTeX)', placeholder: 'a^2 + b^2 = c^2', mono: true, wide: true },
  ],
  MATH_FORMULA: [{ key: 'latex', label: 'Công thức (LaTeX)', placeholder: 'y = ax^2 + bx + c', mono: true, wide: true }],
  CHEMICAL_REACTION: [
    { key: 'equation', label: 'Phương trình (LaTeX)', placeholder: '2H_2 + O_2 \\xrightarrow{t^\\circ} 2H_2O', mono: true, wide: true },
    { key: 'condition', label: 'Điều kiện phản ứng', placeholder: 'Ví dụ: Đốt nóng 500 °C' },
    { key: 'flaskColor', label: 'Màu dung dịch', fallback: '#38bdf8', type: 'color' },
  ],
  STEM_QUIZ: [
    { key: 'question', label: 'Câu hỏi mẫu', placeholder: 'Ví dụ: Đại lượng nào đặc trưng cho mức độ cản trở dòng điện?', wide: true },
    { key: 'hint', label: 'Gợi ý hiện giữa giờ đếm ngược', placeholder: 'Ví dụ: Nhớ lại định luật Ohm', wide: true },
  ],
  ALGORITHM_WALKTHROUGH: [{ key: 'language', label: 'Ngôn ngữ lập trình', fallback: 'python', options: [['python', 'Python'], ['javascript', 'JavaScript'], ['cpp', 'C++']] }],
  ILLUSTRATED_EXPLAINER: [
    { key: 'layout', label: 'Bố cục biểu tượng', fallback: 'focus', options: [['focus', 'Một hình chính, hình phụ quanh'], ['row', 'Hàng ngang'], ['cluster', 'Cụm'], ['swarm', 'Đám đông'], ['exchange', 'Trao đổi'], ['zoom', 'Phóng sâu dần']] },
    { key: 'ambience', label: 'Nền', fallback: 'space', options: AMBIENCES },
  ],
  COMPOSED: [
    { key: 'frame', label: 'Khung', fallback: 'split', options: [['center', 'Ba tầng ở giữa'], ['split', 'Hai cột'], ['thirds', 'Ba cột'], ['grid', 'Bốn góc'], ['sidebar', 'Khung chính và cột phụ']] },
    { key: 'ambience', label: 'Nền', fallback: 'space', options: AMBIENCES },
  ],
};
const BLOCK_KINDS: Record<string, string> = { title: 'Tiêu đề', text: 'Đoạn chữ', list: 'Danh sách', formula: 'Công thức', number: 'Con số', chart: 'Biểu đồ', choice: 'Câu hỏi', icon: 'Biểu tượng', icons: 'Nhóm biểu tượng', arrow: 'Mũi tên', guide: 'Người dẫn', highlight: 'Khoanh vùng' };

const BLOCK_MOTION_OPTIONS: { id: ComposedMotion; label: string }[] = [
  { id: 'pop', label: 'Bật nảy' },
  { id: 'rise', label: 'Trồi lên' },
  { id: 'slide', label: 'Trượt ngang' },
  { id: 'draw', label: 'Tự vẽ nét' },
  { id: 'type', label: 'Gõ chữ' },
  { id: 'count', label: 'Nhảy số đếm' },
];

export interface TemplateConfigEditorProps {
  name: string;
  category: string;
  sceneType: string;
  defaultVisualTheme?: string | null;
  propsSchema: string;
  slots?: string | null;
  onChangeSlots: (nextSlotsJson: string) => void;
  validationErrors: string[];
  /** Optional override for test environments where @remotion/player canvas is not needed. */
  hidePlayer?: boolean;
}

export const TemplateConfigEditor: React.FC<TemplateConfigEditorProps> = ({
  name,
  category,
  sceneType,
  defaultVisualTheme,
  propsSchema,
  slots,
  onChangeSlots,
  validationErrors,
  hidePlayer = false,
}) => {
  const parsed = useMemo(() => parseTemplateSlots(slots), [slots]);
  const dp = parsed.defaultProps;

  const [canvaDesignMode, setCanvaDesignMode] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(45);
  const [activeLegoPieceId, setActiveLegoPieceId] = useState<string | null>(null);
  const [toolbarHostEl, setToolbarHostEl] = useState<HTMLDivElement | null>(null);

  const playerRef = useRef<PlayerRef>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);

  const commitDefaultProps = useCallback(
    (nextProps: Record<string, unknown>) => {
      onChangeSlots(buildTemplateSlotsJson(nextProps, parsed.description));
    },
    [onChangeSlots, parsed.description]
  );

  const updateDefaultProp = (key: string, value: unknown) => {
    const nextProps = { ...dp, [key]: value };
    if (value === undefined || value === '') {
      delete nextProps[key];
    }
    commitDefaultProps(nextProps);
  };

  const updateDescription = (description: string) => {
    onChangeSlots(buildTemplateSlotsJson(dp, description));
  };

  const durationSeconds =
    typeof dp.durationInFrames === 'number' && Number.isFinite(dp.durationInFrames)
      ? Math.max(1, Math.round(dp.durationInFrames / 30))
      : '';

  const previewScene = useMemo<SceneData | null>(() => {
    if (!isSupportedSceneType(sceneType)) return null;
    const resolved = resolveTemplateFromDto({
      id: 'admin-preview',
      name: name.trim() || `Mẫu ${sceneType}`,
      category: category || 'Physics',
      previewUrl: sceneType,
      propsSchema,
      slots: slots ?? undefined,
      isActive: true,
      defaultVisualTheme: defaultVisualTheme || null,
    });
    if (!resolved) return null;
    return buildSceneFromTemplate(
      {
        id: 'preview-script',
        title: resolved.name,
        subject: (category as any) || 'Physics',
        gradeLevel: 'Lớp 8',
        scriptStatus: 'DRAFT',
        scenes: [],
      },
      resolved
    );
  }, [name, category, sceneType, propsSchema, slots, defaultVisualTheme]);

  // Baseline scene (no custom defaultProps) so "Đặt lại gốc" in Canva overlay resets cleanly
  const baselineScene = useMemo<SceneData | undefined>(() => {
    if (!isSupportedSceneType(sceneType)) return undefined;
    const resolved = resolveTemplateFromDto({
      id: 'admin-baseline',
      name: name.trim() || `Mẫu ${sceneType}`,
      category: category || 'Physics',
      previewUrl: sceneType,
      propsSchema,
      slots: undefined,
      isActive: true,
      defaultVisualTheme: defaultVisualTheme || null,
    });
    if (!resolved) return undefined;
    return buildSceneFromTemplate(
      {
        id: 'preview-script',
        title: resolved.name,
        subject: (category as any) || 'Physics',
        gradeLevel: 'Lớp 8',
        scriptStatus: 'DRAFT',
        scenes: [],
      },
      resolved
    );
  }, [name, category, sceneType, propsSchema, defaultVisualTheme]);

  const applyPreviewSceneUpdate = useCallback(
    (updater: (s: SceneData) => SceneData) => {
      if (!previewScene) return;
      const updated = updater(previewScene);
      const nextDefaultProps = extractDefaultPropsFromScene(updated, dp);
      commitDefaultProps(nextDefaultProps);
    },
    [previewScene, dp, commitDefaultProps]
  );

  const applyDirectorPatch = (patch: Partial<SceneDirectorConfig>) => {
    applyPreviewSceneUpdate((s) => patchSceneDirector(s, patch));
  };

  // Sync Remotion Player play/pause & frame updates so DOM bounding boxes stay accurate
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onFrame = (e: { detail: { frame: number } }) => {
      setCurrentFrame(e.detail.frame);
    };
    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('ended', onEnded);
    player.addEventListener('frameupdate', onFrame as any);
    return () => {
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('ended', onEnded);
      player.removeEventListener('frameupdate', onFrame as any);
    };
  }, [previewScene?.type, hidePlayer]);

  const handlePausePlayer = useCallback(() => {
    playerRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

  const handleSeekFrame = (frameVal: number) => {
    const clamped = Math.max(0, Math.min((previewScene?.durationInFrames || 150) - 1, frameVal));
    setCurrentFrame(clamped);
    playerRef.current?.pause();
    setIsPlaying(false);
    playerRef.current?.seekTo(clamped);
  };

  const themeKey =
    defaultVisualTheme && defaultVisualTheme !== 'default' ? `::${defaultVisualTheme}` : '';
  const activeThemeLabel = ADMIN_VISUAL_THEME_OPTIONS.find((option) => option.value === extractVisualTheme(themeKey))?.label;
  const previewInputProps = useMemo(
    () => (previewScene ? { scene: previewScene, themeKey } : null),
    [previewScene, themeKey]
  );

  const variants = isSupportedSceneType(sceneType)
    ? LAYOUT_VARIANTS_BY_SCENE[sceneType as SceneType] || []
    : [];
  const activeVariant = previewScene ? resolveLayoutVariant(previewScene) : 'default';
  const director = previewScene ? getSceneDirector(previewScene) : {};

  // Active modular blocks (native `blocks` on COMPOSED, or `extraBlocks` on fixed templates)
  const isComposed = sceneType === 'COMPOSED';
  const activeBlocks: ComposedBlock[] = useMemo(() => {
    if (!previewScene) return [];
    if (previewScene.type === 'COMPOSED') {
      return Array.isArray(previewScene.blocks) ? previewScene.blocks : [];
    }
    return Array.isArray(previewScene.extraBlocks) ? previewScene.extraBlocks : [];
  }, [previewScene]);

  const handleAddBlockFromPalette = (presetId: LegoBlockPresetId) => {
    const newBlock = createLegoBlockPreset(presetId, activeBlocks.length);
    if (isComposed) {
      applyPreviewSceneUpdate((s) =>
        s.type === 'COMPOSED'
          ? { ...s, blocks: [...(s.blocks || []), newBlock].slice(0, 12) }
          : s
      );
    } else {
      applyPreviewSceneUpdate((s) => ({
        ...s,
        extraBlocks: [...(s.extraBlocks || []), newBlock].slice(0, 12),
      }));
    }
    setActiveLegoPieceId(newBlock.id);
    setCanvaDesignMode(true);
    handlePausePlayer();
  };

  const handleUpdateBlockItem = (idx: number, patch: Partial<ComposedBlock>) => {
    if (isComposed) {
      applyPreviewSceneUpdate((s) =>
        s.type === 'COMPOSED'
          ? {
              ...s,
              blocks: (s.blocks || []).map((b, i) => (i === idx ? { ...b, ...patch } : b)),
            }
          : s
      );
    } else {
      applyPreviewSceneUpdate((s) => ({
        ...s,
        extraBlocks: (s.extraBlocks || []).map((b, i) => (i === idx ? { ...b, ...patch } : b)),
      }));
    }
  };

  const handleRemoveBlockItem = (idx: number) => {
    if (isComposed) {
      applyPreviewSceneUpdate((s) =>
        s.type === 'COMPOSED'
          ? { ...s, blocks: (s.blocks || []).filter((_, i) => i !== idx) }
          : s
      );
    } else {
      applyPreviewSceneUpdate((s) => ({
        ...s,
        extraBlocks: (s.extraBlocks || []).filter((_, i) => i !== idx),
      }));
    }
  };

  const handleApplyComposedBlueprint = (bpId: string) => {
    const bp = ADMIN_COMPOSED_BLUEPRINTS.find((b) => b.id === bpId);
    if (!bp) return;
    const clonedBlocks = JSON.parse(JSON.stringify(bp.blocks)) as ComposedBlock[];
    commitDefaultProps({
      ...dp,
      frame: bp.frame,
      ambience: bp.ambience,
      blocks: clonedBlocks,
    });
    setActiveLegoPieceId(null);
    setCanvaDesignMode(true);
    handlePausePlayer();
  };

  const previewDuration = Math.max(30, previewScene?.durationInFrames || 150);

  const defaultField = ({ key, label, options, fallback = '', placeholder, mono, wide, type }: DefaultField) => (
    <div key={key} className={wide ? 'sm:col-span-2' : ''}>
      <span className="field-label">{label}</span>
      {options ? (
        <Select aria-label={label} value={String(dp[key] || fallback)} onChange={(e) => updateDefaultProp(key, e.target.value)}>
          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </Select>
      ) : (
        <input type={type ?? 'text'} aria-label={label} value={String(dp[key] || fallback)} onChange={(e) => updateDefaultProp(key, e.target.value)} placeholder={placeholder}
          className={`field ${type ? 'cursor-pointer p-1' : ''} ${mono ? 'font-mono' : ''}`} />
      )}
    </div>
  );

  return (
    <div className="space-y-4 text-sm text-slate-800">
      {isComposed && (
        <div>
          <p className="field-label">Bắt đầu từ một khung có sẵn</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ADMIN_COMPOSED_BLUEPRINTS.map((bp) => (
              <button key={bp.id} type="button" title={bp.hint} onClick={() => handleApplyComposedBlueprint(bp.id)} className="choice !justify-start text-left">{bp.label}</button>
            ))}
          </div>
        </div>
      )}
      {variants.length > 1 && (
        <div>
          <p className="field-label">Bố cục mặc định</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {variants.map((v) => (
              <button key={v.id} type="button" title={v.hint} aria-pressed={activeVariant === v.id} onClick={() => applyDirectorPatch({ layoutVariant: v.id })} className="choice !justify-start text-left">{v.label}</button>
            ))}
          </div>
        </div>
      )}

      {/* The scene as it will look, and the blocks can be dragged on it. */}
      {!hidePlayer && previewScene && previewInputProps && (
        <div data-admin-visual-canvas="true" className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950 text-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
            <p className="font-semibold">Xem trước <span className="font-normal text-slate-300">· {activeThemeLabel} · {formatSeconds(previewDuration / 30)}</span></p>
            <div className="flex items-center gap-3">
              <label className="check-row !text-slate-100">
                <input type="checkbox" className="check" checked={canvaDesignMode} onChange={(e) => { setCanvaDesignMode(e.target.checked); if (e.target.checked) handlePausePlayer(); }} /> Sửa trên hình
              </label>
              <button type="button" onClick={handleTogglePlay} className="btn btn-dark btn-sm">
                {isPlaying ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />} {isPlaying ? 'Tạm dừng' : 'Chạy thử'}
              </button>
            </div>
          </div>
          {canvaDesignMode && <div ref={setToolbarHostEl} className="flex min-h-10 items-center border-b border-slate-800 bg-slate-900 px-3 py-1.5" />}

          {/* 16:9 Interactive Stage */}
          <div
            ref={stageContainerRef}
            className="relative aspect-video w-full max-h-[440px] mx-auto bg-slate-950 overflow-hidden"
          >
            <Player
              ref={playerRef}
              component={AdminPreviewScene}
              inputProps={previewInputProps}
              durationInFrames={previewDuration}
              fps={30}
              compositionWidth={1920}
              compositionHeight={1080}
              initialFrame={Math.min(45, previewDuration - 1)}
              controls={!canvaDesignMode}
              style={{ width: '100%', height: '100%', fontFamily: VIDEO_FONT }}
            />

            {canvaDesignMode && (
              <CanvaInteractiveOverlay
                scene={previewScene}
                originalScene={baselineScene}
                updateSceneProperty={applyPreviewSceneUpdate}
                isPlaying={isPlaying}
                onPauseVideo={handlePausePlayer}
                currentFrame={currentFrame}
                stageContainerRef={stageContainerRef}
                toolbarHost={toolbarHostEl}
                activeLegoPieceId={activeLegoPieceId}
                onSelectLegoPiece={setActiveLegoPieceId}
              />
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-slate-800 bg-slate-900 px-3 py-2 text-[13px]">
            <input type="range" aria-label="Vị trí trong cảnh xem trước" min={0} max={Math.max(1, previewDuration - 1)} value={Math.min(currentFrame, previewDuration - 1)} onChange={(e) => handleSeekFrame(Number(e.target.value))} className="flex-1 cursor-pointer accent-brand-500" />
            <span className="shrink-0 tabular-nums">{(currentFrame / 30).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} / {formatSeconds(previewDuration / 30)}</span>
          </div>
        </div>
      )}

      <Disclosure defaultOpen className="border-t border-slate-200 pt-4" summary={`${isComposed ? 'Các khối trong cảnh' : 'Khối thêm trên mẫu này'} (${activeBlocks.length}/12)`}>
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {LEGO_BLOCK_PRESET_CATALOG.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={activeBlocks.length >= 12}
                  title={preset.label}
                  onClick={() => handleAddBlockFromPalette(preset.id)}
                  className="choice"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" /> {preset.label}
                </button>
              ))}
            </div>

            {/* Active Blocks Inline Editor List */}
            {activeBlocks.length > 0 && (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {activeBlocks.map((blk, idx) => (
                  <div
                    key={blk.id || idx}
                    onClick={() => setActiveLegoPieceId(blk.id)}
                    className={`grid cursor-pointer grid-cols-12 items-center gap-2 rounded-lg border p-2 ${activeLegoPieceId === blk.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-400'}`}
                  >
                    <div className="col-span-3 truncate font-medium">{idx + 1}. {BLOCK_KINDS[blk.kind] ?? blk.kind}</div>
                    <div className="col-span-5">
                      {blk.kind === 'formula' ? (
                        <input
                          type="text"
                          value={blk.latex || ''}
                          placeholder="Công thức LaTeX"
                          onChange={(e) => handleUpdateBlockItem(idx, { latex: e.target.value })}
                          className="field font-mono"
                        />
                      ) : blk.kind === 'number' ? (
                        <div className="flex gap-1">
                          <input
                            type="number"
                            value={blk.value ?? 0}
                            onChange={(e) => handleUpdateBlockItem(idx, { value: Number(e.target.value) })}
                            className="field w-20"
                          />
                          <input
                            type="text"
                            value={blk.unit || ''}
                            placeholder="Đơn vị"
                            onChange={(e) => handleUpdateBlockItem(idx, { unit: e.target.value })}
                            className="field flex-1 min-w-0"
                          />
                        </div>
                      ) : blk.kind === 'choice' ? (
                        <input
                          type="text"
                          value={blk.question || ''}
                          placeholder="Câu hỏi"
                          onChange={(e) => handleUpdateBlockItem(idx, { question: e.target.value })}
                          className="field"
                        />
                      ) : (
                        <input
                          type="text"
                          value={blk.text || ''}
                          placeholder="Nội dung"
                          onChange={(e) => handleUpdateBlockItem(idx, { text: e.target.value })}
                          className="field"
                        />
                      )}
                    </div>
                    <div className="col-span-3">
                      <Select
                        aria-label={`Hiệu ứng vào của khối ${idx + 1}`}
                        value={blk.motion || 'pop'}
                        onChange={(e) =>
                          handleUpdateBlockItem(idx, { motion: e.target.value as ComposedMotion })
                        }
                       
                      >
                        {BLOCK_MOTION_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        title="Xóa khối này khỏi mẫu"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveBlockItem(idx);
                        }}
                        className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
      </Disclosure>

      <section className="space-y-3 border-t border-slate-200 pt-4">
        <h3 className="heading-group">Giá trị mặc định khi chọn mẫu</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="field-label">Mô tả trong kho mẫu</span>
            <input type="text" value={parsed.description || ''} onChange={(e) => updateDescription(e.target.value)} placeholder="Ví dụ: Bảng biến đổi công thức hai cột kèm đồ thị" className="field" />
          </label>
          <label className="block sm:col-span-2">
            <span className="field-label">Thời lượng (giây)</span>
            <input type="number" min={1} max={120} value={durationSeconds} onChange={(e) => updateDefaultProp('durationInFrames', e.target.value === '' ? undefined : Number(e.target.value) * 30)} className="field" />
          </label>
          {defaultField({ key: 'cardTheme', label: 'Nền thẻ', fallback: 'dark', options: CARD_THEME_OPTIONS })}
          {defaultField({ key: 'cardWidth', label: 'Độ rộng khung', fallback: 'standard', options: CARD_WIDTH_OPTIONS })}
          {(TYPE_FIELDS[sceneType] ?? []).map(defaultField)}
        </div>
      </section>

      <Disclosure defaultOpen className="border-t border-slate-200 pt-4" summary="Hình và tiếng của cảnh">
        <DirectorFields director={director} onPatch={applyDirectorPatch} className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4" />
      </Disclosure>

      {validationErrors.length > 0 && (
        <Notice tone="error" title="Chưa lưu được:">
          <ul className="list-disc pl-5">{validationErrors.map((err, i) => <li key={i}>{err}</li>)}</ul>
        </Notice>
      )}
    </div>
  );
};
