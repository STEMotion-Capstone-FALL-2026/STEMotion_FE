import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { StemVideoOverlay } from '@/types/stem';
import { StemLayer } from './StemLayer';

const clock = vi.hoisted(() => ({ frame: 0 }));
vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 600, width: 1920, height: 1080 }),
}));

const overlay: StemVideoOverlay = {
  v: 1,
  context: 'IN_CLASS_SCREEN',
  scope: 'Vì sao quả bóng nảy thấp dần?',
  objectives: ['Giải thích sự chuyển hóa năng lượng'],
  contributions: [{ component: 'S', explanation: 'Năng lượng' }, { component: 'M', explanation: 'Tỉ số độ cao' }],
  task: { action: 'Thả bóng ở ba độ cao', materials: 'Bóng, thước', safety: 'Giữ khoảng trống' },
  safety: null,
  scenes: { s2: [{ component: 'M', explanation: 'Tính tỉ số độ cao nảy' }] },
};

beforeEach(() => { clock.frame = 0; });

it('opens the first scene with the problem, the objectives and the S-T-E-M coverage', () => {
  clock.frame = 60;
  render(<StemLayer overlay={overlay} sceneId="s1" durationInFrames={600} isFirst isLast={false} gradeLevel="8" subject="Physics" />);
  expect(screen.getByRole('region', { name: 'Mở đầu STEM' })).toBeDefined();
  expect(screen.getByText('Vì sao quả bóng nảy thấp dần?')).toBeDefined();
  expect(screen.getByText('Lớp 8 · Vật lý')).toBeDefined();
  expect(screen.getByText('Dùng khi: Chiếu chung trong lớp')).toBeDefined();
  expect(screen.getByLabelText('Kỹ thuật (không có)')).toBeDefined();
});

it('lights the components the brief ties to a scene, with the explanation as a callout', () => {
  clock.frame = 40;
  render(<StemLayer overlay={overlay} sceneId="s2" durationInFrames={300} isFirst={false} isLast={false} />);
  expect(screen.queryByRole('region')).toBeNull();
  expect(screen.getByLabelText('Toán học')).toBeDefined();
  expect(screen.getByLabelText('Khoa học (không có)')).toBeDefined();
  expect(screen.getByText('Tính tỉ số độ cao nảy')).toBeDefined();
});

it('closes the last scene with each contribution and the learner task', () => {
  clock.frame = 560;
  render(<StemLayer overlay={overlay} sceneId="s9" durationInFrames={600} isFirst={false} isLast />);
  expect(screen.getByRole('region', { name: 'Tổng kết STEM' })).toBeDefined();
  expect(screen.getByText('Thả bóng ở ba độ cao')).toBeDefined();
  expect(screen.getByText('Chuẩn bị: Bóng, thước')).toBeDefined();
  expect(screen.getByText('An toàn: Giữ khoảng trống')).toBeDefined();
});

it('draws nothing for a clip without a STEM brief', () => {
  clock.frame = 60;
  const { container } = render(<StemLayer overlay={null} sceneId="s1" durationInFrames={600} isFirst isLast />);
  expect(container.innerHTML).toBe('');
});

it('takes the ink-on-paper look in the notebook theme', async () => {
  const { VideoSeedContext } = await import('../flat/variation');
  clock.frame = 60;
  render(
    <VideoSeedContext.Provider value="ws::notebook">
      <StemLayer overlay={overlay} sceneId="s1" durationInFrames={600} isFirst isLast={false} />
    </VideoSeedContext.Provider>
  );
  const card = screen.getByRole('region', { name: 'Mở đầu STEM' });
  expect(card.getAttribute('style')).toContain('3px solid rgb(28, 25, 23)');
  expect(card.getAttribute('style')).toContain('box-shadow: 6px 6px 0');
});
