import type { SceneData } from '../../types/stem';

export type SoundEffectId = 'ambientPad' | 'whoosh' | 'pop' | 'tick' | 'ding';

const SAMPLE_RATE = 22050;
const sfxCache = new Map<SoundEffectId, string>();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

/**
 * Encodes normalized [-1, 1] mono PCM samples into a standard 16-bit WAV data URI.
 * Works offline in both browser @remotion/player and Headless Chromium / FFmpeg render workers.
 */
export function encodeWavDataUri(samples: Float32Array, sampleRate = SAMPLE_RATE): string {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return `data:audio/wav;base64,${toBase64(new Uint8Array(buffer))}`;
}

function synthesizeSound(id: SoundEffectId): Float32Array {
  if (id === 'ambientPad') {
    // 6.0s warm Kurzgesagt-inspired Cmaj9 synth pad with smooth cosine loop envelope
    const durationSec = 6.0;
    const len = Math.floor(SAMPLE_RATE * durationSec);
    const out = new Float32Array(len);
    const freqs = [
      { f: 65.41, amp: 0.16 },  // C2 warm bass
      { f: 130.81, amp: 0.24 }, // C3 root
      { f: 196.0, amp: 0.19 },  // G3 fifth
      { f: 246.94, amp: 0.13 }, // B3 major 7th
      { f: 293.66, amp: 0.12 }, // D4 9th
      { f: 329.63, amp: 0.10 }, // E4 third
    ];
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const lfo = 0.82 + 0.18 * Math.sin((2 * Math.PI * t) / 3.0);
      let sample = 0;
      for (let k = 0; k < freqs.length; k++) {
        const { f, amp } = freqs[k];
        const detune = 1 + (k % 2 === 0 ? 0.0012 : -0.0012);
        sample += amp * Math.sin(2 * Math.PI * f * detune * t + k * 0.6);
      }
      // Smooth 0.4s cosine fade at loop start & end so 6s Loop never clicks
      let env = 1;
      if (t < 0.4) {
        env = 0.5 * (1 - Math.cos((Math.PI * t) / 0.4));
      } else if (t > durationSec - 0.4) {
        env = 0.5 * (1 - Math.cos((Math.PI * (durationSec - t)) / 0.4));
      }
      out[i] = sample * lfo * env * 0.7;
    }
    return out;
  }

  if (id === 'whoosh') {
    // 0.24s soft low-passed air whoosh + gentle sub pitch glide
    const durationSec = 0.24;
    const len = Math.floor(SAMPLE_RATE * durationSec);
    const out = new Float32Array(len);
    let seed = 1337;
    let lp1 = 0;
    let lp2 = 0;
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const p = t / durationSec;
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 1073741823.5) - 1;
      const cutoff = 0.08 + 0.22 * Math.sin(Math.PI * p);
      lp1 += cutoff * (white - lp1);
      lp2 += cutoff * (lp1 - lp2);

      const glideFreq = 210 - 115 * p;
      phase += (2 * Math.PI * glideFreq) / SAMPLE_RATE;
      const sub = Math.sin(phase) * 0.35;

      const env = Math.sin(Math.PI * p) ** 1.4;
      out[i] = (lp2 * 0.85 + sub) * env * 0.75;
    }
    return out;
  }

  if (id === 'pop') {
    // 0.11s warm marimba harmonic pluck for formula/step reveals
    const durationSec = 0.11;
    const len = Math.floor(SAMPLE_RATE * durationSec);
    const out = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const freq = 480 + 140 * Math.exp(-55 * t);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.004);
      const decay = Math.exp(-34 * t);
      const wave = Math.sin(phase) * 0.72 + Math.sin(phase * 2) * 0.22;
      out[i] = wave * attack * decay * 0.7;
    }
    return out;
  }

  if (id === 'tick') {
    // 0.055s crisp wooden quiz countdown tick
    const durationSec = 0.055;
    const len = Math.floor(SAMPLE_RATE * durationSec);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.002);
      const decay = Math.exp(-75 * t);
      const wave =
        Math.sin(2 * Math.PI * 920 * t) * 0.65 +
        Math.sin(2 * Math.PI * 1480 * t) * 0.35;
      out[i] = wave * attack * decay * 0.65;
    }
    return out;
  }

  // 'ding': 0.50s celebratory major-triad sparkle chime for STEM Quiz reveal
  const durationSec = 0.5;
  const len = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(len);
  const notes = [
    { f: 523.25, delay: 0.0, amp: 0.32 },   // C5
    { f: 659.25, delay: 0.022, amp: 0.28 }, // E5
    { f: 783.99, delay: 0.044, amp: 0.26 }, // G5
    { f: 1046.5, delay: 0.066, amp: 0.24 }, // C6
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    let sample = 0;
    for (const n of notes) {
      if (t >= n.delay) {
        const dt = t - n.delay;
        const att = Math.min(1, dt / 0.005);
        const dec = Math.exp(-7.2 * dt);
        sample += n.amp * (Math.sin(2 * Math.PI * n.f * dt) + 0.18 * Math.sin(4 * Math.PI * n.f * dt)) * att * dec;
      }
    }
    const tailFade = t > durationSec - 0.06 ? (durationSec - t) / 0.06 : 1;
    out[i] = sample * tailFade * 0.85;
  }
  return out;
}

export function getSoundDataUri(id: SoundEffectId): string {
  const cached = sfxCache.get(id);
  if (cached) return cached;
  const uri = encodeWavDataUri(synthesizeSound(id));
  sfxCache.set(id, uri);
  return uri;
}

export interface SfxCue {
  id: Exclude<SoundEffectId, 'ambientPad'>;
  fromFrame: number;
  durationInFrames: number;
  volume: number;
}

/**
 * Computes deterministic frame cues for micro-SFX inside a scene so visual reveals
 * (transitions, formula steps, timeline stages, reaction completion, quiz countdown & reveal)
 * feel tactile and alive.
 */
export function computeSceneSfxCues(
  scene: SceneData,
  sceneIndex: number,
  fps = 30
): SfxCue[] {
  const dur = Math.max(30, scene.durationInFrames || 150);
  const cues: SfxCue[] = [];

  // 1. Soft scene transition whoosh (on scene changes or energetic TitleHero intro)
  if (sceneIndex > 0 || scene.type === 'TITLE_HERO') {
    cues.push({
      id: 'whoosh',
      fromFrame: scene.type === 'TITLE_HERO' && sceneIndex === 0 ? 2 : 0,
      durationInFrames: Math.min(12, dur),
      volume: scene.type === 'TITLE_HERO' ? 0.2 : 0.16,
    });
  }

  // 2. Template-specific tactile beats
  if (scene.type === 'STEM_QUIZ') {
    const revealFrame =
      scene.motionVersion === 1 ? Math.round((dur - 1) * 0.65) : Math.min(dur - 15, 100);
    for (let sec = 3; sec >= 1; sec--) {
      const tickFrame = revealFrame - sec * fps;
      if (tickFrame >= 12 && tickFrame < dur - 6) {
        cues.push({
          id: 'tick',
          fromFrame: tickFrame,
          durationInFrames: 6,
          volume: 0.22,
        });
      }
    }
    if (revealFrame >= 15 && revealFrame < dur - 6) {
      cues.push({
        id: 'ding',
        fromFrame: revealFrame,
        durationInFrames: Math.min(20, dur - revealFrame),
        volume: 0.28,
      });
    }
    return cues;
  }

  if (scene.type === 'MATH_FORMULA') {
    const count = Math.min(3, Math.max(1, scene.steps?.length || 3));
    for (let i = 0; i < count; i++) {
      const f =
        scene.motionVersion === 1
          ? Math.round(14 + ((dur * 0.58) / count) * i)
          : 15 + i * 15;
      if (f > 4 && f < dur - 10) {
        cues.push({ id: 'pop', fromFrame: f, durationInFrames: 8, volume: 0.16 });
      }
    }
    return cues;
  }

  if (scene.type === 'PROCESS_TIMELINE') {
    const count = Math.min(4, Math.max(1, scene.stages?.length || 3));
    for (let i = 0; i < count; i++) {
      const f = Math.round(14 + ((dur * 0.62) / count) * i);
      if (f > 4 && f < dur - 10) {
        cues.push({ id: 'pop', fromFrame: f, durationInFrames: 8, volume: 0.15 });
      }
    }
    return cues;
  }

  if (scene.type === 'CHEMICAL_REACTION' || scene.type === 'COMPARISON_SPLIT' || scene.type === 'DATA_CHART') {
    const f1 = Math.min(dur - 15, 18);
    const f2 = Math.min(dur - 15, Math.round(dur * 0.42));
    if (f1 > 4) cues.push({ id: 'pop', fromFrame: f1, durationInFrames: 8, volume: 0.15 });
    if (f2 > f1 + 12) cues.push({ id: 'pop', fromFrame: f2, durationInFrames: 8, volume: 0.15 });
  }

  return cues;
}

/**
 * Frame-accurate auto-ducking volume curve for the ambient STEM background music bed.
 * Ducks softly to ~7.5% under active voiceover and swells gently to ~14.5% across
 * scene transition bridges or silent visual moments.
 */
export function computeAutoDuckedBgmVolume(
  rawScenes: SceneData[],
  globalFrame: number,
  totalDurationInFrames: number,
  getSoundMode: (scene: SceneData) => string | undefined
): number {
  const scenes = (rawScenes || []).filter((s): s is SceneData => Boolean(s));
  if (!scenes.length || totalDurationInFrames <= 0) return 0;

  let cursor = 0;
  let activeScene = scenes[scenes.length - 1];
  let localFrame = 0;
  let sceneDur = activeScene?.durationInFrames || 150;

  for (const sc of scenes) {
    const d = Math.max(1, sc.durationInFrames || 150);
    if (globalFrame < cursor + d) {
      activeScene = sc;
      localFrame = globalFrame - cursor;
      sceneDur = d;
      break;
    }
    cursor += d;
  }

  if (!activeScene) return 0;
  const mode = getSoundMode(activeScene) || 'auto';
  if (mode === 'muted' || mode === 'sfx-only') return 0;

  const hasVoice = Boolean(
    activeScene.narrationAudioUrl || (activeScene.narration && activeScene.narration.trim().length > 0)
  );
  const baseVol = hasVoice ? 0.075 : 0.145;

  // Swell slightly during the 10-frame bridge between scenes so cuts feel cohesive
  const distFromEdge = Math.min(localFrame, Math.max(0, sceneDur - localFrame));
  const bridgeBoost = hasVoice && distFromEdge < 10 ? ((10 - distFromEdge) / 10) * 0.045 : 0;

  // Global video fade-in (first 15 frames) and fade-out (last 24 frames)
  const masterIn = Math.min(1, Math.max(0, globalFrame / 15));
  const masterOut = Math.min(1, Math.max(0, (totalDurationInFrames - globalFrame) / 24));

  return Number(((baseVol + bridgeBoost) * Math.min(masterIn, masterOut)).toFixed(4));
}
