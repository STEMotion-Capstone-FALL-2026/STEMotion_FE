import React, { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scriptService } from '../../services/scriptService';
import { sceneSaveQueue } from '../../services/sceneSaveQueue';
import { ApiError } from '../../services/apiClient';
import { emptyStemBrief } from '../../services/stemClient';
import { StemBriefPanel, type StemBriefHandle } from './StemBriefPanel';
import { StemErrorNotice } from './StemErrorNotice';
import type { StemValidationFinding, StemViewResponse } from '../../types/stem';

const F = (ruleId: string, field: string, severity = 'ERROR', message = 'x'): StemValidationFinding =>
  ({ ruleId, field, severity, message }) as StemValidationFinding;
const FINDINGS = [
  F('TECH-CATALOG', 'brief', 'ERROR', 'Catalog/grade/outcome incomplete'),
  F('TECH-SCOPE', 'brief', 'ERROR', 'Scope and safety notes incomplete'),
  F('TECH-CONTEXT', 'brief.context.primary', 'ERROR', 'Primary context is incomplete'),
  F('TECH-TASK', 'brief.studentTasks', 'ERROR', 'Student task is incomplete'),
  F('TECH-LESSON-OPENING', 'brief.steps.OPENING_PROBLEM', 'ERROR', 'Opening problem step missing'),
  F('TECH-PROVENANCE', 'brief', 'WARN', 'DRAFT/UNVERIFIED: no scientific verification'),
];
const view = (patch: Partial<StemViewResponse> = {}): StemViewResponse => ({
  schemaVersion: 'stem.v1', scriptVersionId: 'v', briefId: 'b', revision: 0, modeRevision: 0, verificationStatus: 'UNVERIFIED',
  readiness: 'INCOMPLETE', effectiveMode: 'STRICT', brief: emptyStemBrief(), evidence: [], findings: FINDINGS, ...patch,
});
const scenes = [
  { id: 's1', type: 'TITLE_HERO', title: 'Mở bài' },
  { id: 's2', type: 'BULLET_LIST', title: 'Thí nghiệm' },
  { id: 's3', type: 'SUMMARY', title: 'Kết bài' },
] as any;
const panelProps = () => ({
  projectId: 'p', versionId: 'v', scriptRevision: 0, scenes, isWriter: true, workspaceId: 'w', showToast: vi.fn(),
  gradeLevel: 'Lớp 8', subject: 'Physics',
});

beforeEach(() => {
  vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(view());
  vi.spyOn(scriptService, 'getCatalog').mockResolvedValue([
    { id: 'o1', kind: 'OUTCOME', logicalKey: 'KHTN8', version: 1, status: 'DRAFT', verificationStatus: 'UNVERIFIED', revision: 0, data: { gradeKey: 'GRADE_8', subjectKey: 'Physics' } },
  ] as any);
  vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({ workspaceId: 'w', modeRevision: 1, mode: 'STRICT', policyVersionIds: ['policy-thcs'], defaultPolicyVersionId: 'policy-thcs' });
  vi.spyOn(scriptService, 'saveStemBrief').mockImplementation(async (_p, _v, r) => view({ brief: r.brief, revision: r.baseRevision + 1 }));
  vi.spyOn(sceneSaveQueue, 'flush').mockResolvedValue();
  vi.spyOn(sceneSaveQueue, 'getDraftRevision').mockReturnValue(0);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

const ready = () => waitFor(() => expect(screen.getByLabelText('Phạm vi clip').hasAttribute('disabled')).toBe(false));

describe('Click-to-Fix in the error notice', () => {
  const failed = () => new ApiError('STEM validation failed', 'STEM_VALIDATION_FAILED', 400, { findings: FINDINGS });

  it('gives every fixable finding a "Điền ngay →" button that reports the finding', () => {
    const onFix = vi.fn();
    const onOpen = vi.fn();
    render(<StemErrorNotice error={failed()} onReload={vi.fn()} onFixFinding={onFix} onOpenBrief={onOpen} />);
    const buttons = screen.getAllByRole('button', { name: /^Điền ngay:/ });
    expect(buttons).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Điền ngay: Nhiệm vụ của học sinh chưa đủ.' }));
    expect(onFix).toHaveBeenCalledWith(expect.objectContaining({ ruleId: 'TECH-TASK', field: 'brief.studentTasks' }));
    // "Not yet scientifically verified" cannot be fixed in the form.
    expect(screen.queryByRole('button', { name: /Dữ liệu STEM là bản nháp/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mở Hồ Sơ STEM để bổ sung' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('shows no fix buttons where the reader cannot edit', () => {
    render(<StemErrorNotice error={failed()} onReload={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /^Điền ngay/ })).toBeNull();
    expect(screen.getByText('Mở “Hồ sơ STEM” để bổ sung các mục trên rồi gửi lại.')).toBeTruthy();
  });
});

describe('StemBriefPanel guidance', () => {
  it('opens the tab of a finding and highlights its field', async () => {
    const ref = createRef<StemBriefHandle>();
    const { container } = render(<StemBriefPanel {...panelProps()} ref={ref} />);
    await ready();
    act(() => ref.current!.focusFinding(F('TECH-TASK', 'brief.studentTasks')));
    await waitFor(() => expect(container.querySelector('[data-stem-highlight="true"]')?.getAttribute('data-stem-field')).toBe('brief.studentTasks'));
    expect(screen.getByRole('button', { name: 'Thêm nhiệm vụ' })).toBeTruthy();

    act(() => ref.current!.focusFinding(F('TECH-LESSON-OPENING', 'brief.steps.OPENING_PROBLEM')));
    await waitFor(() => expect(container.querySelector('[data-stem-highlight="true"]')?.getAttribute('data-stem-field')).toBe('brief.steps.OPENING_PROBLEM'));

    act(() => ref.current!.focusFinding(F('TECH-CONTEXT', 'brief.context.primary')));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Bối cảnh học tập chính' })));
  });

  it('badges each tab with what is missing and reports progress', async () => {
    const onProgress = vi.fn();
    render(<StemBriefPanel {...panelProps()} onProgressChange={onProgress} />);
    await ready();
    expect(screen.getByTestId('stem-tab-missing-OVERVIEW').textContent).toBe('thiếu 2');
    expect(screen.getByTestId('stem-tab-missing-CONTEXT').textContent).toBe('thiếu 1');
    expect(screen.getByTestId('stem-tab-missing-OBJECTIVES').textContent).toBe('thiếu 1');
    expect(screen.getByTestId('stem-tab-missing-STEPS').textContent).toBe('thiếu 1');
    expect(screen.getByTestId('stem-tab-ok-EVIDENCE')).toBeTruthy();
    // The badge does not change the tab's accessible name.
    expect(screen.getByRole('button', { name: 'Bối cảnh' })).toBeTruthy();
    await waitFor(() => expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ loaded: true, mode: 'STRICT', missing: 5 })));
  });

  it('walks through the tabs and saves on the last one', async () => {
    const onReturn = vi.fn();
    render(<StemBriefPanel {...panelProps()} onReturnToSubmit={onReturn} />);
    await ready();
    for (const next of ['Bối cảnh', 'Mục tiêu & Nhiệm vụ', 'Tiến trình 6 bước', 'Minh chứng STEM']) {
      fireEvent.click(screen.getByRole('button', { name: `Tiếp theo: ${next} →` }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Lưu & Quay lại gửi duyệt' }));
    await waitFor(() => expect(onReturn).toHaveBeenCalledOnce());
    expect(scriptService.saveStemBrief).toHaveBeenCalled();
  });

  it('prefills the empty fields from the script and waits for the writer to save', async () => {
    const ref = createRef<StemBriefHandle>();
    render(<StemBriefPanel {...panelProps()} ref={ref} />);
    await ready();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '✨ Gợi ý điền nhanh từ kịch bản' })); });
    expect(await screen.findByText(/chưa lưu/)).toBeTruthy();

    // Not autosaved: the writer reviews first.
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    expect(scriptService.saveStemBrief).not.toHaveBeenCalled();
    // Submitting before saving is refused, so nothing unreviewed reaches the reviewer.
    expect(() => ref.current!.assertSubmitReady()).toThrow(/chưa được lưu/);

    fireEvent.click(screen.getByRole('button', { name: 'Bối cảnh' }));
    expect((screen.getByRole('combobox', { name: 'Bối cảnh học tập chính' }) as HTMLSelectElement).value).toBe('IN_CLASS_SCREEN');

    fireEvent.click(screen.getByRole('button', { name: /Lưu hồ sơ/ }));
    await waitFor(() => expect(scriptService.saveStemBrief).toHaveBeenCalledTimes(1));
    const sent = vi.mocked(scriptService.saveStemBrief).mock.calls[0][2].brief;
    expect(sent).toMatchObject({
      policyVersionId: 'policy-thcs', gradeKey: 'GRADE_8', subjectKeys: ['Physics'], outcomeIds: [],
      context: { primary: { key: 'IN_CLASS_SCREEN' } }, distributionChannels: ['DEPARTMENT_LIBRARY'],
    });
    expect(sent.steps?.find((s) => s.stepKey === 'OPENING_PROBLEM')?.sceneIds).toEqual(['s1']);
    expect(sent.steps?.find((s) => s.stepKey === 'CLOSING_SHARE_REFLECT')?.sceneIds).toEqual(['s3']);
    expect(sent.studentTasks[0].executionContextKey).toBe('IN_CLASS_SCREEN');
    expect(() => ref.current!.assertSubmitReady()).not.toThrow();
  });

  it('offers no prefill when STEM is off', async () => {
    vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({ effectiveMode: 'OFF' }));
    render(<StemBriefPanel {...panelProps()} />);
    await ready();
    expect(screen.queryByRole('button', { name: /Gợi ý điền nhanh/ })).toBeNull();
    expect(screen.queryByTestId('stem-tab-missing-OVERVIEW')).toBeNull();
  });
});
