import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemplateCatalogModal } from './TemplateCatalogModal';
import { adminService } from '../../services/adminService';
import { STEM_TEMPLATES_CATALOG } from '../../constants/templatesCatalog';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TemplateCatalogModal backend template sync', () => {
  it('loads active Admin templates from backend and lets Producer insert them', async () => {
    const getSpy = vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([
      {
        id: 'tpl-custom-1',
        name: 'Mô phỏng Mạch điện Định luật Ôm',
        category: 'Physics',
        previewUrl: 'DIAGRAM_EXPLAINER',
        isActive: true,
      },
      {
        id: 'tpl-inactive',
        name: 'Mẫu đang ẩn',
        category: 'Physics',
        previewUrl: 'DIAGRAM_EXPLAINER',
        isActive: false,
      },
    ]);
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(<TemplateCatalogModal isOpen={true} onClose={onClose} onSelectTemplate={onSelect} />);

    expect(await screen.findByText('Mô phỏng Mạch điện Định luật Ôm')).toBeTruthy();
    expect(screen.queryByText('Mẫu đang ẩn')).toBeNull();
    expect(getSpy).toHaveBeenCalledWith(true);

    const insertButtons = screen.getAllByRole('button', { name: /\+ Chèn Vào Video/i });
    fireEvent.click(insertButtons[0]);

    expect(onSelect).toHaveBeenCalledWith('DIAGRAM_EXPLAINER', 'Mô phỏng Mạch điện Định luật Ôm');
    expect(onClose).toHaveBeenCalled();
  });

  it('falls back cleanly to built-in templates when backend request fails', async () => {
    vi.spyOn(adminService, 'getAdminTemplates').mockRejectedValue(new Error('Network error'));

    render(<TemplateCatalogModal isOpen={true} onClose={vi.fn()} onSelectTemplate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(new RegExp(`${STEM_TEMPLATES_CATALOG.length} Mẫu Phân Cảnh STEM`))).toBeTruthy();
    });
  });
});
