'use client';

import React from 'react';
import { AbsoluteFill, Audio, Series, interpolate } from 'remotion';
import { STEMScript, SceneData } from '@/types/stem';
import { TitleHeroReveal } from './TitleHeroReveal';
import { MathFormulaStep } from './MathFormulaStep';
import { DiagramExplainer } from './DiagramExplainer';
import { DataChartVisual } from './DataChartVisual';
import { AlgorithmWalkthrough } from './AlgorithmWalkthrough';
import { STEMQuizCard } from './STEMQuizCard';
import { OutroCard } from './OutroCard';
import { ChemicalReaction } from './ChemicalReaction';
import { ComparisonSplit } from './ComparisonSplit';
import { ProcessTimeline } from './ProcessTimeline';
import { GeometrySpace } from './GeometrySpace';
import { IllustratedExplainer } from './IllustratedExplainer';
import { ComposedScene } from '../composed/ComposedScene';
import { CinematicScene } from '../director/CinematicScene';
import { paletteFor } from '../flat/theme';
import { SceneSeedContext, VideoSeedContext, extractVisualTheme } from '../flat/variation';
import { LegoSceneProvider } from '../lego/LegoBlock';
import { CaptionTrack } from '../captions/CaptionTrack';
import { getSceneDirector } from '../flat/sceneDirector';
import { StemLayer, StemStage } from '../stem/StemLayer';
import { readStemOverlay } from '../stem/stemOverlay';
import { LessonProgressBar } from './LessonProgressBar';
import { SceneSfxTrack, VideoAmbientBgm } from '../audio/SoundDesignLayer';
import { StemMascotCompanion } from '../mascot/StemMascotCompanion';

const renderRawSceneComponent = (scene: SceneData) => {
  if (scene.visualPlan) return <CinematicScene plan={scene.visualPlan} />;
  switch (scene.type) {
    case 'TITLE_HERO':
      return <TitleHeroReveal {...scene} />;
    case 'MATH_FORMULA':
      return <MathFormulaStep {...scene} />;
    case 'DIAGRAM_EXPLAINER':
      return <DiagramExplainer {...scene} />;
    case 'DATA_CHART':
      return <DataChartVisual {...scene} />;
    case 'ALGORITHM_WALKTHROUGH':
      return <AlgorithmWalkthrough {...scene} />;
    case 'STEM_QUIZ':
      return <STEMQuizCard {...scene} />;
    case 'OUTRO':
      return <OutroCard {...scene} />;
    case 'CHEMICAL_REACTION':
      return <ChemicalReaction {...scene} />;
    case 'COMPARISON_SPLIT':
      return <ComparisonSplit {...scene} />;
    case 'PROCESS_TIMELINE':
      return <ProcessTimeline {...scene} />;
    case 'GEOMETRY_SPACE':
      return <GeometrySpace {...scene} />;
    case 'ILLUSTRATED_EXPLAINER':
      return <IllustratedExplainer {...scene} />;
    case 'COMPOSED':
      return <ComposedScene {...scene} />;
    default:
      return null;
  }
};

export const renderSceneComponent = (scene: SceneData) => {
  const content = renderRawSceneComponent(scene);
  if (!content) return null;
  return <LegoSceneProvider scene={scene}>{content}</LegoSceneProvider>;
};

export const SafeAudio: React.FC<{ src?: string | null; durationInFrames?: number }> = ({
  src,
  durationInFrames,
}) => {
  const [failedSource, setFailedSource] = React.useState<string | null>(null);
  if (!src || src === failedSource) return null;

  const volumeEnvelope =
    typeof durationInFrames === 'number' && durationInFrames > 16
      ? (f: number) => {
          const fadeIn = interpolate(f, [0, 4], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const fadeOut = interpolate(f, [durationInFrames - 6, durationInFrames], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return Math.min(fadeIn, fadeOut);
        }
      : undefined;

  return (
    <Audio
      src={src}
      {...(volumeEnvelope ? { volume: volumeEnvelope } : {})}
      onError={(e) => {
        console.warn('[FullSTEMVideo] Narration audio failed to load:', src, e);
        setFailedSource(src);
      }}
    />
  );
};

export class SceneErrorBoundary extends React.Component<
  { scene: SceneData; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(previous: Readonly<typeof this.props>, previousState: Readonly<typeof this.state>) {
    if (previousState.hasError && this.state.hasError && previous.scene !== this.props.scene) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: any) {
    console.warn('[FullSTEMVideo] Scene render fallback for:', this.props.scene?.type, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center text-white p-12 select-none">
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center max-w-xl shadow-2xl">
            <span className="text-xs font-mono text-indigo-400 font-bold uppercase tracking-wider block mb-2">
              {this.props.scene?.type || 'SCENE'}
            </span>
            <h2 className="text-2xl font-bold text-slate-100 mb-3">{this.props.scene?.title || 'Phân cảnh STEM'}</h2>
            <p className="text-sm text-slate-400 leading-relaxed">{this.props.scene?.narration || 'Nội dung kiến thức phân cảnh.'}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const FullSTEMVideo: React.FC<{ script: STEMScript }> = ({ script }) => {
  const scenes = (script?.scenes || []).filter((s): s is SceneData => Boolean(s));
  const stem = React.useMemo(() => readStemOverlay(script?.stem), [script?.stem]);
  const rawWorkspaceId = script?.workspaceId || '';
  const presetTheme = (scenes[0] as any)?.visualThemePreset as string | undefined;
  const effectiveTheme = script?.visualTheme || presetTheme;
  const baseSeed = rawWorkspaceId.split('::')[0] || '';
  const videoSeed =
    effectiveTheme && effectiveTheme !== 'default'
      ? `${baseSeed}::${effectiveTheme}`
      : effectiveTheme === 'default'
        ? baseSeed
        : rawWorkspaceId;
  const themeId = React.useMemo(() => extractVisualTheme(videoSeed), [videoSeed]);
  const bridgePalette = React.useMemo(() => paletteFor('space', 0, themeId), [themeId]);

  return (
    // The workspace seeds the tint, accent order and arrival style, so every clip of a
    // department shares one look (the proposal's "consistent STEM clips"); scenes still
    // vary their camera move and composition side (flat/variation.ts).
    <VideoSeedContext.Provider value={videoSeed}>
      <AbsoluteFill
        style={{
          background: `linear-gradient(155deg, ${bridgePalette.sky[0]} 0%, ${bridgePalette.sky[1]} 55%, ${bridgePalette.sky[2]} 100%)`,
        }}
      >
        <Series>
          {scenes.map((scene, index) => {
            const narrationUrl = (scene as SceneData & { narrationAudioUrl?: string }).narrationAudioUrl;
            const sceneDuration = scene.durationInFrames || 150;
            const director = getSceneDirector(scene);

            return (
              <Series.Sequence key={scene.id} durationInFrames={sceneDuration}>
                <SceneErrorBoundary scene={scene}>
                  <StemStage
                    overlay={stem}
                    durationInFrames={sceneDuration}
                    isFirst={index === 0}
                    isLast={index === scenes.length - 1}
                  >
                    <SceneSeedContext.Provider value={scene.id}>
                      {renderSceneComponent(scene)}
                    </SceneSeedContext.Provider>
                  </StemStage>
                  {narrationUrl && <SafeAudio src={narrationUrl} durationInFrames={sceneDuration} />}
                  <SceneSfxTrack scene={scene} sceneIndex={index} />
                  {/* STEM chip on every scene, STEM opening on the first, STEM summary on the last. */}
                  <StemLayer
                    overlay={stem}
                    sceneId={scene.id}
                    durationInFrames={sceneDuration}
                    isFirst={index === 0}
                    isLast={index === scenes.length - 1}
                    gradeLevel={script?.gradeLevel}
                    subject={script?.subject}
                  />
                  <StemMascotCompanion
                    scene={scene}
                    overlay={stem}
                    durationInFrames={sceneDuration}
                    isFirst={index === 0}
                    isLast={index === scenes.length - 1}
                  />
                  {/* Word-timed captions, present when the worker aligned this scene with Whisper. */}
                  <CaptionTrack words={scene.captionWords} styleMode={director.captionStyle} />
                </SceneErrorBoundary>
              </Series.Sequence>
            );
          })}
        </Series>
        <VideoAmbientBgm scenes={scenes} />
        <LessonProgressBar scenes={scenes} theme={themeId} />
      </AbsoluteFill>
    </VideoSeedContext.Provider>
  );
};
