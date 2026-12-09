import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../services/apiClient';
import { StemErrorNotice } from './StemErrorNotice';

afterEach(cleanup);

const validationFailed = () => new ApiError('STEM validation failed', 'STEM_VALIDATION_FAILED', 400, {
  findings: [
    { ruleId: 'TECH-CONTEXT', field: 'brief.context.primary', severity: 'ERROR', message: 'Primary context is incomplete' },
    { ruleId: 'TECH-OBJECTIVE', field: 'brief.objectives.OBJ-1', severity: 'ERROR', message: 'Objective needs outcome/action/observable evidence' },
    { ruleId: 'TECH-OBJECTIVE', field: 'brief.objectives.OBJ-2', severity: 'ERROR', message: 'Objective needs outcome/action/observable evidence' },
    { ruleId: 'TECH-PROVENANCE', field: 'brief', severity: 'WARN', message: 'DRAFT/UNVERIFIED: no scientific verification' },
  ],
});

/** Text a reader sees without opening "Chi tiết kỹ thuật". */
function visibleText(container: HTMLElement) {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('details').forEach((d) => d.remove());
  return copy.textContent ?? '';
}

describe('StemErrorNotice in plain Vietnamese', () => {
  it('lists what to complete without codes or English server text', () => {
    const { container } = render(<StemErrorNotice error={validationFailed()} onReload={vi.fn()} onRetryReady={vi.fn()} />);

    expect(screen.getByText('Hồ sơ STEM chưa đủ điều kiện để gửi duyệt.')).toBeTruthy();
    expect(screen.getByText('Cần bổ sung (2):')).toBeTruthy();
    expect(screen.getByText('Bối cảnh sử dụng chưa đủ hoặc bị trùng.')).toBeTruthy();
    expect(screen.getByText('Lưu ý (không chặn gửi):')).toBeTruthy();

    const shown = visibleText(container);
    expect(shown).not.toMatch(/TECH-|STEM_|brief\.|validation failed|Primary context/);
    // The two objectives share one sentence and one place, so they show once.
    expect(shown.match(/Mục tiêu học tập chưa đủ/g)).toHaveLength(1);
  });

  it('keeps the raw codes under "Chi tiết kỹ thuật"', () => {
    const { container } = render(<StemErrorNotice error={validationFailed()} onReload={vi.fn()} />);
    const details = container.querySelector('details');
    expect(details?.textContent).toContain('STEM_VALIDATION_FAILED');
    expect(details?.textContent).toContain('[TECH-CONTEXT] brief.context.primary: Primary context is incomplete');
  });

  it('turns an English message without a known code into a Vietnamese sentence', () => {
    const { container } = render(<StemErrorNotice error={new ApiError('Rubric not found', 'NOT_FOUND', 404)} onReload={vi.fn()} />);
    expect(screen.getByText('Không tìm thấy dữ liệu (có thể đã bị xóa).')).toBeTruthy();
    expect(visibleText(container)).not.toContain('Rubric not found');
  });

  it('shows a Vietnamese server message as it is, with the field it names', () => {
    render(<StemErrorNotice error={new ApiError('Tiêu chí X không có trong Rubric.', 'BAD_REQUEST', 400, { field: 'criteria.key' })} onReload={vi.fn()} />);
    expect(screen.getByText('Tiêu chí X không có trong Rubric.')).toBeTruthy();
    expect(screen.getByText('Ở mục: Tiêu chí Rubric')).toBeTruthy();
  });

  it('supports Click-to-Fix jump buttons and direct open-brief button on STEM_VALIDATION_FAILED', () => {
    const onJump = vi.fn();
    const onOpen = vi.fn();
    render(
      <StemErrorNotice
        error={validationFailed()}
        onReload={vi.fn()}
        onJumpToFinding={onJump}
        onOpenStemBrief={onOpen}
      />
    );

    const openBtn = screen.getByRole('button', { name: 'Mở Hồ Sơ STEM để bổ sung' });
    openBtn.click();
    expect(onOpen).toHaveBeenCalledTimes(1);

    const jumpButtons = screen.getAllByRole('button', { name: /Điền ngay:/ });
    expect(jumpButtons).toHaveLength(2);
    jumpButtons[0].click();
    expect(onJump).toHaveBeenCalledWith(expect.objectContaining({ ruleId: 'TECH-CONTEXT', field: 'brief.context.primary' }));
    jumpButtons[1].click();
    expect(onJump).toHaveBeenCalledWith(expect.objectContaining({ ruleId: 'TECH-OBJECTIVE' }));
  });

  it('shows a clear Vietnamese explanation right in the visible alert for STEM_INVALID_FIELD like Policy is not assigned', () => {
    const err = new ApiError('Policy is not assigned', 'STEM_INVALID_FIELD', 400, {
      field: 'brief.policyVersionId',
    });
    const { container } = render(<StemErrorNotice error={err} onReload={vi.fn()} onRetryReady={vi.fn()} />);

    const shown = visibleText(container);
    expect(shown).toContain('Dữ liệu STEM chưa hợp lệ.');
    expect(shown).toContain('Ở mục: Chính sách STEM');
    expect(shown).toContain('Chính sách STEM đã chọn chưa được gán cho nhóm làm việc (Workspace) này');
    expect(shown).not.toContain('Policy is not assigned');
    expect(shown).not.toContain('STEM_INVALID_FIELD');
  });
});
