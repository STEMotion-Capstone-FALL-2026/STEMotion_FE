import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from './Backdrop';
import { BackdropPatternOverlay, computeSceneTransitionStyle } from './BackdropPatternOverlay';
import { CameraDrift } from './motion';
import { getSceneDirector } from './sceneDirector';
import { FLAT_FONT, FlatAmbience, paletteFor } from './theme';
import { arrivalTransform, useVariation, useVisualTheme } from './variation';
import { useLegoScene } from '../lego/LegoBlock';
import { captionSpace } from '../captions/captionSpace';
import './flat-stage.css';

/**
 * The shared shell that gives the original templates the flat-explainer look:
 * a saturated backdrop with specks and sparkles, the rounded display font, a
 * short pull-back as the scene arrives, and (through flat-stage.css) the
 * templates' charcoal panels, lines and grey text remapped onto the palette.
 *
 * Also applies per-scene Director overrides (ambience, backdrop pattern,
 * camera move, arrival, and entrance transition) when configured by Producer.
 */
export const FlatStage: React.FC<{
  ambience: FlatAmbience;
  /** Layout and padding classes from the template's former outer frame. */
  className?: string;
  cardTheme?: string;
  /** Off for a scene whose single card sits in the middle of the frame, far from the captions. */
  reserveCaptionSpace?: boolean;
  children: React.ReactNode;
}> = ({ ambience, className = '', cardTheme: propCardTheme, reserveCaptionSpace = true, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const arrive = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  const variation = useVariation();
  const theme = useVisualTheme();
  const { scene } = useLegoScene();
  const director = getSceneDirector(scene);

  const effectiveAmbience = director.ambienceOverride || ambience;
  const resolvedCardTheme = propCardTheme || (scene as any)?.cardTheme || 'dark';
  const palette = paletteFor(effectiveAmbience, variation.hueShift, theme);

  const arrivalMode =
    director.arrivalOverride === 'none'
      ? null
      : director.arrivalOverride && director.arrivalOverride !== 'auto'
      ? director.arrivalOverride
      : variation.arrival;

  const backdropTransform = arrivalMode ? arrivalTransform(arrivalMode, arrive, 0.06) : undefined;
  const contentTransform = arrivalMode ? arrivalTransform(arrivalMode, arrive, 0.04) : undefined;
  const transitionStyle = computeSceneTransitionStyle(director.transitionIn, frame, fps);
  const focusMode = director.focusMode || 'auto';
  const sceneDur = Math.max(30, scene?.durationInFrames || 180);
  const isStaticCamera = director.cameraOverride === 'static' || focusMode === 'off';
  const cameraMove = isStaticCamera
    ? null
    : director.cameraOverride &&
      director.cameraOverride !== 'auto' &&
      director.cameraOverride !== 'static'
    ? director.cameraOverride
    : variation.camera;

  const cameraZoom = focusMode === 'spotlight' ? 0.075 : 0.032;
  const cameraPan = focusMode === 'spotlight' ? 20 : 12;

  const spotlightWindow =
    focusMode === 'off' || palette.light
      ? 0
      : interpolate(
          frame,
          [0, Math.round(sceneDur * 0.2), Math.round(sceneDur * 0.8), sceneDur],
          [0, 1, 1, 0],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        ) * (focusMode === 'spotlight' ? 0.42 : 0.18);

  const innerContent = (
    <div
      data-theme={theme}
      data-card-theme={resolvedCardTheme}
      className={`flat-stage relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        fontFamily: FLAT_FONT,
        color: palette.text,
        transform: contentTransform,
        ...(reserveCaptionSpace ? captionSpace(director.captionStyle) : {}),
      }}
    >
      {children}
    </div>
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden', ...transitionStyle }}>
      <AbsoluteFill style={{ transform: backdropTransform }}>
        <Backdrop
          ambience={effectiveAmbience}
          seed={variation.backdropSeed || effectiveAmbience}
          hueShift={variation.hueShift}
          theme={theme}
        />
        <BackdropPatternOverlay pattern={director.backdropPattern} light={palette.light} />
      </AbsoluteFill>
      {spotlightWindow > 0.01 && (
        <AbsoluteFill
          data-spotlight-vignette={focusMode}
          style={{
            pointerEvents: 'none',
            background:
              'radial-gradient(ellipse 64% 60% at 50% 50%, rgba(0,0,0,0) 42%, rgba(2,6,23,0.88) 100%)',
            opacity: spotlightWindow,
          }}
        />
      )}
      {cameraMove ? (
        <CameraDrift durationInFrames={sceneDur} zoom={cameraZoom} pan={cameraPan} move={cameraMove}>
          {innerContent}
        </CameraDrift>
      ) : (
        innerContent
      )}
    </AbsoluteFill>
  );
};
