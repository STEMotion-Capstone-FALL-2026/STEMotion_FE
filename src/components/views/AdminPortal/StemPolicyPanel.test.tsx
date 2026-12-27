import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StemPolicyPanel } from './StemPolicyPanel';
import { apiClient } from '../../../services/apiClient';
import { authService } from '../../../services/authService';
import { scriptService } from '../../../services/scriptService';
import { workspaceService } from '../../../services/workspaceService';
import { AppToaster } from '../../layout/ToastContainer';
import { choose, optionsOf } from '../../../test/select';
import { dismissAppToast } from '../../../lib/toast';

afterEach(() => {
  dismissAppToast();
  cleanup();
  vi.restoreAllMocks();
});

describe('StemPolicyPanel', () => {
  it('submits a new OUTCOME directly via /stem/catalog/import with DRAFT/UNVERIFIED status', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('kind=PROFILE')) {
        return [{ id: 'prof-1', kind: 'PROFILE', logicalKey: 'stem-profile-primary', version: 1, status: 'DRAFT', verificationStatus: 'UNVERIFIED', data: { name: 'Tiểu học (Lớp 1-5)' } }];
      }
      if (url.includes('kind=SOURCE_EDITION')) {
        return [{ id: 'src-1', kind: 'SOURCE_EDITION', logicalKey: 'stem-source-gdpt2018', version: 1, status: 'DRAFT', verificationStatus: 'UNVERIFIED', data: { docNumber: '32/2018/TT-BGDDT', title: 'CT GDPT 2018' } }];
      }
      return [];
    });

    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 1, skipped: 0 });

    render(
      <>
        <AppToaster />
        <StemPolicyPanel />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Thêm yêu cầu cần đạt' }));

    await waitFor(() => expect(optionsOf(screen.getByRole('combobox', { name: /^Hồ sơ cấp học/ }))).toContain('prof-1'));
    fireEvent.change(screen.getByPlaceholderText('Ví dụ: SCI4-WATER-01'), { target: { value: 'SCI4-WATER-01' } });
    fireEvent.change(screen.getByPlaceholderText(/tính chất của nước/), { target: { value: 'Vận dụng tính chất của nước để lọc nước đơn giản.' } });
    choose(screen.getByRole('combobox', { name: /^Hồ sơ cấp học/ }), 'prof-1');
    choose(screen.getByRole('combobox', { name: /^Văn bản nguồn/ }), 'src-1');
    fireEvent.click(screen.getByRole('button', { name: 'Lưu vào danh mục' }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      '/stem/catalog/import',
      expect.objectContaining({
        schemaVersion: 'stem.v1',
        items: [
          expect.objectContaining({
            kind: 'OUTCOME',
            logicalKey: 'stem-outcome-grade_4-science-sci4-water-01',
            versionNo: 1,
            status: 'DRAFT',
            parentId: 'prof-1',
            sourceId: 'src-1',
            data: expect.objectContaining({
              gradeKey: 'GRADE_4',
              subjectKey: 'Science',
              code: 'SCI4-WATER-01',
              text: 'Vận dụng tính chất của nước để lọc nước đơn giản.',
              verificationStatus: 'UNVERIFIED',
            }),
          }),
        ],
      })
    );
    expect((await screen.findByRole('status')).textContent).toContain('Đã thêm yêu cầu cần đạt "SCI4-WATER-01"');
  });

  it('imports items from an uploaded JSON pack file', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 2, skipped: 0 });

    render(
      <>
        <AppToaster />
        <StemPolicyPanel />
      </>
    );
    const fileInput = screen.getByLabelText('Chọn tệp JSON') as HTMLInputElement;
    const jsonText = JSON.stringify({
      schemaVersion: 'stem.v1',
      items: [
        { kind: 'OUTCOME', logicalKey: 'o1', versionNo: 1, data: { code: 'C1', text: 'T1' } },
        { kind: 'OUTCOME', logicalKey: 'o2', versionNo: 1, data: { code: 'C2', text: 'T2' } },
      ],
    });
    const file = new File([jsonText], 'custom-pack.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => jsonText });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(
      '/stem/catalog/import',
      expect.objectContaining({
        schemaVersion: 'stem.v1',
        items: expect.arrayContaining([
          expect.objectContaining({ logicalKey: 'o1' }),
          expect.objectContaining({ logicalKey: 'o2' }),
        ]),
      })
    );
    expect((await screen.findByRole('status')).textContent).toContain('Đã nhập tệp "custom-pack.json": 2 mục mới, 0 mục đã có.');
  });

  it('lets an Admin pick a workspace and set its mode; policies follow the grade, so none is assigned', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockReturnValue({
      id: 'admin-1',
      name: 'Admin 1',
      email: 'admin1@stemotion.vn',
      systemRole: 'ADMIN',
      requiresPasswordChange: false,
    });
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-aaa', name: 'aaa', membersCount: 3, activeProjects: 1, status: 'ACTIVE' },
      { id: 'ws-demo', name: 'Team Demo', membersCount: 4, activeProjects: 2, status: 'ACTIVE' },
    ]);
    vi.spyOn(workspaceService, 'getCachedWorkspaceId').mockReturnValue('ws-aaa');
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({
      workspaceId: 'ws-aaa',
      mode: 'OFF',
      modeRevision: 1,
      policyVersionIds: [],
      defaultPolicyVersionId: null,
    });
    vi.spyOn(scriptService, 'getCatalog').mockResolvedValue([
      {
        id: 'pol-thcs',
        kind: 'POLICY',
        logicalKey: 'stem-policy-lower-secondary',
        version: 1,
        revision: 1,
        status: 'DRAFT',
        verificationStatus: 'UNVERIFIED',
        data: { name: 'Hướng dẫn STEM THCS (CV 3089)' },
      },
    ]);
    const saveSettings = vi.spyOn(scriptService, 'saveWorkspaceStemSettings').mockResolvedValue({
      workspaceId: 'ws-aaa',
      mode: 'STRICT',
      modeRevision: 2,
      policyVersionIds: [],
      defaultPolicyVersionId: null,
    });

    render(
      <>
        <AppToaster />
        <StemPolicyPanel />
      </>
    );

    expect((await screen.findByRole('combobox', { name: /^Không gian làm việc/ })).textContent).toContain('aaa');

    choose(await screen.findByRole('combobox', { name: /^Mức kiểm tra hồ sơ STEM/ }), 'STRICT');

    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(saveSettings).toHaveBeenCalledTimes(1));
    expect(saveSettings).toHaveBeenCalledWith(
      'ws-aaa',
      expect.objectContaining({
        mode: 'STRICT',
        baseRevision: 1,
        policyVersionIds: [],
      })
    );
    expect(await screen.findByText(/Đã đổi mức kiểm tra hồ sơ STEM thành "Bắt buộc"/)).toBeTruthy();
  });

  it('filters OUTCOME subjects strictly by CT GDPT 2018 education level and locks read-only workspaces', async () => {
    vi.spyOn(workspaceService, 'getAllWorkspaces').mockResolvedValue([
      { id: 'ws-archived', name: 'Tổ Lưu trữ', membersCount: 3, activeProjects: 0, status: 'ARCHIVED' },
    ]);
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({
      workspaceId: 'ws-archived',
      mode: 'ADVISORY',
      modeRevision: 1,
      policyVersionIds: [],
      defaultPolicyVersionId: null,
    });

    render(
      <>
        <AppToaster />
        <StemPolicyPanel />
      </>
    );

    const modeSelect = await screen.findByRole('combobox', { name: /^Mức kiểm tra hồ sơ STEM/ });
    expect((modeSelect as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Thêm yêu cầu cần đạt' }));
    const gradeSelect = screen.getByRole('combobox', { name: /^Lớp/ });
    const subjectSelect = screen.getByRole('combobox', { name: /^Môn học/ });

    // Grade 4 (Primary 4-5): Science, Math, ComputerScience — NO Physics/Chemistry/Biology
    expect(optionsOf(subjectSelect)).toEqual(['Science', 'Math', 'ComputerScience']);

    // Switch to Grade 7 (Lower Secondary 6-9): Physics (KHTN), Math, ComputerScience, Technology
    choose(gradeSelect, 'GRADE_7');
    expect(optionsOf(subjectSelect)).toEqual(['Physics', 'Math', 'ComputerScience', 'Technology']);
    expect(subjectSelect.textContent).toContain('Khoa học tự nhiên');
  });
});
