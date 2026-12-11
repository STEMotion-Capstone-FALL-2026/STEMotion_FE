import type { SceneData, STEMScript } from '../types/stem';

export function segmentationInput(script: STEMScript) {
  const seconds = script.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0) / 30;
  return [
    `Chia lại lời thoại của "${script.title}" trong tổng thời lượng mục tiêu ${seconds} giây. Tổng suggestedDurationSec của các cảnh cần bằng ${seconds}.`,
    'Nếu tiếp tục một cảnh cũ, bắt đầu title bằng [số thứ tự cảnh gốc]. Khi tách cảnh, chỉ dùng số đó một lần. Cảnh mới dùng tiêu đề không có tiền tố.',
    ...script.scenes.map((scene, i) => `[${i + 1}] ${scene.title} (${scene.type}, ${scene.durationInFrames / 30}s): ${scene.narration}`),
  ].join('\n');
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
    const source = prefix ? script.scenes[Number(prefix[1]) - 1] : script.scenes.find(s => s.title === title && !used.has(s.id));
    const scene: SceneData = source && !used.has(source.id) ? {...source} : {
      id: 'scene_' + crypto.randomUUID(), type: 'TITLE_HERO', subject: script.subject, gradeLevel: script.gradeLevel,
      subtitle: '', badgeText: '', title, narration, durationInFrames: 0, motionVersion: 1,
    };
    used.add(scene.id);
    if (scene.narration !== narration || scene.durationInFrames !== Math.round(seconds * 30)) {
      delete scene.narrationAudioUrl;
      delete scene.captionWords;
    }
    return {...scene, title, narration, durationInFrames: Math.round(seconds * 30)};
  });
}
