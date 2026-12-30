import { choose, optionsOf } from '../../test/select';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scriptService } from '../../services/scriptService';
import { emptyStemBrief } from '../../services/stemClient';
import {
  DEFAULT_CRITERIA_KEYS,
  StemRubricPanel,
  criteriaForRubric,
  criteriaForSwitch,
} from './StemRubricPanel';
import type { CatalogVersionEntry, StemAssessment, StemViewResponse } from '../../types/stem';

const view = (patch: Partial<StemViewResponse> = {}): StemViewResponse => ({
  schemaVersion: 'stem.v1', scriptVersionId: 'v1', briefId: 'b', revision: 0, modeRevision: 0,
  verificationStatus: 'UNVERIFIED', readiness: 'INCOMPLETE', effectiveMode: 'STRICT',
  brief: emptyStemBrief(), evidence: [], findings: [], ...patch,
});

const rubric = (id: string, name: string, criteria: unknown): CatalogVersionEntry => ({
  id, kind: 'RUBRIC', logicalKey: id, version: 1, status: 'DRAFT', verificationStatus: 'UNVERIFIED',
  revision: 0, data: { name, criteria },
});

const THCS = rubric('rubric-thcs', 'Tiêu chí đánh giá STEM cấp THCS', [
  { key: 'CRIT_OUTCOME_ALIGNMENT', label: 'Bám sát yêu cầu cần đạt', description: 'Gắn với chương trình.' },
  { key: 'CRIT_ENGINEERING_DESIGN', label: 'Tiến trình thiết kế kỹ thuật', description: 'Có kế hoạch đo đạc.' },
  { key: 'CRIT_SAFETY_PROTOCOL', label: 'Quy trình an toàn thực nghiệm', description: 'Có đánh giá rủi ro.' },
]);
const PRIMARY = rubric('rubric-primary', 'Tiêu chí đánh giá STEM cấp Tiểu học', [
  { key: 'CRIT_OUTCOME_ALIGNMENT', label: 'Bám sát yêu cầu cần đạt (Tiểu học)', description: '' },
  { key: 'CRIT_SCIENTIFIC_ACCURACY', label: 'Chính xác khoa học', description: '' },
]);

beforeEach(() => {
  vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(view());
  vi.spyOn(scriptService, 'getCatalog').mockImplementation(async (kind) => (kind === 'RUBRIC' ? [THCS, PRIMARY] : []));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('criteriaForRubric', () => {
  it('takes the questions from the rubric catalog entry', () => {
    expect(criteriaForRubric(THCS).map((c) => c.key))
      .toEqual(['CRIT_OUTCOME_ALIGNMENT', 'CRIT_ENGINEERING_DESIGN', 'CRIT_SAFETY_PROTOCOL']);
  });
  it('falls back to the built-in criteria when the rubric lists none', () => {
    expect(criteriaForRubric(null)).toBe(DEFAULT_CRITERIA_KEYS);
    expect(criteriaForRubric(rubric('x', 'x', undefined))).toBe(DEFAULT_CRITERIA_KEYS);
    expect(criteriaForRubric(rubric('x', 'x', [{ key: '' }, { label: 'no key' }]))).toBe(DEFAULT_CRITERIA_KEYS);
  });
  it('drops duplicate keys and labels a criterion without one by its key', () => {
    const defs = criteriaForRubric(rubric('x', 'x', [{ key: 'A' }, { key: 'A', label: 'again' }, { key: 'B', label: ' B label ' }]));
    expect(defs).toEqual([{ key: 'A', label: 'A', description: '' }, { key: 'B', label: 'B label', description: '' }]);
  });
  it('keeps what was written for a key the new rubric shares, and only that', () => {
    const kept = { key: 'CRIT_OUTCOME_ALIGNMENT', judgment: 'ADEQUATE' as const, rationale: 'ok', evidenceIds: [] };
    const dropped = { key: 'CRIT_SAFETY_PROTOCOL', judgment: 'ADEQUATE' as const, rationale: 'safe', evidenceIds: [] };
    expect(criteriaForSwitch(criteriaForRubric(PRIMARY), [kept, dropped])).toEqual([
      kept,
      { key: 'CRIT_SCIENTIFIC_ACCURACY', judgment: 'NOT_ASSESSED', rationale: '', evidenceIds: [] },
    ]);
  });
});

describe('StemRubricPanel questions', () => {
  function Drawer() {
    const [assessment, setAssessment] = useState<StemAssessment | null>(null);
    return (
      <>
        <StemRubricPanel isOpen onClose={() => {}} scriptId="p" versionId="v1" scriptRevision={0} isReviewerActive
          strictMode assessment={assessment} onAssessmentChange={setAssessment} />
        <output data-testid="assessment">{JSON.stringify(assessment)}</output>
      </>
    );
  }
  const sent = () => JSON.parse(screen.getByTestId('assessment').textContent || 'null') as StemAssessment;

  it('asks the chosen rubric\'s criteria and follows a change of rubric', async () => {
    render(<Drawer />);
    expect(await screen.findByText(/Tiến trình thiết kế kỹ thuật/)).toBeTruthy();
    expect(screen.queryByText(new RegExp(DEFAULT_CRITERIA_KEYS[0].label.replace(/[()]/g, '.')))).toBeNull();
    expect(screen.getByRole('tab', { name: 'Tiêu chí (3)' })).toBeTruthy();
    await waitFor(() => expect(sent().criteria.map((c) => c.key))
      .toEqual(['CRIT_OUTCOME_ALIGNMENT', 'CRIT_ENGINEERING_DESIGN', 'CRIT_SAFETY_PROTOCOL']));

    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Bám sát YCCĐ lớp 8' } });
    choose(screen.getByRole('combobox', { name: /Bộ tiêu chí/ }), 'rubric-primary');

    expect(await screen.findByText(/Chính xác khoa học/)).toBeTruthy();
    expect(screen.queryByText(/Tiến trình thiết kế kỹ thuật/)).toBeNull();
    expect(sent().rubricVersionId).toBe('rubric-primary');
    expect(sent().criteria.map((c) => [c.key, c.rationale])).toEqual([
      ['CRIT_OUTCOME_ALIGNMENT', 'Bám sát YCCĐ lớp 8'],
      ['CRIT_SCIENTIFIC_ACCURACY', ''],
    ]);
    expect(optionsOf(screen.getByRole('combobox', { name: /Bộ tiêu chí/ }))).toContain('rubric-thcs');
  });

  it('names the task behind a piece of evidence by its number, never by its key', async () => {
    vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({
      brief: { ...emptyStemBrief(), studentTasks: [{ key: 'task-1' }, { key: 'task-2' }] },
      evidence: [{ id: 'e1', taskKey: 'task-2', component: 'M', explanation: 'Biểu đồ nhiệt độ' }],
    }));
    render(<Drawer />);
    expect((await screen.findAllByText(/\(Nhiệm vụ 2\): Biểu đồ nhiệt độ/)).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('task-2');
  });
});

describe('StemRubricPanel after the review is over', () => {
  const Finished = () => {
    const [assessment, setAssessment] = useState<StemAssessment | null>(null);
    return (
      <StemRubricPanel isOpen onClose={() => {}} scriptId="done" versionId="v1" scriptRevision={0} isReviewerActive
        phaseCompleted phaseReviewable={false} assessment={assessment} onAssessmentChange={setAssessment} />
    );
  };
  afterEach(() => window.localStorage.clear());

  it('shows criteria nobody scored as not scored, never as passed', async () => {
    render(<Finished />);
    await screen.findByText(/Tiến trình thiết kế kỹ thuật/);
    const checked = (name: string) => (screen.getAllByRole('radio', { name }) as HTMLInputElement[]).filter((r) => r.checked).length;
    expect(checked('Đạt yêu cầu')).toBe(0);
    expect(checked('Chưa chấm')).toBe(3);
    expect(screen.queryByText(/Đã chấm xong/)).toBeNull();
    expect(screen.getByText(/Không có phiếu chấm STEM/)).toBeTruthy();
  });

  it('still shows the scores this browser kept', async () => {
    window.localStorage.setItem('stemotion_rubric_cache:done:v1:SCRIPT', JSON.stringify([
      { key: 'CRIT_ENGINEERING_DESIGN', judgment: 'NEEDS_CHANGES', rationale: 'Thiếu bước đo', evidenceIds: [] },
    ]));
    render(<Finished />);
    expect(await screen.findByDisplayValue('Thiếu bước đo')).toBeTruthy();
    expect((screen.getAllByRole('radio', { name: 'Cần sửa' }) as HTMLInputElement[]).filter((r) => r.checked)).toHaveLength(1);
    expect(screen.getByText(/Đã chấm xong vòng duyệt/)).toBeTruthy();
  });
});

describe('StemRubricPanel default rubric', () => {
  const atLevel = (entry: CatalogVersionEntry, levelCode: string) => ({ ...entry, data: { ...entry.data, levelCode } });
  const chosen = async (gradeLevel: string) => {
    vi.mocked(scriptService.getCatalog).mockImplementation(async (kind) =>
      (kind === 'RUBRIC' ? [atLevel(THCS, 'LOWER_SECONDARY'), atLevel(PRIMARY, 'PRIMARY')] : []));
    const onAssessmentChange = vi.fn();
    render(<StemRubricPanel isOpen onClose={() => {}} scriptId="p" versionId="v1" scriptRevision={0} isReviewerActive
      gradeLevel={gradeLevel} assessment={null} onAssessmentChange={onAssessmentChange} />);
    await waitFor(() => expect(onAssessmentChange).toHaveBeenCalled());
    return onAssessmentChange.mock.calls[0][0].rubricVersionId;
  };

  it('is the one of the project\'s education level', async () => {
    expect(await chosen('Lớp 4')).toBe('rubric-primary');
    cleanup();
    expect(await chosen('Lớp 8')).toBe('rubric-thcs');
  });
});

describe('asking for STEM changes', () => {
  it('cannot be sent without saying what to change', async () => {
    const onRequest = vi.fn().mockResolvedValue(true);
    render(<StemRubricPanel isOpen onClose={() => {}} scriptId="p" versionId="v1" scriptRevision={0} isReviewerActive
      assessment={null} onAssessmentChange={() => {}} onRequestChangesWithTarget={onRequest} />);
    const ask = await screen.findByRole('button', { name: 'Yêu cầu sửa' }) as HTMLButtonElement;
    await waitFor(() => expect(ask.disabled).toBe(false));
    fireEvent.click(ask);
    const send = () => screen.getByRole('button', { name: 'Gửi yêu cầu sửa' }) as HTMLButtonElement;
    expect(send().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Các điểm chưa đạt'), { target: { value: 'Bổ sung bước đo' } });
    expect(send().disabled).toBe(false);
    fireEvent.click(send());
    await waitFor(() => expect(onRequest).toHaveBeenCalledWith(expect.anything(), 'Bổ sung bước đo'));
  });
});
