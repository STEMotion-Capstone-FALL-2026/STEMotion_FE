import { FlatAmbience, FlatLayout, IllustratedIcon, SceneData, STEMScript } from '../types/stem';
import { FLAT_AMBIENCES, FLAT_LAYOUTS } from '../remotion/flat/theme';
import { isKnownStemIcon } from '../remotion/flat/stemIcons';

/**
 * Visual metaphors suggested by the AI for one scene (action "metaphor").
 *
 * Each option is a complete flat-explainer staging: what the viewer sees,
 * why it helps, where the comparison stops being true, and a narration
 * rewritten around it. The writer applies one, or none.
 */
export interface MetaphorOption {
  name: string;
  idea: string;
  whyItHelps?: string;
  limitation: string;
  layout: FlatLayout;
  ambience: FlatAmbience;
  headline: string;
  caption?: string;
  icons: IllustratedIcon[];
  narration: string;
}

const MAX_ICONS = 6;

/** Keeps only well-formed options, with layouts, ambiences and icons the renderer knows. */
export const parseMetaphorOptions = (result: unknown): MetaphorOption[] => {
  const raw = (result as { options?: unknown })?.options;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((o): o is Record<string, any> => !!o && typeof o === 'object')
    .map((o) => {
      const icons: IllustratedIcon[] = (Array.isArray(o.icons) ? o.icons : [])
        .filter((ic: any) => ic && typeof ic.name === 'string')
        .slice(0, MAX_ICONS)
        .map((ic: any) => ({
          name: isKnownStemIcon(ic.name) ? ic.name : 'sparkle',
          label: typeof ic.label === 'string' ? ic.label : undefined,
        }));
      return {
        name: String(o.name ?? '').trim(),
        idea: String(o.idea ?? '').trim(),
        whyItHelps: o.whyItHelps ? String(o.whyItHelps) : undefined,
        limitation: String(o.limitation ?? '').trim(),
        layout: (FLAT_LAYOUTS as string[]).includes(o.layout) ? o.layout : 'focus',
        ambience: (FLAT_AMBIENCES as string[]).includes(o.ambience) ? o.ambience : 'space',
        headline: String(o.headline ?? '').trim(),
        caption: o.caption ? String(o.caption) : undefined,
        icons,
        narration: String(o.narration ?? '').trim(),
      } as MetaphorOption;
    })
    .filter((o) => o.name && o.headline && o.icons.length >= (o.layout === 'exchange' || o.layout === 'zoom' ? 2 : 1));
};

const formatTopicSide = (side?: { title?: string; points?: string[] }): string => {
  if (!side) return '';
  const points = Array.isArray(side.points) ? side.points.filter(Boolean).join('; ') : '';
  return [side.title, points].filter(Boolean).join(': ');
};

/** Extracts structured template fields so the AI sees the actual STEM content, not just the scene title. */
const describeSceneContent = (scene: SceneData): string[] => {
  const details: string[] = [];
  switch (scene.type) {
    case 'COMPARISON_SPLIT': {
      const sideA = formatTopicSide(scene.topicA);
      const sideB = formatTopicSide(scene.topicB);
      if (sideA) details.push(`Bên A: ${sideA}`);
      if (sideB) details.push(`Bên B: ${sideB}`);
      if (scene.conclusion) details.push(`Kết luận: ${scene.conclusion}`);
      break;
    }
    case 'MATH_FORMULA':
      if (scene.latex) details.push(`Công thức: ${scene.latex}`);
      if (scene.steps?.length) {
        details.push(`Các bước: ${scene.steps.map((s) => `${s.label} (${s.explanation})`).join(' -> ')}`);
      }
      break;
    case 'CHEMICAL_REACTION':
      if (scene.equation) details.push(`Phương trình: ${scene.equation}`);
      if (scene.condition) details.push(`Điều kiện: ${scene.condition}`);
      if (scene.observation) details.push(`Hiện tượng: ${scene.observation}`);
      break;
    case 'DATA_CHART':
      if (scene.xAxisLabel || scene.yAxisLabel) {
        details.push(`Biểu đồ (${scene.chartType}): ${scene.xAxisLabel} vs ${scene.yAxisLabel}`);
      }
      if (scene.dataPoints?.length) {
        details.push(`Số liệu: ${scene.dataPoints.map((d) => `${d.label}=${d.value}`).join(', ')}`);
      }
      break;
    case 'PROCESS_TIMELINE':
      if (scene.processTitle) details.push(`Quy trình: ${scene.processTitle}`);
      if (scene.stages?.length) {
        details.push(`Các giai đoạn: ${scene.stages.map((s) => `${s.stageNumber}. ${s.title}: ${s.description}`).join(' | ')}`);
      }
      break;
    case 'ALGORITHM_WALKTHROUGH':
      if (scene.language) details.push(`Ngôn ngữ: ${scene.language}`);
      if (scene.steps?.length) {
        details.push(`Các bước thuật toán: ${scene.steps.map((s) => s.note).filter(Boolean).join(' -> ')}`);
      }
      break;
    case 'STEM_QUIZ':
      if (scene.question) details.push(`Câu hỏi: ${scene.question}`);
      if (scene.explanation) details.push(`Giải thích: ${scene.explanation}`);
      break;
    case 'DIAGRAM_EXPLAINER':
      if (scene.diagramTitle) details.push(`Sơ đồ: ${scene.diagramTitle}`);
      if (scene.labels?.length) {
        details.push(`Thành phần: ${scene.labels.map((l) => `${l.name}: ${l.description}`).join('; ')}`);
      }
      break;
    case 'GEOMETRY_SPACE':
      if (scene.theoremName) details.push(`Hình học/Định lý: ${scene.theoremName}`);
      if (scene.formulaLatex) details.push(`Công thức: ${scene.formulaLatex}`);
      if (scene.explanation) details.push(`Giải thích: ${scene.explanation}`);
      break;
    case 'ILLUSTRATED_EXPLAINER':
      if (scene.headline) details.push(`Tiêu đề minh họa: ${scene.headline}`);
      if (scene.caption) details.push(`Chú thích: ${scene.caption}`);
      break;
    case 'COMPOSED': {
      const texts = (scene.blocks || [])
        .map((b) => b.text || b.latex || (b.items ? b.items.join(', ') : ''))
        .filter(Boolean);
      if (texts.length) details.push(`Nội dung khối: ${texts.join(' | ')}`);
      break;
    }
    default:
      break;
  }
  return details;
};

/** Text sent to the AI: lesson context, scene title, structured template content, and narration. */
export const describeSceneForMetaphor = (
  scene: SceneData,
  script?: Pick<STEMScript, 'title' | 'subject' | 'gradeLevel'>
): string => {
  const lines: string[] = [];
  if (script?.title?.trim()) {
    lines.push(`Chủ đề bài học: ${script.title.trim()}`);
  }
  lines.push(`Tiêu đề cảnh: ${scene.title || '(chưa có)'}`);
  lines.push(...describeSceneContent(scene));
  lines.push(`Lời thoại: ${scene.narration || '(chưa có)'}`);
  return lines.join('\n');
};

/**
 * Turns the scene into a flat-explainer staged around the metaphor. The
 * narration is replaced only when the writer asks for it.
 */
export const applyMetaphor = (scene: SceneData, option: MetaphorOption, withNarration: boolean): SceneData =>
  ({
    ...scene,
    type: 'ILLUSTRATED_EXPLAINER',
    headline: option.headline,
    caption: option.caption,
    layout: option.layout,
    ambience: option.ambience,
    icons: option.icons,
    narration: withNarration && option.narration ? option.narration : scene.narration,
  }) as SceneData;

/** Scene types that frame the video rather than explain a concept. */
export const canTakeMetaphor = (scene: SceneData) => scene.type !== 'TITLE_HERO' && scene.type !== 'OUTRO';
