import { describe, expect, it } from 'vitest';
import type { StemViewResponse } from '@/types/stem';
import { MAX_TEXT, clipText, gradeLabel, readStemOverlay, sceneParts, stemWindows, toStemOverlay } from './stemOverlay';

const view = (patch: Partial<StemViewResponse> = {}): StemViewResponse => ({
  schemaVersion: 'stem.v1', scriptVersionId: 'v1', revision: 3, verificationStatus: 'UNVERIFIED',
  readiness: 'READY_FOR_REVIEW', effectiveMode: 'STRICT', modeRevision: 1, findings: [],
  brief: {
    gradeKey: 'GRADE_8', subjectKeys: ['PHYSICS'], outcomeIds: [], scopeOfClip: '  Vì sao   bóng nảy thấp dần? ',
    context: { primary: { key: 'IN_CLASS_SCREEN' }, secondary: [] }, distributionChannels: [],
    objectives: [
      { key: 'o1', learnerAction: 'Giải thích năng lượng' }, { key: 'o2', learnerAction: ' ' },
      { key: 'o3', learnerAction: 'Đo độ cao' }, { key: 'o4', learnerAction: 'Vẽ đồ thị' }, { key: 'o5', learnerAction: 'Thừa' },
    ],
    studentTasks: [{ key: 't0', learnerAction: '' }, { key: 't1', learnerAction: 'Thả bóng', materials: 'Bóng, thước', safety: 'Kính' }],
    contributions: [
      { component: 'M', explanation: 'Tỉ số', objectiveKeys: [], taskKeys: [] },
      { component: 'S', explanation: 'Năng lượng', objectiveKeys: [], taskKeys: [] },
    ],
    safetyNotes: 'Chỗ rộng',
  },
  evidence: [
    { sceneId: 's2', component: 'M', explanation: 'Tính' },
    { sceneId: 's2', component: 'S', explanation: 'Thế năng' },
    { sceneId: 's2', component: 'S', explanation: 'trùng' },
    { sceneId: null, component: 'E', explanation: 'không cảnh' },
  ],
  ...patch,
});

describe('toStemOverlay', () => {
  it('builds the same learner-facing overlay as the backend (StemVideoOverlay.java)', () => {
    const o = toStemOverlay(view())!;
    expect(o.scope).toBe('Vì sao bóng nảy thấp dần?');
    expect(o.objectives).toEqual(['Giải thích năng lượng', 'Đo độ cao', 'Vẽ đồ thị']);
    expect(o.contributions.map((p) => p.component)).toEqual(['S', 'M']);
    expect(o.task).toEqual({ action: 'Thả bóng', materials: 'Bóng, thước', safety: 'Kính' });
    expect(Object.keys(o.scenes)).toEqual(['s2']);
    expect(sceneParts(o, 's2')).toEqual([{ component: 'S', explanation: 'Thế năng' }, { component: 'M', explanation: 'Tính' }]);
    expect(sceneParts(o, 'other')).toEqual([]);
  });

  it('shows nothing when STEM is off, there is no brief, or the brief is empty', () => {
    expect(toStemOverlay(view({ effectiveMode: 'OFF' }))).toBeNull();
    expect(toStemOverlay(view({ brief: null }))).toBeNull();
    expect(toStemOverlay(null)).toBeNull();
    const empty = view();
    empty.brief = { ...empty.brief!, objectives: [], studentTasks: [], contributions: [], scopeOfClip: null };
    expect(toStemOverlay({ ...empty, evidence: [] })).toBeNull();
  });
});

describe('readStemOverlay', () => {
  it('keeps a well-formed render overlay and drops what it cannot draw', () => {
    const o = readStemOverlay({
      v: 1, context: 'GROUP_PRACTICE', scope: 'x'.repeat(400), objectives: ['a', 7, ''], contributions: [{ component: 'Q' }, { component: 'T', explanation: 'App' }],
      task: { action: null, materials: 'm' }, safety: null, scenes: { s1: [{ component: 'E', explanation: null }], s2: [{ component: 'nope' }] },
    })!;
    expect(Array.from(o.scope!).length).toBe(MAX_TEXT);
    expect(o.objectives).toEqual(['a']);
    expect(o.contributions).toEqual([{ component: 'T', explanation: 'App' }]);
    expect(o.task).toBeNull();
    expect(Object.keys(o.scenes)).toEqual(['s1']);
  });

  it('ignores anything that is not a version 1 overlay', () => {
    expect(readStemOverlay(undefined)).toBeNull();
    expect(readStemOverlay({ v: 2 })).toBeNull();
    expect(readStemOverlay('stem')).toBeNull();
  });
});

describe('stemWindows', () => {
  it('opens on the first scene and sums up on the last without overlapping', () => {
    const one = stemWindows(600, true, true);
    expect(one.opening).toEqual({ from: 8, to: 178 });
    expect(one.summary).toEqual({ from: 424, to: 594 });
    const short = stemWindows(150, true, false).opening!;
    expect(short.to - short.from).toBeGreaterThanOrEqual(120);
  });

  it('skips a card that would be too short to read', () => {
    expect(stemWindows(70, true, false).opening).toBeNull();
    expect(stemWindows(200, true, true).summary).toBeNull();
    expect(stemWindows(300, false, false)).toEqual({ opening: null, summary: null });
  });
});

it('normalises grade keys and text', () => {
  expect(gradeLabel('GRADE_8')).toBe('Lớp 8');
  expect(gradeLabel('Lớp 10')).toBe('Lớp 10');
  expect(clipText('  a \n b ')).toBe('a b');
  expect(clipText(' ')).toBeNull();
});
