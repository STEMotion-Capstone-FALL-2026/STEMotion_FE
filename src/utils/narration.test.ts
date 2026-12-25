import { describe, expect, it } from 'vitest';
import { SYNC_NARRATION, unsyncedNarrationMessage, unsyncedNarrationScenes, withPreviewAudio } from './narration';

const words = (...texts: string[]) => texts.map((text) => ({ text, start: 0, end: 0.5 }));

describe('unsyncedNarrationScenes', () => {
  it('accepts captions that spell the narration, whatever the spacing', () => {
    expect(
      unsyncedNarrationScenes([
        { narration: 'Định luật Ôm.', captionWords: words('Định', 'luật', 'Ôm.') },
        { narration: 'U = I R', captionWords: words('U', '=', 'IR') },
      ])
    ).toEqual([]);
  });

  it('skips scenes without narration', () => {
    expect(unsyncedNarrationScenes([{ narration: '' }, { narration: '   ' }, {}])).toEqual([]);
  });

  it('flags missing, empty, malformed and out-of-date captions', () => {
    expect(
      unsyncedNarrationScenes([
        { narration: 'Có lời', captionWords: words('Có', 'lời') },
        { narration: 'Có lời' },
        { narration: 'Có lời', captionWords: [] },
        { narration: 'Có lời', captionWords: [{ text: null }] },
        { narration: 'Lời đã sửa', captionWords: words('Lời', 'cũ') },
      ])
    ).toEqual([2, 3, 4, 5]);
  });

  it('names the scenes in the notice', () => {
    expect(unsyncedNarrationMessage([2, 5])).toContain('Còn 2 cảnh');
    expect(unsyncedNarrationMessage([2, 5])).toContain('cảnh 2, 5');
    expect(unsyncedNarrationMessage([2, 5])).toContain(`"${SYNC_NARRATION}"`);
  });
});

describe('withPreviewAudio', () => {
  const script = {
    scenes: [
      { id: 'a', narration: 'Một' },
      { id: 'b', narration: 'Hai', narrationAudioUrl: 'https://own.mp3' },
      { id: 'c', narration: 'Ba' },
    ],
  } as any;

  it('keeps the same script when no audio was fetched', () => {
    expect(withPreviewAudio(script, {})).toBe(script);
  });

  it('gives fetched audio to scenes without their own, never replacing it', () => {
    const played = withPreviewAudio(script, { a: 'blob:a', b: 'blob:b' });
    expect(played.scenes.map((sc: any) => sc.narrationAudioUrl)).toEqual(['blob:a', 'https://own.mp3', undefined]);
    expect(script.scenes[0].narrationAudioUrl).toBeUndefined();
  });
});
