'use client';

import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { ComposedProps } from '@/types/stem';
import { Backdrop } from '../flat/Backdrop';
import { BackdropPatternOverlay, computeSceneTransitionStyle } from '../flat/BackdropPatternOverlay';
import { CameraDrift } from '../flat/motion';
import { getSceneDirector } from '../flat/sceneDirector';
import { FLAT_FONT, accentAt, paletteFor } from '../flat/theme';
import { arrivalTransform, useVariation, useVisualTheme } from '../flat/variation';
import { BlockContext, Overlay, SlottedBlock } from './blocks';
import { OVERLAY_KINDS, layoutBlocks, timeBlocks } from './layout';

/** Blocks beyond this are ignored; the validator rejects them before they get here. */
export const MAX_COMPOSED_BLOCKS = 12;

/**
 * A scene built from blocks rather than a fixed template: the frame divides
 * the screen into slots, each block sits in a slot and enters on a word of
 * the narration. Arrows and highlights are drawn over the blocks they refer to.
 */
export const ComposedScene: React.FC<ComposedProps> = (props) => {
  const {
    id,
    frame: screenFrame = 'center',
    ambience = 'space',
    blocks,
    narration = '',
    durationInFrames = 240,
    customFontSize,
    cardScale,
    cardTheme = 'dark',
    cardWidth = 'standard',
  } = props;

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const variation = useVariation(id);
  const theme = useVisualTheme();
  const director = getSceneDirector(props);

  const effectiveAmbience = director.ambienceOverride || ambience;
  const palette = paletteFor(effectiveAmbience, variation.hueShift, theme);
  const arrive = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });

  const arrivalMode =
    director.arrivalOverride === 'none'
      ? null
      : director.arrivalOverride && director.arrivalOverride !== 'auto'
      ? director.arrivalOverride
      : variation.arrival;

  const isStaticCamera = director.cameraOverride === 'static';
  const cameraMove =
    director.cameraOverride && director.cameraOverride !== 'auto' && director.cameraOverride !== 'static'
      ? director.cameraOverride
      : variation.camera;
  const transitionStyle = computeSceneTransitionStyle(director.transitionIn, frame, fps);

  const list = useMemo(() => (Array.isArray(blocks) ? blocks.slice(0, MAX_COMPOSED_BLOCKS) : []), [blocks]);
  const timed = useMemo(() => timeBlocks(list, narration, durationInFrames), [list, narration, durationInFrames]);
  const rects = useMemo(() => layoutBlocks(screenFrame, timed, cardWidth), [screenFrame, timed, cardWidth]);

  const ctx: BlockContext = {
    palette,
    accent: (i) => accentAt(i + variation.accentShift, theme),
    tone: palette.light ? palette.sky[2] : palette.sky[1],
    cardTheme,
    fontScale: customFontSize ? customFontSize / 30 : 1,
    cardScale: cardScale || 1,
    cardWidth,
  };

  return (
    <AbsoluteFill style={{ overflow: 'hidden', fontFamily: FLAT_FONT, ...transitionStyle }}>
      <AbsoluteFill style={{ transform: arrivalMode ? arrivalTransform(arrivalMode, arrive, 0.08) : undefined }}>
        <CameraDrift
          durationInFrames={durationInFrames}
          zoom={isStaticCamera ? 0 : 0.03}
          pan={isStaticCamera ? 0 : 10}
          move={cameraMove}
        >
          <Backdrop
            ambience={effectiveAmbience}
            seed={variation.backdropSeed || effectiveAmbience}
            hueShift={variation.hueShift}
            theme={theme}
          />
          <BackdropPatternOverlay pattern={director.backdropPattern} light={palette.light} />
        </CameraDrift>
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: arrivalMode ? arrivalTransform(arrivalMode, arrive, 0.06) : undefined }}>
        <CameraDrift
          durationInFrames={durationInFrames}
          zoom={isStaticCamera ? 0 : 0.025}
          pan={0}
          move={cameraMove}
        >
          {timed
            .filter((t) => !OVERLAY_KINDS.includes(t.block.kind))
            .map((t) => {
              const rect = rects.get(t.block.id);
              return rect ? <SlottedBlock key={t.block.id} t={t} rect={rect} ctx={ctx} /> : null;
            })}
          {timed
            .filter((t) => OVERLAY_KINDS.includes(t.block.kind))
            .map((t) => (
              <Overlay key={t.block.id} t={t} rects={rects} ctx={ctx} />
            ))}
        </CameraDrift>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
