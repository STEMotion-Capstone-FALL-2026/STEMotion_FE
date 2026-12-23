import React, { useRef, useState, useEffect, useMemo } from 'react';
import { VIDEO_FONT } from '../lib/videoFont';
import { Player, PlayerRef } from '@remotion/player';
import { CaptionTrack } from '../remotion/captions/CaptionTrack';
import { getSceneDirector } from '../remotion/flat/sceneDirector';
import { STEMScript, SceneData, StemVideoOverlay } from '../types/stem';
import { FullSTEMVideo, SceneErrorBoundary, renderSceneComponent, SafeAudio } from '../remotion/compositions/FullSTEMVideo';
import { SceneSeedContext, VideoSeedContext } from '../remotion/flat/variation';
import { Play, Pause, RotateCcw, Sparkles, Maximize, Minimize, Volume2, VolumeX, AlertTriangle } from 'lucide-react';
import { CanvaInteractiveOverlay } from './CanvaInteractiveOverlay';
import { getSceneTypeLabel } from '../lib/sceneTypeLabels';

const SingleSceneRenderer: React.FC<{ scene: SceneData; workspaceId?: string }> = ({ scene, workspaceId }) => {
  const narrationUrl = (scene as any).narrationAudioUrl;

  return (
    <VideoSeedContext.Provider value={workspaceId || ''}>
      <SceneErrorBoundary key={scene.id} scene={scene}>
        <SceneSeedContext.Provider value={scene.id}>
          {renderSceneComponent(scene)}
        </SceneSeedContext.Provider>
        {narrationUrl && <SafeAudio src={narrationUrl} />}
        <CaptionTrack words={scene.captionWords} styleMode={getSceneDirector(scene).captionStyle} />
      </SceneErrorBoundary>
    </VideoSeedContext.Provider>
  );
};

interface RemotionPlayerWrapperProps {
  script: STEMScript;
  originalScenes?: SceneData[];
  activeSceneId?: string;
  onSceneChange?: (sceneId: string) => void;
  seekTimestampSec?: number | null;
  onSeekHandled?: () => void;
  onFrameUpdate?: (currentFrame: number, currentSec: number) => void;
  updateSceneProperty?: (updater: (s: any) => any) => void;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
  disabled?: boolean;
  /** STEM brief text drawn over the full-video preview, as the render draws it (remotion/stem). */
  stem?: StemVideoOverlay | null;
}

export const RemotionPlayerWrapper: React.FC<RemotionPlayerWrapperProps> = ({
  script,
  originalScenes,
  activeSceneId,
  onSceneChange,
  seekTimestampSec,
  onFrameUpdate,
  onSeekHandled,
  updateSceneProperty,
  activeLegoPieceId,
  onSelectLegoPiece,
  disabled = false,
  stem,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<PlayerRef>(null);
  const canvasStageRef = useRef<HTMLDivElement>(null);
  const quickBarRef = useRef<HTMLDivElement>(null);
  const skipAutoSeekSceneIdRef = useRef<string | null>(null);
  const suppressPauseSyncRef = useRef(false);
  const lastScrubFrameRef = useRef<number | null>(null);
  const [legoToolbarHost, setLegoToolbarHost] = useState<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isCanvaModeEnabled, setIsCanvaModeEnabled] = useState(true);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [viewMode, setViewMode] = useState<'FULL' | 'SINGLE'>('FULL');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const fps = script.fps && script.fps > 0 ? script.fps : 30;
  const editingCanvas = Boolean(updateSceneProperty && !disabled && isCanvaModeEnabled);
  const hasScenes = Boolean(script.scenes?.length);

  // Calculate total frames & voiceover audio readiness
  const scenes = script.scenes || [];
  const totalFrames = Math.max(1, scenes.reduce((sum, sc) => sum + (sc.durationInFrames || 150), 0));
  const narrationSceneCount = scenes.filter((sc) => Boolean(sc.narration?.trim())).length;
  const audioReadyCount = scenes.filter(
    (sc) => Boolean(sc.narration?.trim()) && Boolean((sc as SceneData & { narrationAudioUrl?: string }).narrationAudioUrl)
  ).length;
  const [localSceneId, setLocalSceneId] = useState<string>();
  const selectedSceneIndex = Math.max(
    0,
    scenes.findIndex((s) => s.id === (activeSceneId ?? localSceneId))
  );
  const selectedScene = scenes[selectedSceneIndex] || scenes[0];

  const sceneStart = scenes.slice(0, selectedSceneIndex).reduce((sum, scene) => sum + (scene.durationInFrames || 150), 0);
  const timelineOffset = viewMode === 'SINGLE' ? sceneStart : 0;

  const localFrame = viewMode === 'FULL' ? currentFrame - sceneStart : currentFrame;
  const showingSelectedScene = localFrame >= 0 && localFrame < (selectedScene?.durationInFrames || 150);

  const toggleMute = () => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unmute();
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };

  // Release timeline scrub state even if the pointer is released outside the slider
  useEffect(() => {
    if (!isScrubbing) return;
    const handleEndScrub = () => {
      setIsScrubbing(false);
      if (lastScrubFrameRef.current !== null) {
        const finalFrame = lastScrubFrameRef.current;
        lastScrubFrameRef.current = null;
        syncSceneToFrameRef.current(finalFrame);
      }
    };
    window.addEventListener('pointerup', handleEndScrub);
    window.addEventListener('pointercancel', handleEndScrub);
    return () => {
      window.removeEventListener('pointerup', handleEndScrub);
      window.removeEventListener('pointercancel', handleEndScrub);
    };
  }, [isScrubbing]);

  // Lắng nghe sự kiện Fullscreen của trình duyệt
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch((err) => {
        console.warn('Lỗi kích hoạt toàn màn hình:', err);
      });
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.warn('Lỗi thoát toàn màn hình:', err);
      });
    }
  };

  const onFrameUpdateRef = useRef(onFrameUpdate);
  useEffect(() => {
    onFrameUpdateRef.current = onFrameUpdate;
  }, [onFrameUpdate]);

  const findSceneAtFrame = (sceneList: SceneData[], frame: number): SceneData | undefined => {
    if (!sceneList.length) return undefined;
    const clamped = Math.max(0, frame);
    let cursor = 0;
    for (const sc of sceneList) {
      const dur = sc.durationInFrames || 150;
      if (clamped < cursor + dur) {
        return sc;
      }
      cursor += dur;
    }
    return sceneList[sceneList.length - 1];
  };

  const clampPlayerFrame = (rawFrame: number) => {
    const maxFrames = viewMode === 'FULL' ? totalFrames : (selectedScene?.durationInFrames || 150);
    return Math.min(Math.max(0, maxFrames - 1), Math.max(0, rawFrame));
  };

  const syncSceneToFrame = (frame: number) => {
    if (viewMode !== 'FULL') return;
    const targetScene = findSceneAtFrame(scenes, frame);
    if (!targetScene || targetScene.id === selectedScene?.id) return;
    if (activeSceneId !== undefined && !onSceneChange) return;
    if (skipAutoSeekSceneIdRef.current === targetScene.id) return;
    skipAutoSeekSceneIdRef.current = targetScene.id;
    setLocalSceneId(targetScene.id);
    onSceneChange?.(targetScene.id);
  };

  const syncSceneToFrameRef = useRef(syncSceneToFrame);
  syncSceneToFrameRef.current = syncSceneToFrame;

  const clampPlayerFrameRef = useRef(clampPlayerFrame);
  clampPlayerFrameRef.current = clampPlayerFrame;

  // Listen to frame update & playback state
  useEffect(() => {
    const current = playerRef.current;
    if (!current) return;

    const onFrame = () => {
      const frame = current.getCurrentFrame();
      setCurrentFrame(frame);
      if (!suppressPauseSyncRef.current && current.isPlaying()) {
        syncSceneToFrameRef.current(frame);
      }
      if (onFrameUpdateRef.current) {
        const timelineFrame = frame + timelineOffset;
        onFrameUpdateRef.current(timelineFrame, timelineFrame / fps);
      }
    };

    const onPlay = () => {
      setIsPlaying(true);
    };

    const onPause = () => {
      const frame = clampPlayerFrameRef.current(current.getCurrentFrame());
      setCurrentFrame(frame);
      setIsPlaying(false);
      if (!suppressPauseSyncRef.current) {
        syncSceneToFrameRef.current(frame);
      }
    };

    current.addEventListener('frameupdate', onFrame);
    current.addEventListener('play', onPlay);
    current.addEventListener('pause', onPause);
    current.addEventListener('ended', onPause);

    return () => {
      current.removeEventListener('frameupdate', onFrame);
      current.removeEventListener('play', onPlay);
      current.removeEventListener('pause', onPause);
      current.removeEventListener('ended', onPause);
    };
  }, [fps, hasScenes, timelineOffset]);

  const getPreviewFrameForScene = (sceneIndex: number, mode: 'FULL' | 'SINGLE') => {
    const sc = scenes[sceneIndex] || scenes[0];
    const dur = sc?.durationInFrames || 150;
    const settledLocal = !editingCanvas ? 0 : Math.min(Math.max(0, dur - 5), Math.max(60, Math.round(dur * (sc?.motionVersion === 1 ? 0.85 : 0.65))));
    if (mode === 'SINGLE') {
      return settledLocal;
    }
    let startFrame = 0;
    for (let i = 0; i < sceneIndex; i++) {
      startFrame += scenes[i]?.durationInFrames || 150;
    }
    return startFrame + settledLocal;
  };

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (playerRef.current.isPlaying()) {
      const frame = clampPlayerFrame(playerRef.current.getCurrentFrame());
      playerRef.current.pause();
      setCurrentFrame(frame);
      setIsPlaying(false);
      syncSceneToFrame(frame);
    } else {
      const maxFrames = viewMode === 'FULL' ? totalFrames : (selectedScene?.durationInFrames || 150);
      if (currentFrame >= maxFrames - 1) {
        syncSceneToFrame(0);
        playerRef.current.seekTo(0);
        setCurrentFrame(0);
      }
      try {
        const playResult: any = playerRef.current.play();
        if (playResult && typeof playResult.catch === 'function') {
          playResult.catch((err: any) => {
            console.warn('[RemotionPlayerWrapper] play() rejected:', err);
            setIsPlaying(false);
          });
        }
        setIsPlaying(true);
      } catch (err) {
        console.warn('[RemotionPlayerWrapper] play() threw error:', err);
        setIsPlaying(false);
      }
    }
  };

  const restartVideo = () => {
    if (!playerRef.current) return;
    syncSceneToFrame(0);
    playerRef.current.seekTo(0);
    setCurrentFrame(0);
    try {
      const playResult: any = playerRef.current.play();
      if (playResult && typeof playResult.catch === 'function') {
        playResult.catch((err: any) => {
          console.warn('[RemotionPlayerWrapper] restart play rejected:', err);
          setIsPlaying(false);
        });
      }
      setIsPlaying(true);
    } catch (err) {
      console.warn('[RemotionPlayerWrapper] restart play threw error:', err);
      setIsPlaying(false);
    }
  };

  const renderPlayerErrorFallback = () => (
    <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white select-none">
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 max-w-md shadow-2xl">
        <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <h4 className="font-bold text-slate-200 text-sm mb-1">Không thể phát hoạt cảnh này</h4>
        <p className="text-xs text-slate-400 mb-4">
          Có lỗi xảy ra khi hiển thị phân cảnh này. Vui lòng thử phát lại từ đầu hoặc kiểm tra lại nội dung phân cảnh.
        </p>
        <button
          type="button"
          onClick={() => {
            if (playerRef.current) {
              playerRef.current.seekTo(0);
              setCurrentFrame(0);
            }
          }}
          className="px-3 py-1.5 bg-brand-600 hover:bg-brand-500 rounded-lg text-xs font-bold text-white transition-all cursor-pointer"
        >
          Phát lại từ đầu
        </button>
      </div>
    </div>
  );

  const formatTime = (frameNum: number) => {
    const totalSec = Math.floor(frameNum / fps);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const baseWorkspaceId = (script.workspaceId || '').split('::')[0];
  const effectiveVisualTheme =
    script.visualTheme || ((script.scenes?.[0] as any)?.visualThemePreset as string | undefined);
  const previewWorkspaceId =
    effectiveVisualTheme && effectiveVisualTheme !== 'default'
      ? (baseWorkspaceId ? `${baseWorkspaceId}::${effectiveVisualTheme}` : `::${effectiveVisualTheme}`)
      : effectiveVisualTheme === 'default'
        ? baseWorkspaceId
        : script.workspaceId;
  const fullInputProps = useMemo(
    () => ({ script: { ...script, workspaceId: previewWorkspaceId, ...(stem !== undefined ? { stem } : {}) } }),
    [script, previewWorkspaceId, stem]
  );
  const singleInputProps = useMemo(
    () => ({ scene: selectedScene, workspaceId: previewWorkspaceId }),
    [selectedScene, previewWorkspaceId]
  );

  const prevViewModeRef = useRef(viewMode);
  const prevEditingCanvasRef = useRef(editingCanvas);

  // Seek player to active scene's settled frame when switching mode or scene so all Lego blocks are visible
  useEffect(() => {
    const viewModeChanged = prevViewModeRef.current !== viewMode;
    const editingChanged = prevEditingCanvasRef.current !== editingCanvas;
    prevViewModeRef.current = viewMode;
    prevEditingCanvasRef.current = editingCanvas;

    if (
      !viewModeChanged &&
      !editingChanged &&
      skipAutoSeekSceneIdRef.current &&
      skipAutoSeekSceneIdRef.current === selectedScene?.id
    ) {
      skipAutoSeekSceneIdRef.current = null;
      return;
    }
    skipAutoSeekSceneIdRef.current = null;

    if (playerRef.current) {
      const targetFrame = getPreviewFrameForScene(selectedSceneIndex, viewMode);
      suppressPauseSyncRef.current = true;
      try {
        playerRef.current.pause();
        playerRef.current.seekTo(targetFrame);
      } finally {
        suppressPauseSyncRef.current = false;
      }
      setCurrentFrame(targetFrame);
      setIsPlaying(false);
    }
  }, [viewMode, selectedScene?.id, editingCanvas]);

  // Keep the active scene button visible in the quick-bar as playback advances across scenes
  const didMountQuickBarRef = useRef(false);
  useEffect(() => {
    if (!didMountQuickBarRef.current) {
      didMountQuickBarRef.current = true;
      return;
    }
    const bar = quickBarRef.current;
    if (!bar || !selectedScene?.id) return;
    const activeBtn = bar.querySelector<HTMLElement>(
      `[data-quickbar-scene-id="${selectedScene.id.replace(/"/g, '\\"')}"]`
    );
    activeBtn?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, [selectedScene?.id]);

  // Handle external seek requests (e.g. from Reviewer comment click)
  useEffect(() => {
    const player = playerRef.current;
    if (!player || seekTimestampSec == null || !Number.isFinite(seekTimestampSec)) return;
    const target = Math.min(totalFrames - 1, Math.max(0, Math.round(seekTimestampSec * fps)));
    const sceneDuration = selectedScene?.durationInFrames || 150;
    if (viewMode === 'SINGLE' && (target < sceneStart || target >= sceneStart + sceneDuration)) {
      setViewMode('FULL');
      return;
    }
    const frame = target - timelineOffset;
    suppressPauseSyncRef.current = true;
    try {
      player.pause();
      player.seekTo(frame);
    } finally {
      suppressPauseSyncRef.current = false;
    }
    setCurrentFrame(frame);
    setIsPlaying(false);
    onSeekHandled?.();
  }, [seekTimestampSec, fps, totalFrames, viewMode, sceneStart, selectedScene?.durationInFrames, timelineOffset, onSeekHandled]);

  if (!selectedScene) return <div className="p-4 text-slate-500">Chưa có phân cảnh để xem trước.</div>;

  return (
    <div
      ref={containerRef}
      className={`transition-all ${
        isFullscreen
          ? 'fixed inset-0 z-50 bg-black flex flex-col justify-between'
          : 'bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col'
      }`}
    >
      {/* Player Top Bar */}
      <div className="px-4 py-2.5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
            <span className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-tight">
              REMOTION 4.0
            </span>
          </div>
          <span
            className="text-xs text-slate-400 truncate min-w-0 flex-1 font-medium"
            title={script.title}
          >
            {script.title}
          </span>
          <button
            type="button"
            onClick={toggleMute}
            className={`hidden 2xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border shrink-0 whitespace-nowrap cursor-pointer transition-colors ${
              isMuted
                ? 'bg-rose-950/60 text-rose-400 border-rose-800/60 hover:bg-rose-900/60'
                : audioReadyCount > 0 && audioReadyCount >= narrationSceneCount
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60 hover:bg-emerald-900/60'
                  : audioReadyCount > 0
                    ? 'bg-sky-950/60 text-sky-300 border-sky-800/60 hover:bg-sky-900/60'
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
            }`}
            title={
              isMuted
                ? 'Bật âm thanh thuyết minh'
                : audioReadyCount > 0
                  ? 'Tắt âm thanh thuyết minh (đã có giọng TTS thật đồng bộ với bản render)'
                  : 'Chưa tải audio TTS từ máy chủ. Bấm "Tải giọng đọc thật" trên thanh công cụ để phát giọng đọc.'
            }
          >
            {isMuted || audioReadyCount === 0 ? (
              <VolumeX className="w-3 h-3 shrink-0" />
            ) : (
              <Volume2 className="w-3 h-3 shrink-0" />
            )}
            <span>
              {isMuted
                ? 'Voiceover: TẮT'
                : audioReadyCount > 0 && audioReadyCount >= narrationSceneCount
                  ? 'Voiceover: TTS sẵn sàng'
                  : audioReadyCount > 0
                    ? `Voiceover: ${audioReadyCount}/${narrationSceneCount} cảnh`
                    : 'Voiceover: Chưa tải audio'}
            </span>
          </button>
        </div>

        {/* Switch Full Video vs Single Scene Mode & Canva Mode */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Nút Bật/Tắt chế độ tương tác Canva WYSIWYG */}
          {updateSceneProperty && (
            <button
              type="button"
              onClick={() => setIsCanvaModeEnabled(!isCanvaModeEnabled)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition-all border shrink-0 whitespace-nowrap cursor-pointer ${
                isCanvaModeEnabled
                  ? 'bg-brand-600/20 text-brand-400 border-brand-500/50'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
              title="Click trực tiếp lên video để sửa chữ, chỉnh cỡ như Canva"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-400 shrink-0" />
              <span>Canva Mode: {isCanvaModeEnabled ? 'BẬT' : 'TẮT'}</span>
            </button>
          )}

          <div className="bg-slate-900 p-0.5 rounded-lg border border-slate-800 flex items-center text-[11px] shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setViewMode('FULL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'FULL'
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Series ({Math.round(totalFrames / fps)}s)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SINGLE')}
              title={`Xem riêng cảnh hiện tại (${selectedScene?.type || 'Scene'})`}
              className={`px-2.5 py-1 rounded-md font-medium transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'SINGLE'
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Từng Scene
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Lego Mode Bar above the 16:9 canvas — fixed height prevents vertical jump when playing/scrubbing */}
      {updateSceneProperty && (
        <div
          ref={setLegoToolbarHost}
          data-testid="lego-toolbar-slot"
          className="relative z-30 h-10 bg-slate-950/95 border-b border-slate-800/90 px-3 flex items-center"
        />
      )}

      {/* Main Remotion Player Canvas */}
      <div
        ref={canvasStageRef}
        className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden"
      >
        {viewMode === 'FULL' ? (
          <Player
            ref={playerRef}
            component={FullSTEMVideo}
            durationInFrames={totalFrames}
            compositionWidth={1920}
            compositionHeight={1080}
            fps={fps}
            style={{
              width: '100%',
              height: '100%',
              fontFamily: VIDEO_FONT,
            }}
            inputProps={fullInputProps}
            controls={false}
            loop={false}
            errorFallback={renderPlayerErrorFallback}
          />
        ) : (
          <Player
            ref={playerRef}
            component={SingleSceneRenderer}
            durationInFrames={selectedScene?.durationInFrames || 150}
            compositionWidth={1920}
            compositionHeight={1080}
            fps={fps}
            style={{
              width: '100%',
              height: '100%',
              fontFamily: VIDEO_FONT,
            }}
            inputProps={singleInputProps}
            controls={false}
            loop={false}
            errorFallback={renderPlayerErrorFallback}
          />
        )}

        {/* Lớp Tương Tác Trực Tiếp Canva / Lego WYSIWYG phủ lên Canvas */}
        {isCanvaModeEnabled && updateSceneProperty && !isPlaying && !isScrubbing && showingSelectedScene && (
          <CanvaInteractiveOverlay
            key={selectedScene.id}
            scene={selectedScene}
            originalScene={originalScenes?.find((s) => s.id === selectedScene.id)}
            updateSceneProperty={updateSceneProperty}
            isPlaying={isPlaying}
            currentFrame={localFrame}
            stageContainerRef={canvasStageRef}
            toolbarHost={legoToolbarHost}
            activeLegoPieceId={activeLegoPieceId}
            onSelectLegoPiece={onSelectLegoPiece}
            disabled={disabled}
            onPauseVideo={() => {
              if (playerRef.current?.isPlaying()) {
                const frame = clampPlayerFrame(playerRef.current.getCurrentFrame());
                playerRef.current.pause();
                setCurrentFrame(frame);
                setIsPlaying(false);
                syncSceneToFrame(frame);
              }
            }}
          />
        )}
      </div>

      {/* Scene Navigation Quick-bar */}
      <div
        ref={quickBarRef}
        className="bg-slate-950/90 border-t border-slate-800 px-4 py-2 flex items-center gap-1.5 overflow-x-auto custom-scrollbar-dark text-xs"
      >
        <span className="text-slate-500 font-mono text-[11px] uppercase mr-1 whitespace-nowrap shrink-0">Phân cảnh:</span>
        {script.scenes.map((sc, idx) => {
          const isActive = selectedScene.id === sc.id;
          return (
            <button
              key={sc.id}
              data-quickbar-scene-id={sc.id}
              onClick={() => {
                skipAutoSeekSceneIdRef.current = null;
                setLocalSceneId(sc.id);
                onSceneChange?.(sc.id);
                if (playerRef.current) {
                  const target = getPreviewFrameForScene(idx, viewMode);
                  suppressPauseSyncRef.current = true;
                  try {
                    playerRef.current.pause();
                    playerRef.current.seekTo(target);
                  } finally {
                    suppressPauseSyncRef.current = false;
                  }
                  setCurrentFrame(target);
                  setIsPlaying(false);
                }
              }}
              title={`${idx + 1}. ${sc.title || getSceneTypeLabel(sc.type)} (${sc.type})`}
              className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-brand-600/30 text-brand-300 border border-brand-500/50 font-bold'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>{idx + 1}.</span>
              <span>{getSceneTypeLabel(sc.type)}</span>
              <span className="text-[10px] font-mono opacity-60">({Math.round((sc.durationInFrames || 150) / fps)}s)</span>
            </button>
          );
        })}
      </div>

      {/* Playback Control Bar */}
      <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Tạm dừng' : 'Phát video'}
            title={isPlaying ? 'Tạm dừng để bật Lego Mode chỉnh sửa' : 'Phát video'}
            className="w-9 h-9 rounded-xl bg-brand-600 hover:bg-brand-500 text-white flex items-center justify-center shadow-lg shadow-brand-500/30 transition-transform active:scale-95 shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={restartVideo}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="Xem lại từ đầu"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title={isMuted ? 'Bật âm thanh thuyết minh (Unmute)' : 'Tắt âm thanh (Mute)'}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </button>

          {/* Timecode */}
          <div className="font-mono text-xs text-slate-300 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 whitespace-nowrap shrink-0">
            <span className="text-brand-400 font-bold">{formatTime(currentFrame)}</span>
            <span className="text-slate-600 mx-1">/</span>
            <span className="text-slate-400">
              {formatTime(viewMode === 'FULL' ? totalFrames : selectedScene.durationInFrames || 150)}
            </span>
            <span className="text-slate-600 ml-1.5 font-light text-[10px] hidden sm:inline">
              (f: {currentFrame})
            </span>
          </div>
        </div>

        {/* Timeline Slider / Progress */}
        <div className="flex-1 min-w-[100px] mx-1">
          <input
            type="range"
            min={0}
            max={(viewMode === 'FULL' ? totalFrames : selectedScene.durationInFrames || 150) - 1}
            value={currentFrame}
            onPointerDown={() => {
              lastScrubFrameRef.current = null;
              setIsScrubbing(true);
            }}
            onChange={(e) => {
              const frame = parseInt(e.target.value, 10);
              lastScrubFrameRef.current = frame;
              syncSceneToFrame(frame);
              if (playerRef.current) {
                playerRef.current.seekTo(frame);
              }
              setCurrentFrame(frame);
            }}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 shrink-0 whitespace-nowrap">
          <span className="px-2 py-1 bg-slate-900 rounded border border-slate-800 font-mono text-[11px] hidden xl:inline-block">
            1080p • {fps}fps
          </span>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg border border-slate-700 font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            title={isFullscreen ? 'Thu nhỏ màn hình (Esc)' : 'Phóng to toàn màn hình'}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5 text-brand-400 shrink-0" /> : <Maximize className="w-3.5 h-3.5 text-brand-400 shrink-0" />}
            <span>{isFullscreen ? 'Thu Nhỏ' : 'Toàn Màn Hình'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
