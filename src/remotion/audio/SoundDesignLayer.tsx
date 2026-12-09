import React, { useMemo, useState } from 'react';
import { Audio, Loop, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneData } from '../../types/stem';
import { getSceneDirector } from '../flat/sceneDirector';
import {
  computeAutoDuckedBgmVolume,
  computeSceneSfxCues,
  getSoundDataUri,
} from './soundDesign';

/**
 * Continuous auto-ducked ambient STEM background music bed across the full video.
 * Automatically lowers volume under active voiceover and mutes on scenes configured
 * with `soundMode: 'muted'` or `'sfx-only'`.
 */
export const VideoAmbientBgm: React.FC<{ scenes: SceneData[] }> = ({ scenes }) => {
  const [failed, setFailed] = useState(false);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalFrames = useMemo(
    () => scenes.reduce((sum, sc) => sum + Math.max(1, sc.durationInFrames || 150), 0),
    [scenes]
  );

  const anyBgmEnabled = useMemo(
    () =>
      scenes.some((sc) => {
        const mode = getSceneDirector(sc).soundMode || 'auto';
        return mode === 'auto' || mode === 'bgm-only';
      }),
    [scenes]
  );

  if (failed || !scenes.length || !anyBgmEnabled || totalFrames <= 0) {
    return null;
  }

  const loopFrames = Math.max(30, Math.round(6 * (fps || 30)));
  const currentVol = computeAutoDuckedBgmVolume(
    scenes,
    frame,
    totalFrames,
    (sc) => getSceneDirector(sc).soundMode
  );

  if (currentVol <= 0.0005) return null;

  return (
    <Loop durationInFrames={loopFrames} layout="none">
      <Audio
        src={getSoundDataUri('ambientPad')}
        volume={currentVol}
        onError={() => setFailed(true)}
      />
    </Loop>
  );
};

/**
 * Per-scene tactile micro-SFX cues (soft transition whoosh, step/formula pop,
 * quiz countdown ticks & celebratory reveal chime).
 */
export const SceneSfxTrack: React.FC<{
  scene: SceneData;
  sceneIndex: number;
}> = ({ scene, sceneIndex }) => {
  const [failed, setFailed] = useState(false);
  const { fps } = useVideoConfig();
  const mode = getSceneDirector(scene).soundMode || 'auto';

  const cues = useMemo(
    () => computeSceneSfxCues(scene, sceneIndex, fps || 30),
    [scene, sceneIndex, fps]
  );

  if (failed || (mode !== 'auto' && mode !== 'sfx-only') || cues.length === 0) {
    return null;
  }

  return (
    <>
      {cues.map((cue, idx) => (
        <Sequence
          key={`${cue.id}-${cue.fromFrame}-${idx}`}
          from={cue.fromFrame}
          durationInFrames={cue.durationInFrames}
          layout="none"
        >
          <Audio
            src={getSoundDataUri(cue.id)}
            volume={cue.volume}
            onError={() => setFailed(true)}
          />
        </Sequence>
      ))}
    </>
  );
};
