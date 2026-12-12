import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectDashboardView } from './ProjectDashboardView';

afterEach(cleanup);

const base = {
  scripts: [],
  activeGroupName: 'Tổ KHTN',
  onSelectProject: vi.fn(),
  onRefresh: vi.fn(),
};

describe('dashboard topic box', () => {
  it('hands the typed topic to the create dialog', () => {
    const open = vi.fn();
    render(<ProjectDashboardView {...base} currentRole="writer" onOpenCreateProjectModal={open} />);
    fireEvent.change(screen.getByLabelText('Chủ đề bài học cho video mới'), { target: { value: 'Định luật Ôm ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu soạn với chủ đề này' }));
    expect(open).toHaveBeenCalledWith('Định luật Ôm');
  });

  it('fills the box from a shortcut card', () => {
    const open = vi.fn();
    render(<ProjectDashboardView {...base} currentRole="writer" onOpenCreateProjectModal={open} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng chủ đề Quang hợp ở thực vật' }));
    expect((screen.getByLabelText('Chủ đề bài học cho video mới') as HTMLTextAreaElement).value).toBe('Quang hợp ở thực vật');
    expect(open).not.toHaveBeenCalled();
  });

  it('shows reviewers what waits for them instead of the box', () => {
    render(<ProjectDashboardView {...base} currentRole="reviewer" onOpenCreateProjectModal={vi.fn()} />);
    expect(screen.queryByLabelText('Chủ đề bài học cho video mới')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Lối tắt' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Chưa có kịch bản hay video nào chờ bạn duyệt' })).toBeTruthy();
  });
});
