import type { SceneData, STEMScript, STEMSubject } from '../types/stem';
import { getSceneTypeLabel } from '../lib/sceneTypeLabels';
import { formatSubjectByGrade } from '../lib/stemCurriculum';
import { ComposedContentError, composedPropsFrom } from './composed';

function validateGeneratedScene(scene: any, index: number) {
  const value = (key: string) => scene?.[key] ?? scene?.props?.[key];
  const nonEmpty = (key: string) => typeof value(key) === 'string' && value(key).trim().length > 0;
  let valid = scene != null && typeof scene === 'object';
  if (scene?.type === 'MATH_FORMULA') valid = nonEmpty('latex');
  if (scene?.type === 'CHEMICAL_REACTION') valid = nonEmpty('equation');
  if (scene?.type === 'STEM_QUIZ') {
    const options = value('options');
    const correctIndex = value('correctIndex');
    valid = nonEmpty('question') && Array.isArray(options) && options.length >= 2
      && options.every((option: unknown) => typeof option === 'string' && option.trim().length > 0)
      && Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < options.length;
  }
  if (scene?.type === 'DATA_CHART') {
    const points = value('dataPoints');
    valid = Array.isArray(points) && points.length > 0
      && points.every((point: any) => typeof point?.label === 'string'
        && point.label.trim().length > 0 && typeof point.value === 'number' && Number.isFinite(point.value));
  }
  if (scene?.type === 'PROCESS_TIMELINE') {
    const stages = value('stages');
    valid = Array.isArray(stages) && stages.length >= 2
      && stages.every((stage: any) => typeof stage?.title === 'string' && stage.title.trim().length > 0);
  }
  if (scene?.type === 'DIAGRAM_EXPLAINER') {
    const labels = value('labels');
    valid = Array.isArray(labels) && labels.length > 0
      && labels.every((label: any) => typeof label?.name === 'string' && label.name.trim().length > 0);
  }
  if (scene?.type === 'ALGORITHM_WALKTHROUGH') {
    const steps = value('steps');
    valid = nonEmpty('language') && nonEmpty('codeSnippet') && Array.isArray(steps) && steps.length > 0;
  }
  if (scene?.type === 'COMPOSED') {
    try {
      composedPropsFrom(scene);
    } catch (error) {
      if (!(error instanceof ComposedContentError)) throw error;
      throw new Error(`AI trả về dữ liệu thiếu hoặc sai ở phân cảnh ${index + 1} (${getSceneTypeLabel('COMPOSED')}).`);
    }
  }
  if (!valid) throw new Error(`AI trả về dữ liệu thiếu hoặc sai ở phân cảnh ${index + 1} (${getSceneTypeLabel(scene?.type) || 'không rõ loại'}).`);
}

function readGeneratedScene(sc: any, idx: number, subject: STEMSubject, gradeLevel: string): SceneData {
  const type = sc.type || 'ILLUSTRATED_EXPLAINER';
  const durationInFrames = sc.durationInFrames || 240;

  const base: any = {
    motionVersion: 1,
    id: `scene_ai_${Date.now()}_${idx}`,
    type,
    title: sc.title || `Phân cảnh ${idx + 1}`,
    narration: sc.narration || '',
    durationInFrames,
  };

  if (type === 'TITLE_HERO') {
    return {
      ...base,
      subtitle: sc.subtitle || sc.props?.subtitle || `Chuyên đề ${formatSubjectByGrade(subject, gradeLevel)} ${gradeLevel}`,
      badgeText: sc.badgeText || sc.props?.badgeText || 'STEMotion',
      subject,
      gradeLevel,
    } as SceneData;
  }
  if (type === 'MATH_FORMULA') {
    const latex = sc.latex || sc.props?.latex;
    const rawSteps = sc.steps || sc.props?.steps;
    return {
      ...base,
      latex,
      steps: Array.isArray(rawSteps) && rawSteps.length > 0 ? rawSteps : [
        { label: 'Bước 1', latexSnippet: latex, explanation: sc.narration || 'Đại lượng trọng tâm' },
      ],
    } as SceneData;
  }
  if (type === 'PROCESS_TIMELINE') {
    const stages = (sc.stages || sc.props?.stages).map((st: any, sIdx: number) => ({
      stageNumber: st.stageNumber ?? (sIdx + 1),
      title: st.title,
      description: st.description || '',
      badge: st.badge || `Bước ${sIdx + 1}`,
    }));
    return {
      ...base,
      processTitle: sc.processTitle || sc.props?.processTitle || base.title,
      stages,
    } as SceneData;
  }
  if (type === 'STEM_QUIZ') {
    const options = sc.options || sc.props?.options;
    const correctIndex = sc.correctIndex ?? sc.props?.correctIndex;
    return {
      ...base,
      question: sc.question || sc.props?.question,
      options,
      correctIndex,
      hint: sc.hint || sc.props?.hint || 'Vận dụng kiến thức vừa học ở phần trước.',
      explanation: sc.explanation || sc.props?.explanation || 'Phương án chính xác theo quy luật bài giảng.',
    } as SceneData;
  }
  if (type === 'CHEMICAL_REACTION') {
    return {
      ...base,
      equation: sc.equation || sc.props?.equation,
      reactants: sc.reactants || sc.props?.reactants || 'Chất tham gia',
      products: sc.products || sc.props?.products || 'Chất sản phẩm',
      condition: sc.condition || sc.props?.condition || 'Điều kiện tiêu chuẩn',
      observation: sc.observation || sc.props?.observation || 'Hiện tượng phản ứng rõ rệt',
    } as SceneData;
  }
  if (type === 'COMPARISON_SPLIT') {
    const topicA = sc.topicA || sc.props?.topicA;
    const topicB = sc.topicB || sc.props?.topicB;
    return {
      ...base,
      topicA: topicA && topicA.title && Array.isArray(topicA.points) ? topicA : {
        title: sc.leftTitle || topicA?.title || 'Khái niệm A',
        badge: topicA?.badge || 'Đặc tính A',
        points: sc.leftPoints || topicA?.points || ['Đặc trưng cốt lõi A', 'Mô hình ứng dụng thực tế'],
      },
      topicB: topicB && topicB.title && Array.isArray(topicB.points) ? topicB : {
        title: sc.rightTitle || topicB?.title || 'Khái niệm B',
        badge: topicB?.badge || 'Đặc tính B',
        points: sc.rightPoints || topicB?.points || ['Đặc trưng tương phản B', 'Ứng dụng trong kỹ thuật'],
      },
      conclusion: sc.conclusion || sc.props?.conclusion || 'Cả hai mô hình bổ trợ cho nhau tùy theo điều kiện thực tế.',
    } as SceneData;
  }
  if (type === 'DATA_CHART') {
    const dataPoints = (sc.dataPoints || sc.props?.dataPoints).map((pt: any) => ({
      label: String(pt.label),
      value: pt.value,
    }));
    return {
      ...base,
      chartType: sc.chartType || sc.props?.chartType || 'bar',
      xAxisLabel: sc.xAxisLabel || sc.props?.xAxisLabel || 'Tham số X',
      yAxisLabel: sc.yAxisLabel || sc.props?.yAxisLabel || 'Giá trị Y',
      dataPoints,
    } as SceneData;
  }
  if (type === 'ILLUSTRATED_EXPLAINER') {
    const rawIcons = sc.icons ?? sc.props?.icons;
    const icons = Array.isArray(rawIcons) && rawIcons.length > 0
      ? rawIcons.slice(0, 6).map((ic: any) => ({
          name: typeof ic?.name === 'string' && ic.name.trim() ? ic.name.trim() : 'sparkle',
          label: typeof ic?.label === 'string' && ic.label.trim() ? ic.label.trim() : 'Minh họa',
          ...(ic?.badge ? { badge: String(ic.badge) } : {}),
          ...(ic?.sub ? { sub: String(ic.sub) } : {}),
        }))
      : [{ name: 'sparkle', label: base.title }];
    return {
      ...sc.props,
      ...sc,
      ...base,
      headline: sc.headline || sc.props?.headline || base.title,
      caption: sc.caption ?? sc.props?.caption ?? '',
      ambience: sc.ambience || sc.props?.ambience || 'space',
      layout: sc.layout || sc.props?.layout || 'focus',
      detail: sc.detail || sc.props?.detail || 'rich',
      icons,
    } as SceneData;
  }
  if (type === 'DIAGRAM_EXPLAINER') {
    const rawLabels: any[] = sc.labels || sc.props?.labels;
    const svgType = sc.svgType || sc.props?.svgType;
    return {
      ...base,
      diagramTitle: sc.diagramTitle || sc.props?.diagramTitle || base.title,
      svgType: ['pendulum', 'atom', 'circuit', 'cell'].includes(svgType) ? svgType : 'circuit',
      // Only placement is defaulted: labels the model did not position are spread across the diagram.
      labels: rawLabels.map((label: any, lIdx: number) => ({
        name: String(label.name).trim(),
        description: typeof label.description === 'string' ? label.description : '',
        xPercent: Number.isFinite(label.xPercent) ? Math.min(100, Math.max(0, label.xPercent)) : Math.round(((lIdx + 1) * 100) / (rawLabels.length + 1)),
        yPercent: Number.isFinite(label.yPercent) ? Math.min(100, Math.max(0, label.yPercent)) : (lIdx % 2 === 0 ? 35 : 65),
      })),
    } as SceneData;
  }
  if (type === 'ALGORITHM_WALKTHROUGH') {
    const codeSnippet: string = sc.codeSnippet || sc.props?.codeSnippet;
    const lineCount = Math.max(1, codeSnippet.split('\n').length);
    // The AI schema shares MATH_FORMULA's step shape (label, latexSnippet, explanation).
    const steps = (sc.steps || sc.props?.steps).map((st: any, sIdx: number) => ({
      lineHighlight: Number.isInteger(st.lineHighlight) ? st.lineHighlight : Math.min(sIdx + 1, lineCount),
      variableState: st.variableState ?? st.latexSnippet ?? '',
      note: st.note ?? st.explanation ?? st.label ?? '',
    }));
    return {
      ...base,
      language: sc.language || sc.props?.language,
      codeSnippet,
      steps,
    } as SceneData;
  }
  if (type === 'COMPOSED') {
    return { ...base, ...composedPropsFrom(sc) } as SceneData;
  }
  if (type === 'OUTRO') {
    const rawSummary = sc.summaryPoints || sc.props?.summaryPoints;
    return {
      ...base,
      summaryPoints: Array.isArray(rawSummary) && rawSummary.length > 0
        ? rawSummary
        : ['Nắm vững kiến thức trọng tâm', 'Liên hệ cơ chế thực tiễn', 'Khám phá chủ đề tiếp theo'],
      nextLessonSuggestion: sc.nextLessonSuggestion || sc.props?.nextLessonSuggestion || 'Hẹn gặp lại các bạn trong video khám phá tiếp theo!',
      instructorName: sc.instructorName || sc.props?.instructorName || 'STEMotion',
    } as SceneData;
  }

  return { ...base, ...sc } as SceneData;
}

export function readGeneratedScript(
  res: any, topic: string, subject: STEMSubject, gradeLevel: string,
): STEMScript & { aiRequestId?: string; approachName?: string; flow?: string[] } {
  const payload = res?.result ?? res;
  const rawScenes: any[] = payload?.scenes || [];
  if (!Array.isArray(rawScenes) || rawScenes.length === 0) {
    throw new Error('AI không trả về phân cảnh hợp lệ. Hãy thử lại.');
  }
  rawScenes.forEach(validateGeneratedScene);
  const scenes = rawScenes.map((scene, index) => readGeneratedScene(scene, index, subject, gradeLevel));

  return {
    aiRequestId: res?.requestId,
    approachName: typeof payload?.approachName === 'string' ? payload.approachName : undefined,
    flow: Array.isArray(payload?.flow) ? payload.flow.filter((s: unknown) => typeof s === 'string') : undefined,
    id: `SCR-${subject.toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-4)}`,
    title: payload?.title || topic,
    subject,
    gradeLevel: payload?.gradeLevel || gradeLevel,
    version: '1.0',
    totalDurationSeconds: payload?.totalDurationSeconds || Math.round(scenes.reduce((acc, s) => acc + s.durationInFrames, 0) / 30),
    scriptStatus: 'DRAFT',
    scenes,
  };
}
