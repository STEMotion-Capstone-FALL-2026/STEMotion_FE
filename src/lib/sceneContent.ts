import type { ComposedBlock } from '../types/stem';
import { getSceneTypeLabel } from './sceneTypeLabels';

export interface SceneField {
  label: string;
  text: string;
  /** The text is a formula, to be shown typeset. */
  latex?: boolean;
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const lines = (rows: unknown[]) => rows.filter(Boolean).join('\n');
const join = (separator: string, ...parts: unknown[]) =>
  parts.filter((part) => part !== undefined && part !== null && part !== '').join(separator);

const choices = (options: unknown, answer?: number) =>
  lines(list(options).map((option, i) => `${String.fromCharCode(65 + i)}. ${option}${i === answer ? ' (đáp án đúng)' : ''}`));
const points = (value: unknown) => lines(list(value).map((p) => `${p.label}: ${p.value}`));
const icons = (value: unknown) => list(value).map((icon) => icon.label).filter(Boolean).join(', ');
const topic = (value: any) => value && lines([join(' · ', value.title, value.badge), ...list(value.points).map((p) => `- ${p}`)]);

const block = (b: ComposedBlock) =>
  lines([
    b.text, ...list(b.items).map((item) => `- ${item}`), b.latex, join(' ', b.value, b.unit), points(b.points),
    b.question, choices(b.options, b.answer), b.icon?.label, icons(b.icons),
  ]);

/** What a writer reads and edits in a scene, in the words of the Writer studio. */
export function sceneFields(scene: any): SceneField[] {
  const steps = scene.type === 'ALGORITHM_WALKTHROUGH'
    ? list(scene.steps).map((s) => join(' – ', `Dòng ${s.lineHighlight}`, s.variableState, s.note))
    : list(scene.steps).map((s) => join(' – ', s.label, s.latexSnippet, s.explanation));
  const size = scene.dimensions;
  const fields: [string, unknown, boolean?][] = [
    ['Tiêu đề', scene.title],
    ['Lời thoại', scene.narration],
    ['Mẫu cảnh', getSceneTypeLabel(scene.type)],
    ['Phụ đề', scene.subtitle],
    ['Nhãn', scene.badgeText],
    ['Lớp', scene.gradeLevel],
    ['Công thức', scene.latex ?? scene.formulaLatex, true],
    ['Phương trình', scene.equation, true],
    ['Các bước', lines(steps)],
    ['Định lý', scene.theoremName],
    ['Kích thước', size && `a = ${size.a}, b = ${size.b}, c = ${size.c}`],
    ['Tên sơ đồ', scene.diagramTitle],
    ['Chú thích sơ đồ', lines(list(scene.labels).map((l) => join(': ', l.name, l.description)))],
    ['Mạch điện', lines(list(scene.circuits).map((c) =>
      `${c.label}: ${list(c.branches).map((branch) => `nhánh ${branch.bulbs} bóng`).join(', ')}`))],
    ['Trục ngang', scene.xAxisLabel],
    ['Trục dọc', scene.yAxisLabel],
    ['Số liệu', points(scene.dataPoints)],
    ['Đoạn mã', scene.codeSnippet],
    ['Câu hỏi', scene.question],
    ['Phương án', choices(scene.options, scene.correctIndex)],
    ['Gợi ý', scene.hint],
    ['Giải thích', scene.explanation],
    ['Chất tham gia', scene.reactants],
    ['Sản phẩm', scene.products],
    ['Điều kiện', scene.condition],
    ['Hiện tượng', scene.observation],
    ['Nội dung A', topic(scene.topicA)],
    ['Nội dung B', topic(scene.topicB)],
    ['Kết luận', scene.conclusion],
    ['Tên quy trình', scene.processTitle],
    ['Các giai đoạn', lines(list(scene.stages).map((s) => join(': ', s.title, s.description)))],
    ['Ý chính', scene.headline],
    ['Chú thích hình', scene.caption],
    ['Hình minh họa', icons(scene.icons)],
    ['Các khối nội dung', lines([...list(scene.blocks), ...list(scene.extraBlocks)].map(block))],
    ['Ý tổng kết', lines(list(scene.summaryPoints).map((p) => `- ${p}`))],
    ['Bài tiếp theo', scene.nextLessonSuggestion],
    ['Người hướng dẫn', scene.instructorName],
  ];
  return fields
    .filter(([, text]) => typeof text === 'string' && text.trim() !== '')
    .map(([label, text, latex]) => ({ label, text: text as string, ...(latex ? { latex } : {}) }));
}

export interface FieldChange {
  label: string;
  before?: SceneField;
  after?: SceneField;
}

/** The fields whose text differs, in reading order. A missing scene has no fields, so all of the other's differ. */
export function changedFields(before: any | null, after: any | null): FieldChange[] {
  const left = before ? sceneFields(before) : [];
  const right = after ? sceneFields(after) : [];
  const labels = [...right, ...left].map((field) => field.label);
  return [...new Set(labels)]
    .map((label) => ({ label, before: left.find((f) => f.label === label), after: right.find((f) => f.label === label) }))
    .filter((change) => change.before?.text !== change.after?.text);
}
