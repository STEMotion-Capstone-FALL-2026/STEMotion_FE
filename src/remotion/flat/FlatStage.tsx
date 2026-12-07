import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from './Backdrop';
import { BackdropPatternOverlay, computeSceneTransitionStyle } from './BackdropPatternOverlay';
import { CameraDrift } from './motion';
import { getSceneDirector } from './sceneDirector';
import { FLAT_FONT, FlatAmbience, paletteFor } from './theme';
import { arrivalTransform, useVariation, useVisualTheme } from './variation';
import { useLegoScene } from '../lego/LegoBlock';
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
  children: React.ReactNode;
}> = ({ ambience, className = '', cardTheme: propCardTheme, children }) => {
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
  const cameraMove =
    director.cameraOverride && director.cameraOverride !== 'auto' && director.cameraOverride !== 'static'
      ? director.cameraOverride
      : null;

  const innerContent = (
    <div
      data-theme={theme}
      data-card-theme={resolvedCardTheme}
      className={`flat-stage relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        fontFamily: FLAT_FONT,
        color: palette.text,
        transform: contentTransform,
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
      {cameraMove ? (
        <CameraDrift durationInFrames={scene?.durationInFrames || 180} zoom={0.035} pan={16} move={cameraMove}>
          {innerContent}
        </CameraDrift>
      ) : (
        innerContent
      )}
    </AbsoluteFill>
  );
};
