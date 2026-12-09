import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Eye,
  LayoutGrid,
  LayoutTemplate,
  Move,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildSceneFromTemplate,
  buildTemplateSlotsJson,
  isSupportedSceneType,
  parseTemplateSlots,
  resolveTemplateFromDto,
} from '../../../lib/templateCatalog';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import { renderSceneComponent, SceneErrorBoundary } from '../../../remotion/compositions/FullSTEMVideo';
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
import { SceneSeedContext, VideoSeedContext, extractVisualTheme } from '../../../remotion/flat/variation';
import {
  LEGO_BLOCK_PRESET_CATALOG,
  createLegoBlockPreset,
  type LegoBlockPresetId,
} from '../../../remotion/lego/catalog';
import { StemMascotCompanion } from '../../../remotion/mascot/StemMascotCompanion';
import type {
  BackdropPatternId,
  ComposedBlock,
  ComposedFrame,
  ComposedMotion,
  FlatAmbience,
  SceneCameraSetting,
  SceneCaptionStyle,
  SceneData,
  SceneDirectorConfig,
  SceneFocusMode,
  SceneMascotMode,
  SceneSoundMode,
  SceneTransitionId,
  SceneType,
} from '../../../types/stem';
import { CanvaInteractiveOverlay } from '../../CanvaInteractiveOverlay';
import {
  ADMIN_COMPOSED_BLUEPRINTS,
  extractDefaultPropsFromScene,
} from './AdminComposedBlueprints';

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

const CARD_THEME_OPTIONS = [
  { id: 'dark', label: '🌑 Dark Slate (Mặc định)' },
  { id: 'glass', label: '💎 Kính mờ trong suốt (Glass)' },
  { id: 'contrast', label: '⚡ Viền Neon Tương phản cao' },
  { id: 'emerald', label: '🌿 Xanh Ngọc (Emerald)' },
  { id: 'cyan', label: '💠 Xanh Băng (Cyan)' },
  { id: 'amber', label: '🍯 Vàng Hổ Phách (Amber)' },
  { id: 'purple', label: '🔮 Tím Không Gian (Purple)' },
  { id: 'light', label: '☁️ Thẻ Sáng Dịu (Light)' },
] as const;

const CARD_WIDTH_OPTIONS = [
  { id: 'standard', label: 'Chuẩn cân đối (Standard)' },
  { id: 'wide', label: 'Mở rộng (Wide)' },
  { id: 'full', label: 'Tràn viền tối đa (Full)' },
  { id: 'compact', label: 'Thu gọn tập trung (Compact)' },
] as const;

const BLOCK_MOTION_OPTIONS: { id: ComposedMotion; label: string }[] = [
  { id: 'pop', label: 'Bật nảy (pop)' },
  { id: 'rise', label: 'Trồi lên (rise)' },
  { id: 'slide', label: 'Trượt ngang (slide)' },
  { id: 'draw', label: 'Tự vẽ nét (draw)' },
  { id: 'type', label: 'Gõ chữ (type)' },
  { id: 'count', label: 'Nhảy số đếm (count)' },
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

  const [directorPanelOpen, setDirectorPanelOpen] = useState(true);
  const [blocksPanelOpen, setBlocksPanelOpen] = useState(true);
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
  const activeThemeLabel = extractVisualTheme(themeKey);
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

  return (
    <div className="space-y-3.5">
      {/* 1. Studio Guidance Banner */}
      <div className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-50 via-sky-50 to-violet-50 border border-indigo-200 text-[11px] text-indigo-950 flex items-start gap-2">
        <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <b>Studio Thiết Kế Mẫu Admin (2 chế độ kết hợp):</b> Bạn vừa có thể chọn{' '}
          <b>Biến thể Bố cục & Đạo diễn Cảnh</b> chuẩn, vừa có thể bật{' '}
          <b>Visual Canvas Kéo-Thả (Canva Mode)</b> ngay trên khung Preview 1080p bên dưới để lắp thêm khối công thức, số liệu nhảy đếm, biểu đồ, mũi tên hoặc tự kéo-thả phá cách bố cục rồi lưu thành Template riêng biệt!
        </p>
      </div>

      {/* 2. One-Touch Structural Blueprints when SceneType === COMPOSED */}
      {isComposed && (
        <div className="p-3 rounded-xl bg-gradient-to-br from-fuchsia-50/80 via-indigo-50/70 to-cyan-50/70 border border-indigo-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[11px] font-extrabold text-indigo-950 flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
              <span>6 Kiến Trúc Khung Xương Khác Biệt (Bấm 1 chạm rồi kéo-thả tùy biến):</span>
            </span>
            <span className="text-[10px] text-indigo-600 font-semibold">
              Mỗi kiến trúc có cấu trúc khối & hướng mũi tên hoàn toàn riêng
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ADMIN_COMPOSED_BLUEPRINTS.map((bp) => (
              <button
                key={bp.id}
                type="button"
                title={bp.hint}
                onClick={() => handleApplyComposedBlueprint(bp.id)}
                className="text-left p-2.5 rounded-xl bg-white hover:bg-indigo-600 hover:text-white border border-indigo-200 transition group cursor-pointer shadow-2xs"
              >
                <div className="text-[11px] font-bold leading-snug">{bp.label}</div>
                <div className="text-[9px] font-mono text-indigo-500 group-hover:text-indigo-200 mt-0.5">
                  {bp.badge}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Layout Variant Switcher for Fixed SceneTypes (2-4 distinct skeletons per engine) */}
      {variants.length > 1 && (
        <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-950 flex items-center gap-1.5">
              <LayoutTemplate className="w-3.5 h-3.5 text-indigo-600" />
              <span>Biến thể Bố cục Mặc định của Mẫu ({variants.length} kiểu khung):</span>
            </span>
            <span className="text-[10px] font-mono text-indigo-600">{activeVariant}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {variants.map((v) => {
              const active = activeVariant === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  title={v.hint}
                  onClick={() => applyDirectorPatch({ layoutVariant: v.id })}
                  className={`text-left px-2.5 py-2 rounded-lg border transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                      : 'bg-white hover:bg-indigo-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight">{v.label}</div>
                  <div className={`text-[9px] font-mono mt-0.5 ${active ? 'text-indigo-200' : 'text-slate-400'}`}>
                    {v.badge}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. LIVE INTERACTIVE VISUAL CANVAS (Remotion Player + Canva Drag/Resize/Snap Overlay) */}
      {!hidePlayer && previewScene && previewInputProps && (
        <div
          data-admin-visual-canvas="true"
          className="rounded-2xl border-2 border-indigo-500/40 bg-slate-950 overflow-hidden shadow-xl"
        >
          {/* Top Studio Header Bar */}
          <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
            <div className="flex items-center gap-2">
              <Eye className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-bold">
                Visual Canvas Preview ({getSceneTypeLabel(previewScene.type)} · Theme: {activeThemeLabel})
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-cyan-300">
                1920×1080 · {Math.round(previewDuration / 30)}s
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold flex items-center gap-1 cursor-pointer border border-slate-700"
              >
                {isPlaying ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
                <span>{isPlaying ? 'Tạm dừng để Kéo-Thả' : 'Chạy thử chuyển động'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !canvaDesignMode;
                  setCanvaDesignMode(next);
                  if (next) handlePausePlayer();
                }}
                className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer border transition ${
                  canvaDesignMode
                    ? 'bg-indigo-600 text-white border-indigo-400 shadow-xs'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <Move className="w-3 h-3" />
                <span>{canvaDesignMode ? 'Canva Kéo-Thả: ĐANG BẬT' : 'Bật Canva Kéo-Thả'}</span>
              </button>
            </div>
          </div>

          {/* Dedicated Lego Toolbar Host (never covers video headlines!) */}
          {canvaDesignMode && (
            <div
              ref={setToolbarHostEl}
              className="px-3 py-1.5 bg-slate-900/95 border-b border-slate-800 min-h-[38px] flex items-center"
            />
          )}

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
              style={{ width: '100%', height: '100%' }}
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

          {/* Frame Scrubber Bar */}
          <div className="px-3.5 py-2 bg-slate-900 border-t border-slate-800 flex items-center gap-3 text-[10px] text-slate-300">
            <span className="font-mono shrink-0 text-cyan-300">
              Frame {currentFrame}/{previewDuration - 1} ({(currentFrame / 30).toFixed(1)}s)
            </span>
            <input
              type="range"
              aria-label="Thanh tua khung hình xem trước"
              min={0}
              max={Math.max(1, previewDuration - 1)}
              value={Math.min(currentFrame, previewDuration - 1)}
              onChange={(e) => handleSeekFrame(Number(e.target.value))}
              className="flex-1 accent-indigo-500 cursor-pointer"
            />
            <span className="text-slate-400 hidden sm:inline">
              💡 Kéo trực tiếp các khối trên màn hình để đổi vị trí/kích thước, nhấp đúp để sửa chữ/LaTeX
            </span>
          </div>
        </div>
      )}

      {/* 5. Modular Block Assembly Palette & List (Native COMPOSED blocks OR Extra Lego blocks on any template) */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setBlocksPanelOpen((o) => !o)}
            className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            {blocksPanelOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            <Plus className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              {isComposed
                ? `Lắp ghép các Khối Thành Phần (${activeBlocks.length}/12 khối)`
                : `Chèn thêm Khối Lego Tự do lên Mẫu này (${activeBlocks.length}/12 khối bổ sung)`}
            </span>
          </button>
          <span className="text-[10px] text-slate-400">
            Bấm để chèn thêm Công thức, Con số nhảy, Biểu đồ, Câu hỏi, Trợ giảng...
          </span>
        </div>

        {blocksPanelOpen && (
          <div className="space-y-2.5 pt-1 border-t border-slate-100">
            {/* Quick Add Block Chips */}
            <div className="flex flex-wrap gap-1.5">
              {LEGO_BLOCK_PRESET_CATALOG.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={activeBlocks.length >= 12}
                  title={preset.label}
                  onClick={() => handleAddBlockFromPalette(preset.id)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <span>+ {preset.label}</span>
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
                    className={`p-2 rounded-lg border grid grid-cols-12 gap-2 items-center text-[11px] cursor-pointer ${
                      activeLegoPieceId === blk.id
                        ? 'bg-indigo-50/90 border-indigo-400'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="col-span-3 font-mono font-bold text-indigo-700 truncate">
                      #{idx + 1} · {blk.kind.toUpperCase()}
                    </div>
                    <div className="col-span-5">
                      {blk.kind === 'formula' ? (
                        <input
                          type="text"
                          value={blk.latex || ''}
                          placeholder="Mã LaTeX..."
                          onChange={(e) => handleUpdateBlockItem(idx, { latex: e.target.value })}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-[11px]"
                        />
                      ) : blk.kind === 'number' ? (
                        <div className="flex gap-1">
                          <input
                            type="number"
                            value={blk.value ?? 0}
                            onChange={(e) => handleUpdateBlockItem(idx, { value: Number(e.target.value) })}
                            className="w-20 px-1.5 py-1 rounded border border-slate-300 bg-white font-mono text-[11px]"
                          />
                          <input
                            type="text"
                            value={blk.unit || ''}
                            placeholder="Đơn vị"
                            onChange={(e) => handleUpdateBlockItem(idx, { unit: e.target.value })}
                            className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-300 bg-white text-[11px]"
                          />
                        </div>
                      ) : blk.kind === 'choice' ? (
                        <input
                          type="text"
                          value={blk.question || ''}
                          placeholder="Câu hỏi nhanh..."
                          onChange={(e) => handleUpdateBlockItem(idx, { question: e.target.value })}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                        />
                      ) : (
                        <input
                          type="text"
                          value={blk.text || ''}
                          placeholder="Nội dung khối..."
                          onChange={(e) => handleUpdateBlockItem(idx, { text: e.target.value })}
                          className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                        />
                      )}
                    </div>
                    <div className="col-span-3">
                      <select
                        value={blk.motion || 'pop'}
                        onChange={(e) =>
                          handleUpdateBlockItem(idx, { motion: e.target.value as ComposedMotion })
                        }
                        className="w-full px-1.5 py-1 rounded border border-slate-300 bg-white text-[10px] font-medium"
                      >
                        {BLOCK_MOTION_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        title="Xóa khối này khỏi mẫu"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveBlockItem(idx);
                        }}
                        className="p-1 rounded hover:bg-rose-100 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Structured Default Props & Card Style Editor */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-800 text-[11px]">
            Thuộc tính Mặc định & Giao diện Thẻ (Default Props — lưu trong slots)
          </span>
          <span className="text-[10px] text-slate-400">
            Áp dụng khi Writer/Producer chọn mẫu này
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Mô tả ngắn hiển thị trong Kho mẫu
            </label>
            <input
              type="text"
              aria-label="Mô tả ngắn của mẫu"
              value={parsed.description || ''}
              onChange={(e) => updateDescription(e.target.value)}
              placeholder="VD: Bảng biến đổi công thức 2 cột kèm đồ thị động"
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Thời lượng mặc định (giây)
            </label>
            <input
              type="number"
              min={1}
              max={120}
              aria-label="Thời lượng mặc định (giây)"
              value={durationSeconds}
              onChange={(e) => {
                const raw = e.target.value;
                updateDefaultProp('durationInFrames', raw === '' ? undefined : Number(raw) * 30);
              }}
              placeholder="VD: 6"
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Chất liệu Thẻ (cardTheme)
            </label>
            <select
              aria-label="Chất liệu Thẻ mặc định"
              value={String(dp.cardTheme || 'dark')}
              onChange={(e) => updateDefaultProp('cardTheme', e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
            >
              {CARD_THEME_OPTIONS.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Độ rộng Khung nội dung
            </label>
            <select
              aria-label="Độ rộng Khung nội dung"
              value={String(dp.cardWidth || 'standard')}
              onChange={(e) => updateDefaultProp('cardWidth', e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
            >
              {CARD_WIDTH_OPTIONS.map((cw) => (
                <option key={cw.id} value={cw.id}>
                  {cw.label}
                </option>
              ))}
            </select>
          </div>

          {/* SceneType-specific structured controls */}
          {sceneType === 'DATA_CHART' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Kiểu biểu đồ mặc định (chartType)
                </label>
                <select
                  aria-label="Kiểu biểu đồ mặc định"
                  value={String(dp.chartType || 'bar')}
                  onChange={(e) => updateDefaultProp('chartType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="bar">Biểu đồ cột (bar)</option>
                  <option value="line">Biểu đồ đường (line)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Nhãn trục hoành (xAxisLabel)
                </label>
                <input
                  type="text"
                  aria-label="Nhãn trục hoành mặc định"
                  value={String(dp.xAxisLabel || '')}
                  onChange={(e) => updateDefaultProp('xAxisLabel', e.target.value)}
                  placeholder="VD: Thời gian t (s)"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Nhãn trục tung (yAxisLabel)
                </label>
                <input
                  type="text"
                  aria-label="Nhãn trục tung mặc định"
                  value={String(dp.yAxisLabel || '')}
                  onChange={(e) => updateDefaultProp('yAxisLabel', e.target.value)}
                  placeholder="VD: Vận tốc v (m/s)"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'DIAGRAM_EXPLAINER' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Mô phỏng Khoa học SVG (svgType)
                </label>
                <select
                  aria-label="Loại mô hình SVG mặc định"
                  value={String(dp.svgType || 'circuit')}
                  onChange={(e) => updateDefaultProp('svgType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="circuit">⚡ Mạch điện kín & Định luật Ôm (circuit)</option>
                  <option value="optics">🔬 Thấu kính hội tụ & Tia Laser (optics)</option>
                  <option value="wave">🌊 Giao thoa Sóng tổng hợp (wave)</option>
                  <option value="pendulum">🕰️ Con lắc đơn & Lực kéo về (pendulum)</option>
                  <option value="atom">⚛️ Mô hình nguyên tử đa quỹ đạo (atom)</option>
                  <option value="cell">🧬 Mô hình tế bào & Bào quan (cell)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Tiêu đề sơ đồ mặc định
                </label>
                <input
                  type="text"
                  aria-label="Tiêu đề sơ đồ mặc định"
                  value={String(dp.diagramTitle || '')}
                  onChange={(e) => updateDefaultProp('diagramTitle', e.target.value)}
                  placeholder="VD: Đường truyền 3 tia sáng đặc biệt qua thấu kính hội tụ"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'GEOMETRY_SPACE' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Hình học mặc định (shapeType)
                </label>
                <select
                  aria-label="Hình học mặc định"
                  value={String(dp.shapeType || 'pythagoras_triangle')}
                  onChange={(e) => updateDefaultProp('shapeType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="pythagoras_triangle">Tam giác vuông Pytago</option>
                  <option value="cone_3d">Hình nón Không gian 3D (cone_3d)</option>
                  <option value="circle_trig">Đường tròn Lượng giác (circle_trig)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Công thức LaTeX mặc định
                </label>
                <input
                  type="text"
                  aria-label="Công thức hình học mặc định"
                  value={String(dp.formulaLatex || '')}
                  onChange={(e) => updateDefaultProp('formulaLatex', e.target.value)}
                  placeholder="a^2 + b^2 = c^2"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'MATH_FORMULA' && (
            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Công thức KaTeX mặc định (tự động nhận diện vẽ Đồ thị Parabol / Sóng / Mũ)
              </label>
              <input
                type="text"
                aria-label="Công thức KaTeX mặc định"
                value={String(dp.latex || '')}
                onChange={(e) => updateDefaultProp('latex', e.target.value)}
                placeholder="VD: y = ax^2 + bx + c  hoặc  u = A\\cos(\\omega t + \\varphi)"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
              />
            </div>
          )}

          {sceneType === 'CHEMICAL_REACTION' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Phương trình hóa học mặc định
                </label>
                <input
                  type="text"
                  aria-label="Phương trình hóa học mặc định"
                  value={String(dp.equation || '')}
                  onChange={(e) => updateDefaultProp('equation', e.target.value)}
                  placeholder="2H_2 + O_2 \\xrightarrow{t^\\circ} 2H_2O"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Điều kiện nhiệt độ / xúc tác
                </label>
                <input
                  type="text"
                  aria-label="Điều kiện phản ứng mặc định"
                  value={String(dp.condition || '')}
                  onChange={(e) => updateDefaultProp('condition', e.target.value)}
                  placeholder="VD: Đốt nóng 500°C"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Màu dung dịch sản phẩm (flaskColor)
                </label>
                <input
                  type="color"
                  aria-label="Màu dung dịch mặc định"
                  value={String(dp.flaskColor || '#38bdf8')}
                  onChange={(e) => updateDefaultProp('flaskColor', e.target.value)}
                  className="w-full h-8 border border-slate-300 rounded-lg px-1 bg-white cursor-pointer"
                />
              </div>
            </>
          )}

          {sceneType === 'STEM_QUIZ' && (
            <>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Câu hỏi mẫu mặc định
                </label>
                <input
                  type="text"
                  aria-label="Câu hỏi mẫu mặc định"
                  value={String(dp.question || '')}
                  onChange={(e) => updateDefaultProp('question', e.target.value)}
                  placeholder="VD: Đại lượng nào đặc trưng cho mức độ cản trở dòng điện?"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Gợi ý tư duy (bật giữa giờ đếm ngược)
                </label>
                <input
                  type="text"
                  aria-label="Gợi ý tư duy mặc định"
                  value={String(dp.hint || '')}
                  onChange={(e) => updateDefaultProp('hint', e.target.value)}
                  placeholder="VD: Nhớ lại định luật Ôm I = U/R"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'ALGORITHM_WALKTHROUGH' && (
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Ngôn ngữ lập trình mặc định
              </label>
              <select
                aria-label="Ngôn ngữ lập trình mặc định"
                value={String(dp.language || 'python')}
                onChange={(e) => updateDefaultProp('language', e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="cpp">C++</option>
              </select>
            </div>
          )}

          {sceneType === 'ILLUSTRATED_EXPLAINER' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Bố cục Icon khoa học</label>
                <select
                  aria-label="Bố cục minh họa mặc định"
                  value={String(dp.layout || 'focus')}
                  onChange={(e) => updateDefaultProp('layout', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="focus">Tâm điểm & Vệ tinh (focus)</option>
                  <option value="row">Dàn hàng ngang (row)</option>
                  <option value="cluster">Cụm phân tử (cluster)</option>
                  <option value="swarm">Đám mây hạt động (swarm)</option>
                  <option value="exchange">Trao đổi năng lượng (exchange)</option>
                  <option value="zoom">Phóng sâu đa tầng (zoom)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Không gian nền</label>
                <select
                  aria-label="Không gian nền mặc định"
                  value={String(dp.ambience || 'space')}
                  onChange={(e) => updateDefaultProp('ambience', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="space">Vũ trụ sâu (space)</option>
                  <option value="lab">Phòng thí nghiệm (lab)</option>
                  <option value="ocean">Đại dương xanh (ocean)</option>
                  <option value="cell">Sinh học / Tế bào (cell)</option>
                  <option value="sky">Nền sáng Xanh Pastel (sky)</option>
                  <option value="lilac">Nền sáng Tím Pastel (lilac)</option>
                </select>
              </div>
            </>
          )}

          {sceneType === 'COMPOSED' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Lưới chia khung (frame)</label>
                <select
                  aria-label="Khung bố cục mặc định"
                  value={String(dp.frame || 'split')}
                  onChange={(e) => updateDefaultProp('frame', e.target.value as ComposedFrame)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="center">Trung tâm 3 tầng (center)</option>
                  <option value="split">Chia đôi 2 cột (split)</option>
                  <option value="thirds">Chia 3 cột ngang (thirds)</option>
                  <option value="grid">Lưới 4 góc 2×2 (grid)</option>
                  <option value="sidebar">Khung chính + Cột phụ (sidebar)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Không gian nền</label>
                <select
                  aria-label="Không gian nền cảnh tự do"
                  value={String(dp.ambience || 'space')}
                  onChange={(e) => updateDefaultProp('ambience', e.target.value as FlatAmbience)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="space">Vũ trụ sâu (space)</option>
                  <option value="lab">Phòng thí nghiệm (lab)</option>
                  <option value="ocean">Đại dương xanh (ocean)</option>
                  <option value="cell">Sinh học / Tế bào (cell)</option>
                  <option value="sky">Nền sáng Xanh Pastel (sky)</option>
                  <option value="lilac">Nền sáng Tím Pastel (lilac)</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 7. Full Scene Director Presets (Sound BGM/SFX, AI Mascot, Spotlight, Pattern, Camera, Captions) */}
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <button
          type="button"
          onClick={() => setDirectorPanelOpen((o) => !o)}
          className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
        >
          {directorPanelOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <Clapperboard className="w-3.5 h-3.5 text-rose-600" />
          <span>Cấu hình Đạo Diễn Mặc Định (Âm thanh, Robot STEM, Spotlight, Họa tiết, Camera, Phụ đề)</span>
        </button>

        {directorPanelOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1.5 border-t border-slate-200/80">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Họa tiết lớp học (Pattern)
              </label>
              <select
                aria-label="Họa tiết lớp học mặc định"
                value={director.backdropPattern || 'none'}
                onChange={(e) => applyDirectorPatch({ backdropPattern: e.target.value as BackdropPatternId })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {BACKDROP_PATTERN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Bối cảnh nền ghi đè
              </label>
              <select
                aria-label="Bối cảnh nền ghi đè mặc định"
                value={director.ambienceOverride || ''}
                onChange={(e) =>
                  applyDirectorPatch({
                    ambienceOverride: (e.target.value || undefined) as FlatAmbience | undefined,
                  })
                }
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {AMBIENCE_OPTIONS.map((opt) => (
                  <option key={opt.id || 'auto'} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Góc máy Camera
              </label>
              <select
                aria-label="Góc máy Camera mặc định"
                value={director.cameraOverride || 'auto'}
                onChange={(e) => applyDirectorPatch({ cameraOverride: e.target.value as SceneCameraSetting })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {CAMERA_OVERRIDE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Hiệu ứng Chuyển cảnh vào
              </label>
              <select
                aria-label="Chuyển cảnh vào mặc định"
                value={director.transitionIn || 'none'}
                onChange={(e) => applyDirectorPatch({ transitionIn: e.target.value as SceneTransitionId })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {TRANSITION_IN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Âm thanh Đa lớp (BGM & SFX)
              </label>
              <select
                aria-label="Âm thanh Đa lớp mặc định"
                value={director.soundMode || 'auto'}
                onChange={(e) => applyDirectorPatch({ soundMode: e.target.value as SceneSoundMode })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {SOUND_MODE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Trợ lý Robot STEM
              </label>
              <select
                aria-label="Trợ lý Robot STEM mặc định"
                value={director.mascotMode || 'auto'}
                onChange={(e) => applyDirectorPatch({ mascotMode: e.target.value as SceneMascotMode })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {MASCOT_MODE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Nhấn Tiêu điểm & Bút dạ quang
              </label>
              <select
                aria-label="Nhấn Tiêu điểm mặc định"
                value={director.focusMode || 'auto'}
                onChange={(e) => applyDirectorPatch({ focusMode: e.target.value as SceneFocusMode })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {FOCUS_MODE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Kiểu Phụ đề (Captions)
              </label>
              <select
                aria-label="Kiểu Phụ đề mặc định"
                value={director.captionStyle || 'default'}
                onChange={(e) => applyDirectorPatch({ captionStyle: e.target.value as SceneCaptionStyle })}
                className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white font-medium"
              >
                {CAPTION_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 8. Validation Errors */}
      {validationErrors.length > 0 && (
        <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Cấu hình chưa hợp lệ — vui lòng sửa trước khi lưu:</span>
          </div>
          <ul className="list-disc pl-5 text-[11px] space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
