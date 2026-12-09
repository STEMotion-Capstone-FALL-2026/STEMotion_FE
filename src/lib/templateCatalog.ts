import type { SceneData, SceneType, STEMScript } from '../types/stem';
import type { AdminTemplateDto } from '../services/adminService';
import { createScene } from './createScene';
import { formatTemplateDisplayName, getSceneTypeLabel } from './sceneTypeLabels';
import { STEM_TEMPLATES_CATALOG } from '../constants/templatesCatalog';
import { LAYOUT_VARIANTS_BY_SCENE, SCENE_DIRECTOR_KEY } from '../remotion/flat/sceneDirector';

/**
 * Remotion components implemented in FullSTEMVideo.tsx.
 * Admin templates are catalog variants mapped onto one of these renderer components.
 * Adding a brand-new visual component or motion engine requires developer implementation.
 */
export const SUPPORTED_SCENE_TYPES: readonly SceneType[] = [
  'TITLE_HERO',
  'ILLUSTRATED_EXPLAINER',
  'MATH_FORMULA',
  'GEOMETRY_SPACE',
  'CHEMICAL_REACTION',
  'PROCESS_TIMELINE',
  'DIAGRAM_EXPLAINER',
  'ALGORITHM_WALKTHROUGH',
  'DATA_CHART',
  'COMPARISON_SPLIT',
  'STEM_QUIZ',
  'COMPOSED',
  'OUTRO',
] as const;

const SUPPORTED_SCENE_TYPE_SET = new Set<string>(SUPPORTED_SCENE_TYPES);

export const CATEGORY_LABELS: Record<string, string> = {
  Math: 'Toán Học',
  Physics: 'Vật Lý',
  Chemistry: 'Hóa Học',
  Biology: 'Sinh Học',
  ComputerScience: 'Tin Học',
};

export interface ParsedPropsSchema {
  sceneType?: string;
  stemPillar?: string;
  fields: string[];
  /** Legacy fallback if defaultProps were embedded inside propsSchema instead of slots. */
  embeddedDefaultProps?: Record<string, unknown>;
}

export interface ParsedTemplateSlots {
  defaultProps: Record<string, unknown>;
  description?: string;
}

export interface ResolvedTemplateItem {
  /** Unique catalog template ID from Backend (never deduplicated by sceneType). */
  id: string;
  name: string;
  /** Remotion component key used to draw this template. */
  sceneType: SceneType;
  category: string;
  subjectLabel: string;
  isActive: boolean;
  recommendedSubjects: string[];
  defaultVisualTheme: string | null;
  description: string;
  durationLabel: string;
  badge: string;
  bgBadge: string;
  /** Schema metadata (field list) from propsSchema — distinct from defaultProps values. */
  schemaFields: string[];
  /** Concrete default prop values for this template variant (from slots.defaultProps). */
  defaultProps: Record<string, unknown>;
  raw: AdminTemplateDto;
}

export function isSupportedSceneType(value: unknown): value is SceneType {
  return typeof value === 'string' && SUPPORTED_SCENE_TYPE_SET.has(value.trim());
}

export function parsePropsSchema(propsSchema?: string | null): ParsedPropsSchema {
  if (!propsSchema || !propsSchema.trim()) {
    return { fields: [] };
  }
  try {
    const parsed = JSON.parse(propsSchema);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { fields: [] };
    }
    const obj = parsed as Record<string, unknown>;
    const fields = Array.isArray(obj.fields)
      ? obj.fields.filter((f): f is string => typeof f === 'string')
      : [];
    const embeddedDefaultProps =
      obj.defaultProps && typeof obj.defaultProps === 'object' && !Array.isArray(obj.defaultProps)
        ? (obj.defaultProps as Record<string, unknown>)
        : undefined;
    return {
      sceneType: typeof obj.sceneType === 'string' ? obj.sceneType.trim() : undefined,
      stemPillar: typeof obj.stemPillar === 'string' ? obj.stemPillar.trim() : undefined,
      fields,
      embeddedDefaultProps,
    };
  } catch {
    return { fields: [] };
  }
}

export function parseTemplateSlots(slots?: string | null): ParsedTemplateSlots {
  if (!slots || !slots.trim()) {
    return { defaultProps: {} };
  }
  try {
    const parsed = JSON.parse(slots);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { defaultProps: {} };
    }
    const obj = parsed as Record<string, unknown>;
    const defaultProps =
      obj.defaultProps && typeof obj.defaultProps === 'object' && !Array.isArray(obj.defaultProps)
        ? (obj.defaultProps as Record<string, unknown>)
        : {};
    const description =
      typeof obj.description === 'string' && obj.description.trim()
        ? obj.description.trim()
        : undefined;
    return { defaultProps, description };
  } catch {
    return { defaultProps: {} };
  }
}

export function buildTemplateSlotsJson(
  defaultProps: Record<string, unknown>,
  description?: string
): string {
  const cleanProps: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(defaultProps)) {
    if (value !== undefined && value !== '') {
      cleanProps[key] = value;
    }
  }
  const payload: Record<string, unknown> = { defaultProps: cleanProps };
  if (description && description.trim()) {
    payload.description = description.trim();
  }
  return JSON.stringify(payload);
}

/**
 * Resolves a Backend AdminTemplateDto into a displayable & instantiable catalog item.
 * Keeps schema metadata (propsSchema.fields) strictly separate from default values (slots.defaultProps).
 */
export function resolveTemplateFromDto(dto: AdminTemplateDto): ResolvedTemplateItem | null {
  const schema = parsePropsSchema(dto.propsSchema);
  const candidateType = (dto.previewUrl || schema.sceneType || '').trim();
  if (!isSupportedSceneType(candidateType)) return null;

  const slots = parseTemplateSlots(dto.slots);
  const defaultProps: Record<string, unknown> = {
    ...(schema.embeddedDefaultProps ?? {}),
    ...slots.defaultProps,
  };

  const componentMeta = STEM_TEMPLATES_CATALOG.find((item) => item.type === candidateType);
  const durationFrames =
    typeof defaultProps.durationInFrames === 'number' && Number.isFinite(defaultProps.durationInFrames)
      ? defaultProps.durationInFrames
      : undefined;
  const durationLabel = durationFrames
    ? `${Math.max(1, Math.round(durationFrames / 30))}s`
    : componentMeta?.duration ?? '6s';

  return {
    id: dto.id,
    name: dto.name,
    sceneType: candidateType,
    category: dto.category || componentMeta?.category || 'Physics',
    subjectLabel: CATEGORY_LABELS[dto.category] || dto.category || componentMeta?.subject || 'STEM',
    isActive: dto.isActive !== false,
    recommendedSubjects: Array.isArray(dto.recommendedSubjects) ? dto.recommendedSubjects : [],
    defaultVisualTheme: dto.defaultVisualTheme || null,
    description:
      slots.description ||
      describeVariantDefaults(candidateType, defaultProps) ||
      componentMeta?.description ||
      `Biến thể từ mẫu ${getSceneTypeLabel(candidateType)}`,
    durationLabel,
    badge: getSceneTypeLabel(candidateType),
    bgBadge: componentMeta?.bgBadge || 'bg-indigo-50 text-indigo-700 border-indigo-200',
    schemaFields: schema.fields,
    defaultProps,
    raw: dto,
  };
}

/** Human-readable summary of key defaultProps so two variants of the same component look distinct. */
export function describeVariantDefaults(
  sceneType: SceneType,
  defaultProps: Record<string, unknown>
): string {
  const parts: string[] = [];

  // Surface layoutVariant, cardTheme, and custom block count so distinct Admin variants stand out in catalog
  const componentLayouts = defaultProps.componentLayouts as Record<string, Record<string, unknown>> | undefined;
  const directorMeta = componentLayouts?.[SCENE_DIRECTOR_KEY] || {};
  const variantId =
    (typeof directorMeta.layoutVariant === 'string' && directorMeta.layoutVariant) ||
    (typeof defaultProps.layoutVariant === 'string' ? defaultProps.layoutVariant : '');
  if (variantId) {
    const matchedVar = LAYOUT_VARIANTS_BY_SCENE[sceneType]?.find((v) => v.id === variantId);
    if (matchedVar) parts.push(`Bố cục: ${matchedVar.label}`);
  }

  if (sceneType === 'DATA_CHART') {
    if (defaultProps.chartType === 'line') parts.push('Biểu đồ đường (Line)');
    else if (defaultProps.chartType === 'bar') parts.push('Biểu đồ cột (Bar)');
    if (typeof defaultProps.xAxisLabel === 'string' && typeof defaultProps.yAxisLabel === 'string') {
      parts.push(`Trục: ${defaultProps.xAxisLabel} / ${defaultProps.yAxisLabel}`);
    }
  } else if (sceneType === 'DIAGRAM_EXPLAINER') {
    const svgMap: Record<string, string> = {
      circuit: 'Mạch điện kín',
      pendulum: 'Con lắc đơn',
      atom: 'Mô hình nguyên tử',
      cell: 'Mô hình tế bào',
      optics: 'Thấu kính & Tia Laser',
      wave: 'Giao thoa Sóng',
    };
    if (typeof defaultProps.svgType === 'string' && svgMap[defaultProps.svgType]) {
      parts.push(`Mô hình: ${svgMap[defaultProps.svgType]}`);
    }
    if (typeof defaultProps.diagramTitle === 'string' && defaultProps.diagramTitle) {
      parts.push(defaultProps.diagramTitle);
    }
  } else if (sceneType === 'GEOMETRY_SPACE') {
    const shapeMap: Record<string, string> = {
      pythagoras_triangle: 'Tam giác Pytago',
      cone_3d: 'Hình nón 3D',
      circle_trig: 'Đường tròn lượng giác',
    };
    if (typeof defaultProps.shapeType === 'string') {
      parts.push(`Hình: ${shapeMap[defaultProps.shapeType] || defaultProps.shapeType}`);
    }
    if (typeof defaultProps.theoremName === 'string' && defaultProps.theoremName) {
      parts.push(defaultProps.theoremName);
    }
  } else if (sceneType === 'ALGORITHM_WALKTHROUGH') {
    if (typeof defaultProps.language === 'string') parts.push(`Ngôn ngữ: ${defaultProps.language}`);
  } else if (sceneType === 'ILLUSTRATED_EXPLAINER') {
    if (typeof defaultProps.layout === 'string') parts.push(`Bố cục: ${defaultProps.layout}`);
    if (typeof defaultProps.ambience === 'string') parts.push(`Không gian: ${defaultProps.ambience}`);
  } else if (sceneType === 'COMPOSED') {
    if (typeof defaultProps.frame === 'string') parts.push(`Khung: ${defaultProps.frame}`);
    if (Array.isArray(defaultProps.blocks) && defaultProps.blocks.length > 0) {
      parts.push(`${defaultProps.blocks.length} khối lắp ghép`);
    }
    if (typeof defaultProps.ambience === 'string') parts.push(`Nền: ${defaultProps.ambience}`);
  }

  if (Array.isArray(defaultProps.extraBlocks) && defaultProps.extraBlocks.length > 0) {
    parts.push(`+${defaultProps.extraBlocks.length} khối Lego bổ sung`);
  }

  return parts.join(' · ');
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Instantiates a brand-new SceneData from a Backend template item, applying its exact defaultProps
 * as an independent snapshot (future Admin edits or disabling the template will never mutate this scene).
 */
export function buildSceneFromTemplate(
  currentScript: STEMScript,
  template: ResolvedTemplateItem
): SceneData {
  const base = createScene(currentScript, template.sceneType);
  const clonedDefaults = deepClone(template.defaultProps || {});

  // Never let template defaults overwrite scene identity or component type
  delete clonedDefaults.id;
  delete clonedDefaults.type;

  const merged: Record<string, unknown> = {
    ...base,
    ...clonedDefaults,
    id: base.id,
    type: template.sceneType,
    motionVersion: 1,
    title:
      typeof clonedDefaults.title === 'string' && clonedDefaults.title.trim()
        ? clonedDefaults.title.trim()
        : formatTemplateDisplayName(template.name, template.sceneType) || base.title,
  };

  if (template.defaultVisualTheme) {
    merged.visualThemePreset = template.defaultVisualTheme;
  }

  return merged as unknown as SceneData;
}

/**
 * Switches an existing scene to a chosen active Backend template while keeping its ID, title, and narration.
 */
export function applyTemplateToExistingScene(
  existingScene: SceneData,
  template: ResolvedTemplateItem
): SceneData {
  const fresh = buildSceneFromTemplate(
    { id: 'tmp', title: '', subject: 'Physics', gradeLevel: '', scriptStatus: 'DRAFT', scenes: [] },
    template
  );
  const { visualPlan: _oldPlan, ...restOld } = existingScene as SceneData & { visualPlan?: unknown };
  return {
    ...fresh,
    id: restOld.id,
    title: restOld.title || fresh.title,
    narration: restOld.narration || fresh.narration,
    durationInFrames: restOld.durationInFrames || fresh.durationInFrames,
  } as SceneData;
}

export interface TemplateDraftValidationInput {
  name: string;
  previewUrl: string;
  propsSchema?: string;
  defaultProps: Record<string, unknown>;
  description?: string;
}

export function validateTemplateDraft(input: TemplateDraftValidationInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!input.name || !input.name.trim()) {
    errors.push('Tên mẫu không được để trống.');
  }

  const sceneType = (input.previewUrl || '').trim();
  if (!isSupportedSceneType(sceneType)) {
    errors.push(`Component vẽ "${sceneType || '(trống)'}" không nằm trong danh sách Remotion được hỗ trợ.`);
  }

  if (input.propsSchema && input.propsSchema.trim()) {
    try {
      const parsed = JSON.parse(input.propsSchema);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.push('Props Schema phải là một đối tượng JSON hợp lệ (ví dụ: {"sceneType":"...","fields":[...]}).');
      }
    } catch {
      errors.push('Props Schema không đúng cú pháp JSON.');
    }
  }

  const dp = input.defaultProps || {};

  if (dp.durationInFrames !== undefined && dp.durationInFrames !== '') {
    const dur = Number(dp.durationInFrames);
    if (!Number.isFinite(dur) || dur < 30 || dur > 3600) {
      errors.push('Thời lượng mặc định (frames) phải nằm trong khoảng 30 đến 3600 (1s–120s).');
    }
  }

  if (sceneType === 'DATA_CHART' && dp.chartType !== undefined && dp.chartType !== '') {
    if (!['bar', 'line'].includes(String(dp.chartType))) {
      errors.push('Kiểu biểu đồ (chartType) chỉ hỗ trợ "bar" (cột) hoặc "line" (đường).');
    }
  }

  if (sceneType === 'DIAGRAM_EXPLAINER' && dp.svgType !== undefined && dp.svgType !== '') {
    if (!['pendulum', 'atom', 'circuit', 'cell', 'optics', 'wave'].includes(String(dp.svgType))) {
      errors.push('Loại sơ đồ (svgType) chỉ hỗ trợ: circuit, pendulum, atom, cell, optics, wave.');
    }
  }

  if (sceneType === 'GEOMETRY_SPACE' && dp.shapeType !== undefined && dp.shapeType !== '') {
    if (
      ![
        'pythagoras_triangle',
        'cone_3d',
        'circle_trig',
        'coordinate_plane',
        'prism_3d',
        'circle_theorem',
      ].includes(String(dp.shapeType))
    ) {
      errors.push('Loại hình học (shapeType) không hợp lệ.');
    }
  }

  if (sceneType === 'ILLUSTRATED_EXPLAINER') {
    if (
      dp.ambience !== undefined &&
      dp.ambience !== '' &&
      !['space', 'cell', 'lab', 'ocean', 'lilac', 'sky', 'chalkboard'].includes(String(dp.ambience))
    ) {
      errors.push('Không gian nền (ambience) không hợp lệ.');
    }
    if (
      dp.layout !== undefined &&
      dp.layout !== '' &&
      !['focus', 'row', 'cluster', 'swarm', 'exchange', 'zoom', 'orbit', 'flow'].includes(String(dp.layout))
    ) {
      errors.push('Bố cục (layout) không hợp lệ.');
    }
  }

  if (sceneType === 'COMPOSED') {
    if (
      dp.frame !== undefined &&
      dp.frame !== '' &&
      !['center', 'split', 'thirds', 'grid', 'sidebar', 'card', 'full'].includes(String(dp.frame))
    ) {
      errors.push('Khung bố cục (frame) không hợp lệ.');
    }
    if (
      dp.ambience !== undefined &&
      dp.ambience !== '' &&
      !['space', 'cell', 'lab', 'ocean', 'lilac', 'sky', 'chalkboard'].includes(String(dp.ambience))
    ) {
      errors.push('Không gian nền (ambience) không hợp lệ.');
    }
  }

  const serializedSlots = buildTemplateSlotsJson(dp, input.description);
  if (serializedSlots.length > 20000) {
    errors.push('Cấu hình mặc định (slots) vượt quá giới hạn 20.000 ký tự của Backend.');
  }

  return { valid: errors.length === 0, errors };
}
