import { expect, it } from 'vitest';
import { changedFields } from './sceneContent';
import { wordDiff } from './wordDiff';

const marked = (parts: { text: string; changed: boolean }[]) => parts.filter((p) => p.changed && p.text.trim()).map((p) => p.text.trim());

it('marks only the words that differ and loses no text', () => {
  const before = 'Lớp chân không giữ nhiệt tốt.\nVí dụ: phích nước.';
  const after = 'Lớp chân không cách nhiệt rất tốt.\nVí dụ: phích nước.';
  const diff = wordDiff(before, after);
  expect(marked(diff.before)).toEqual(['giữ']);
  expect(marked(diff.after)).toEqual(['cách', 'rất']);
  expect(diff.before.map((p) => p.text).join('')).toBe(before);
  expect(diff.after.map((p) => p.text).join('')).toBe(after);
});

it('does not mark a word because the punctuation after it changed', () => {
  const diff = wordDiff('truyền ra ngoài.', 'truyền ra ngoài, như phích nước.');
  expect(marked(diff.before)).toEqual([]);
  expect(marked(diff.after)).toEqual([', như phích nước']);
});

it('names the changed fields in the words of the Writer studio', () => {
  const quiz = { type: 'STEM_QUIZ', title: 'Câu hỏi', narration: 'Chọn đáp án', question: 'Vì sao?', options: ['Chân không', 'Thủy tinh'], correctIndex: 1 };
  expect(changedFields(quiz, { ...quiz, correctIndex: 0 })).toEqual([{
    label: 'Phương án',
    before: { label: 'Phương án', text: 'A. Chân không\nB. Thủy tinh (đáp án đúng)' },
    after: { label: 'Phương án', text: 'A. Chân không (đáp án đúng)\nB. Thủy tinh' },
  }]);
});

it('compares a scene saved with fields of the wrong kind without failing', () => {
  // Older drafts can hold a list as text or as null; those fields are skipped, the rest is still compared.
  const broken = { type: 'STEM_QUIZ', title: 'Câu hỏi', options: 'Chân không', steps: null, dataPoints: { label: 'A' }, icons: 7 };
  expect(() => changedFields(broken, broken)).not.toThrow();
  expect(changedFields(broken, { ...broken, title: 'Câu hỏi mới' })).toEqual([{
    label: 'Tiêu đề',
    before: { label: 'Tiêu đề', text: 'Câu hỏi' },
    after: { label: 'Tiêu đề', text: 'Câu hỏi mới' },
  }]);
});

it('reports no text change when only the look differs', () => {
  const chart = { type: 'DATA_CHART', title: 'T', dataPoints: [{ label: 'A', value: 1 }], chartType: 'bar' };
  expect(changedFields(chart, { ...chart, chartType: 'line', cardTheme: 'dark' })).toEqual([]);
});
