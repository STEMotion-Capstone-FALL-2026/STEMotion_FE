import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StemPolicyPanel } from './StemPolicyPanel';
import { apiClient } from '../../../services/apiClient';

afterEach(() => {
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

    render(<StemPolicyPanel />);
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm YCCĐ mới' }));

    await screen.findByText('Tiểu học (Lớp 1-5)');
    fireEvent.change(screen.getByPlaceholderText('VD: SCI4-WATER-01'), { target: { value: 'SCI4-WATER-01' } });
    fireEvent.change(screen.getByPlaceholderText(/tính chất của nước/), { target: { value: 'Vận dụng tính chất của nước để lọc nước đơn giản.' } });
    fireEvent.change(screen.getByLabelText('Hồ sơ cấp học (Profile)'), { target: { value: 'prof-1' } });
    fireEvent.change(screen.getByLabelText('Văn bản nguồn'), { target: { value: 'src-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu YCCĐ vào danh mục' }));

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
    expect((await screen.findByRole('status')).textContent).toContain('Đã thêm YCCĐ "SCI4-WATER-01"');
  });

  it('imports items from an uploaded JSON pack file', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ created: 2, skipped: 0 });

    render(<StemPolicyPanel />);
    const fileInput = screen.getByLabelText('Chọn file JSON gói danh mục') as HTMLInputElement;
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
    expect((await screen.findByRole('status')).textContent).toContain('Đã nhập từ file custom-pack.json: 2 mục mới, 0 mục đã có.');
  });
});
