import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SceneData } from '../../types/stem';
import { SceneErrorBoundary } from './FullSTEMVideo';

function Lesson({ valid }: { valid: boolean }) {
  if (!valid) throw new Error('Invalid visual');
  return <div>Updated lesson</div>;
}

it('retries a failed scene after editing it without changing its ID', () => {
  const scene = { id: 's', title: 'Original', type: 'TITLE_HERO' } as SceneData;
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const player = render(<SceneErrorBoundary scene={scene}><Lesson valid={false} /></SceneErrorBoundary>);
    expect(screen.getByText('Original')).toBeDefined();
    player.rerender(<SceneErrorBoundary scene={{ ...scene, title: 'Edited' }}><Lesson valid /></SceneErrorBoundary>);
    expect(screen.getByText('Updated lesson')).toBeDefined();
  } finally {
    error.mockRestore();
    warn.mockRestore();
  }
});
