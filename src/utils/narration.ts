import type { STEMScript } from '../types/stem';

export const WORDS_PER_SECOND = 2.2;

export function countNarrationWords(text?: string | null): number {
  return text?.match(/\S+/g)?.length ?? 0;
}

export function estimateNarrationSeconds(words: number, minimum: number, empty = 5): number {
  return words > 0 ? Math.max(minimum, Math.ceil(words / WORDS_PER_SECOND) + 1) : empty;
}

type CaptionedScene = {
  narration?: string | null;
  captionWords?: { text?: string | null }[] | null;
};

const squeeze = (text: string) => text.replace(/\s+/g, '');

/**
 * 1-based positions of the narrated scenes whose captions are missing or no longer spell the
 * narration (it was edited after the last "Khớp giọng đọc"). Forced alignment returns exactly the
 * narration's characters, so only whitespace is ignored. Mirrors the server's NARRATION_NOT_SYNCED.
 */
export function unsyncedNarrationScenes(scenes: CaptionedScene[]): number[] {
  const unsynced: number[] = [];
  scenes.forEach((scene, index) => {
    const narration = squeeze(scene.narration ?? '');
    if (!narration) return;
    const words = scene.captionWords;
    const synced =
      Array.isArray(words) &&
      words.length > 0 &&
      words.every((word) => typeof word?.text === 'string') &&
      squeeze(words.map((word) => word.text).join('')) === narration;
    if (!synced) unsynced.push(index + 1);
  });
  return unsynced;
}

/** The button that makes the narration and fits the captions. Messages that ask for it use this name. */
export const SYNC_NARRATION = 'Khớp giọng đọc và phụ đề';

/** The notice shown to the producer before a review is sent without synced narration. */
export function unsyncedNarrationMessage(scenes: number[]): string {
  return `Còn ${scenes.length} cảnh chưa có giọng đọc và phụ đề khớp lời thoại (cảnh ${scenes.join(', ')}). ` +
    `Reviewer sẽ không nghe được giọng đọc và không thấy phụ đề. Hãy bấm "${SYNC_NARRATION}" rồi gửi duyệt lại.`;
}

/**
 * The script the web player should play: scenes without their own narration audio get the
 * client-side TTS blob fetched for their current narration. Same object when there is none.
 */
export function withPreviewAudio<T extends Pick<STEMScript, 'scenes'>>(script: T, previewAudioBySceneId: Record<string, string>): T {
  if (!script?.scenes?.length || Object.keys(previewAudioBySceneId).length === 0) return script;
  return {
    ...script,
    scenes: script.scenes.filter(Boolean).map((sc) => {
      const previewUrl = previewAudioBySceneId[sc.id];
      if (!previewUrl || sc.narrationAudioUrl) return sc;
      return { ...sc, narrationAudioUrl: previewUrl };
    }),
  };
}
