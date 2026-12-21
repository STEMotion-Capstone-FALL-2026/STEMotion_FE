import type { SceneData, STEMScript } from '../types/stem';

export function segmentationInput(script: STEMScript) {
  const seconds = script.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0) / 30;
  return [
    `Chia lại lời thoại của "${script.title}" trong tổng thời lượng mục tiêu ${seconds} giây. Tổng suggestedDurationSec của các cảnh cần bằng ${seconds}.`,
    'Xem xét chỗ chuyển ý, số bước học sinh cần quan sát và thời gian đọc. Tách cảnh chứa nhiều bước hoặc gộp các cảnh lặp ý khi có ích. Giữ nguyên dữ kiện khoa học.',
    'Nếu tiếp tục một cảnh cũ, bắt đầu title bằng [số thứ tự cảnh gốc]. Khi tách cảnh, chỉ dùng số đó một lần. Cảnh mới dùng tiêu đề không có tiền tố.',
    ...script.scenes.map((scene, i) => `[${i + 1}] ${scene.title} (${scene.type}, ${scene.durationInFrames / 30}s): ${scene.narration}`),
  ].join('\n');
}

function sameText(a: string, b: string) {
  const normalize = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ');
  return normalize(a) === normalize(b);
}

export function sceneChanged(old: SceneData | undefined, scene: SceneData) {
  return !old || old.id !== scene.id || old.title !== scene.title ||
    old.narration !== scene.narration || old.durationInFrames !== scene.durationInFrames;
}

export function segmentationChanged(original: SceneData[], scenes: SceneData[]) {
  return original.length !== scenes.length || scenes.some((scene, i) => sceneChanged(original[i], scene));
}

function buildNewSplitScene(title: string, narration: string): SceneData {
  return {
    id: 'scene_' + crypto.randomUUID(),
    type: 'ILLUSTRATED_EXPLAINER',
    title,
    narration,
    durationInFrames: 0,
    motionVersion: 1,
    headline: title,
    caption: narration.trim().slice(0, 140),
    ambience: 'sky',
    layout: 'focus',
    detail: 'minimal',
    icons: [{ name: 'book', label: title.slice(0, 32) }],
  };
}

export function buildSegmentation(script: STEMScript, result: unknown): SceneData[] {
  if (!Array.isArray(result) || !result.length) throw Error('AI chưa trả về danh sách cảnh hợp lệ.');
  const used = new Set<string>();
  return result.map(item => {
    const rawTitle = item?.title;
    const narration = item?.narration ?? item?.narrationText;
    const seconds = item?.suggestedDurationSec;
    if (typeof rawTitle !== 'string' || typeof narration !== 'string' || !narration.trim() ||
        typeof seconds !== 'number' || !Number.isFinite(seconds) || Math.round(seconds * 30) < 1) {
      throw Error('Một cảnh AI thiếu tiêu đề, lời thoại hoặc thời lượng hợp lệ. Hãy đề xuất lại.');
    }
    const prefix = rawTitle.trim().match(/^\[(\d+)\]\s*/);
    const title = rawTitle.trim().slice(prefix?.[0].length ?? 0).trim();
    if (!title) throw Error('Một cảnh AI thiếu tiêu đề. Hãy đề xuất lại.');
    const source = prefix ? script.scenes[Number(prefix[1]) - 1] : script.scenes.find(s => sameText(s.title, title) && !used.has(s.id));
    const scene: SceneData = source && !used.has(source.id)
      ? { ...source }
      : buildNewSplitScene(title, narration);
    used.add(scene.id);
    const nextNarration = sameText(scene.narration, narration) ? scene.narration : narration.trim();
    const nextTitle = sameText(scene.title, title) ? scene.title : title;
    if (scene.narration !== nextNarration || scene.durationInFrames !== Math.round(seconds * 30)) {
      delete scene.narrationAudioUrl;
      delete scene.captionWords;
    }
    return {...scene, title: nextTitle, narration: nextNarration, durationInFrames: Math.round(seconds * 30)};
  });
}
