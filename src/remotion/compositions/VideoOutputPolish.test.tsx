import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SceneData } from '../../types/stem';
import { LessonProgressBar } from './LessonProgressBar';
import { DiagramGraphic } from './DiagramGraphic';
import { SafeAudio } from './FullSTEMVideo';
import { CaptionTrack } from '../captions/CaptionTrack';
import { VideoSeedContext } from '../flat/variation';

const clock = vi.hoisted(() => ({ frame: 60 }));
const capturedAudio = vi.hoisted(() => ({ volume: undefined as unknown }));

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => clock.frame,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 300, width: 1920, height: 1080 }),
  Audio: (props: Record<string, unknown>) => {
    capturedAudio.volume = props.volume;
    return <audio data-src={String(props.src || '')} />;
  },
}));

describe('Video Output Polish (Progress Bar, Audio Envelope, Captions, Diagrams)', () => {
  const scenes: SceneData[] = [
    { id: 's1', type: 'TITLE_HERO', title: 'Mở đầu', subtitle: 'Sub', subject: 'Physics', gradeLevel: 'Lớp 8', badgeText: 'STEM', narration: '', durationInFrames: 100 },
    { id: 's2', type: 'OUTRO', title: 'Tổng kết', summaryPoints: ['A'], nextLessonSuggestion: 'B', instructorName: 'C', narration: '', durationInFrames: 200 },
  ];

  it('renders a segmented bottom LessonProgressBar proportional to scenes', () => {
    clock.frame = 50;
    render(<LessonProgressBar scenes={scenes} theme="blueprint" />);
    const bar = screen.getByLabelText('Tiến độ bài học');
    expect(bar.children.length).toBe(2);
    expect((bar.children[0].firstElementChild as HTMLElement).style.width).toBe('50%');
    expect((bar.children[1].firstElementChild as HTMLElement).style.width).toBe('0%');
  });

  it('applies smooth fade-in and fade-out audio volume envelope when durationInFrames is provided', () => {
    capturedAudio.volume = undefined;
    render(<SafeAudio src="/voice.mp3" durationInFrames={90} />);
    expect(typeof capturedAudio.volume).toBe('function');
    const vol = capturedAudio.volume as (f: number) => number;
    expect(vol(0)).toBe(0);
    expect(vol(4)).toBe(1);
    expect(vol(45)).toBe(1);
    expect(vol(90)).toBe(0);
  });

  it('renders multi-orbital atom, organelle-rich cell, and angle-annotated pendulum diagrams', () => {
    const atom = render(<DiagramGraphic type="atom" frame={15} fps={30} />);
    expect(atom.getByRole('img', { name: 'Minh họa nguyên tử' }).querySelectorAll('ellipse').length).toBe(3);

    const cell = render(<DiagramGraphic type="cell" frame={15} fps={30} />);
    expect(cell.getByRole('img', { name: 'Minh họa tế bào' }).querySelectorAll('ellipse').length).toBe(5);

    const pendulum = render(<DiagramGraphic type="pendulum" frame={15} fps={30} />);
    expect(pendulum.getByRole('img', { name: 'Con lắc' }).textContent).toContain('α=');
  });

  it('renders CaptionTrack styles and hides captions when styleMode is hidden', () => {
    const words = [
      { text: 'Xin', start: 0, end: 0.4 },
      { text: 'chào', start: 0.4, end: 0.8 },
    ];
    clock.frame = 15; // 0.5s
    const { rerender } = render(<CaptionTrack words={words} styleMode="karaoke-pill" />);
    expect(screen.getByText('chào')).toBeDefined();

    rerender(<CaptionTrack words={words} styleMode="hidden" />);
    expect(screen.queryByText('chào')).toBeNull();
  });

  it('uses constant word padding in karaoke-pill to prevent horizontal jitter and supports daylight theme', () => {
    const words = [
      { text: 'Xin', start: 0, end: 0.4 },
      { text: 'chào', start: 0.4, end: 0.8 },
    ];
    clock.frame = 15;
    render(
      <VideoSeedContext.Provider value="ws::daylight">
        <CaptionTrack words={words} styleMode="karaoke-pill" />
      </VideoSeedContext.Provider>
    );
    const inactive = screen.getByText('Xin') as HTMLElement;
    const active = screen.getByText('chào') as HTMLElement;
    expect(inactive.style.padding).toBe('2px 8px');
    expect(active.style.padding).toBe('2px 8px');
  });
});
