import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectDashboardView, thumbTone } from './ProjectDashboardView';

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
    fireEvent.change(screen.getByLabelText('Kiến thức cần dạy trong video mới'), { target: { value: 'Định luật Ôm ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu soạn với chủ đề này' }));
    expect(open).toHaveBeenCalledWith('Định luật Ôm');
  });

  it('fills the box from a shortcut card', () => {
    const open = vi.fn();
    render(<ProjectDashboardView {...base} currentRole="writer" onOpenCreateProjectModal={open} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dùng chủ đề Quang hợp' }));
    expect((screen.getByLabelText('Kiến thức cần dạy trong video mới') as HTMLTextAreaElement).value).toBe('Quang hợp');
    expect(open).not.toHaveBeenCalled();
  });

  it('shows reviewers what waits for them instead of the box', () => {
    render(<ProjectDashboardView {...base} currentRole="reviewer" onOpenCreateProjectModal={vi.fn()} />);
    expect(screen.queryByLabelText('Kiến thức cần dạy trong video mới')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Lối tắt' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Chưa có kịch bản hay video nào chờ bạn duyệt' })).toBeTruthy();
  });

  it('hides create, propose and archive actions when workspaceReadOnly is true (BR-NEW-D)', () => {
    render(
      <ProjectDashboardView
        {...base}
        scripts={[{ id: 'p1', title: 'Bài 1', subject: 'Physics', gradeLevel: 'Lớp 8', scriptStatus: 'DRAFT', scenes: [] } as any]}
        currentRole="writer"
        workspaceReadOnly
        onOpenCreateProjectModal={vi.fn()}
        onProposeProject={vi.fn()}
        canArchiveProject={() => true}
        onArchiveProject={vi.fn()}
      />
    );
    expect(screen.queryByLabelText('Kiến thức cần dạy trong video mới')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Đề xuất dự án' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Lưu trữ dự án/ })).toBeNull();
  });
});

it('marks projects that have no curriculum requirement', () => {
  const row = (id: string, curriculumCode: string | null) =>
    ({ id, title: id, subject: 'Physics', gradeLevel: 'Lớp 8', curriculumCode, scriptStatus: 'DRAFT', scenes: [] }) as any;
  render(<ProjectDashboardView {...base} scripts={[row('cũ', null), row('mới', 'KHTN8.49.8')]} currentRole="writer" onOpenCreateProjectModal={vi.fn()} />);
  expect(screen.getAllByText('Chưa đối chiếu chương trình')).toHaveLength(1);
});

describe('stage filter', () => {
  it('lets a writer find the projects whose video waits for review', () => {
    const row = (id: string, videoStatus: string) =>
      ({ id, title: id, subject: 'Physics', gradeLevel: 'Lớp 8', scriptStatus: 'APPROVED', videoStatus, scenes: [] }) as any;
    render(<ProjectDashboardView {...base} scripts={[row('Đang duyệt', 'IN_QA'), row('Đang dựng', 'NOT_RENDERED')]}
      currentRole="writer" onOpenCreateProjectModal={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Chờ duyệt video/ }));
    expect(screen.getAllByText('Đang duyệt').length).toBeGreaterThan(0);
    expect(screen.queryByText('Đang dựng')).toBeNull();
  });
});

describe('project card colour', () => {
  const card = (scriptStatus: string, videoStatus: string) => thumbTone({ scriptStatus, videoStatus } as any);

  it('is dark once the clip is approved or published', () => {
    expect(card('APPROVED', 'APPROVED')).toBe('dark');
    expect(card('APPROVED', 'PUBLISHED')).toBe('dark');
  });

  it('is light while the work is still going', () => {
    expect(card('DRAFT', 'NOT_RENDERED')).toBe('light');
    expect(card('IN_REVIEW', 'NOT_RENDERED')).toBe('light');
    expect(card('CHANGE_REQUESTED', 'NOT_RENDERED')).toBe('light');
    expect(card('APPROVED', 'NOT_RENDERED')).toBe('light');
    expect(card('APPROVED', 'RENDERING')).toBe('light');
    expect(card('APPROVED', 'IN_QA')).toBe('light');
  });

  it('goes back to light once a published clip is withdrawn', () => {
    expect(card('APPROVED', 'WITHDRAWN')).toBe('light');
  });
});

describe('grade formatting and producer CTA', () => {
  it('formats GRADE_8 as Lớp 8 and differentiates producer CTA with vs without videoUrl', () => {
    render(
      <ProjectDashboardView
        {...base}
        scripts={[
          { id: 'no-mp4', title: 'Chưa kết xuất', subject: 'Physics', gradeLevel: 'GRADE_8', curriculumCode: 'KHTN8.49.10', scriptStatus: 'APPROVED', videoStatus: 'APPROVED', scenes: [] } as any,
          { id: 'has-mp4', title: 'Đã có MP4', subject: 'Physics', gradeLevel: 'GRADE_8', curriculumCode: 'KHTN8.49.10', scriptStatus: 'APPROVED', videoStatus: 'APPROVED', videoUrl: 'https://cdn.example/clip.mp4', scenes: [] } as any,
        ]}
        currentRole="producer"
        onOpenCreateProjectModal={vi.fn()}
      />
    );
    expect(screen.getAllByText('Lớp 8 · 0 cảnh')).toHaveLength(2);
    expect(screen.queryByText(/GRADE_8/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Kết xuất & xuất bản: Chưa kết xuất' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xuất bản video: Đã có MP4' })).toBeTruthy();
  });

  it('shows matching skeleton placeholders instead of a false empty state while loading', () => {
    render(
      <ProjectDashboardView
        {...base}
        scripts={[]}
        currentRole="dashboard"
        isLoading
        onOpenCreateProjectModal={vi.fn()}
      />
    );
    expect(screen.getByRole('status').textContent).toContain('Đang tải danh sách dự án');
    expect(screen.queryByText('Chưa có dự án nào.')).toBeNull();
    expect(screen.queryByText(/Toàn bộ dự án của/)).toBeNull();
  });
});
