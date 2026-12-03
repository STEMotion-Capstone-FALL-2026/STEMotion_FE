import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiagramExplainerInspector } from './ScienceSceneInspectors';
import { DiagramExplainer } from '../../../../remotion/compositions/DiagramExplainer';
import { assertPresentationIdentity } from '../../../../services/stemClient';
import { compositionService } from '../../../../services/compositionService';
import { apiClient } from '../../../../services/apiClient';
import type { DiagramExplainerProps, SceneData } from '../../../../types/stem';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 30,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const baseCircuitScene = (): DiagramExplainerProps => ({
  id: 'scene-circuit-compare',
  type: 'DIAGRAM_EXPLAINER',
  title: 'So sánh mạch điện',
  diagramTitle: 'Mạch nối tiếp vs song song',
  svgType: 'circuit',
  motionVersion: 1,
  durationInFrames: 180,
  narration: 'So sánh hai sơ đồ mạch điện độc lập.',
  labels: [],
  circuits: [
    { id: 'circuit-a', label: 'Sơ đồ A', branches: [{ id: 'a-1', bulbs: 2 }] },
    {
      id: 'circuit-b',
      label: 'Sơ đồ B',
      branches: [
        { id: 'b-1', bulbs: 2 },
        { id: 'b-2', bulbs: 1 },
      ],
    },
  ],
});

function CircuitTestHarness({
  initialScene,
  onSceneUpdate,
}: {
  initialScene: DiagramExplainerProps;
  onSceneUpdate: (scene: DiagramExplainerProps) => void;
}) {
  const [scene, setScene] = useState<DiagramExplainerProps>(initialScene);
  const updateSceneProperty = (updater: (s: SceneData) => SceneData) => {
    setScene((prev) => {
      const next = assertPresentationIdentity(prev, updater(prev)) as DiagramExplainerProps;
      onSceneUpdate(next);
      return next;
    });
  };
  return (
    <div>
      <DiagramExplainerInspector scene={scene} updateSceneProperty={updateSceneProperty} />
      <DiagramExplainer {...scene} />
    </div>
  );
}

describe('Producer multi-circuit editor, persistence, and isolation', () => {
  it('supports add/rename/delete circuit, add/delete branch, bulb edits, save & reopen, and isolates Circuit A when editing Circuit B', async () => {
    let latestScene: DiagramExplainerProps = baseCircuitScene();

    render(
      <CircuitTestHarness
        initialScene={latestScene}
        onSceneUpdate={(next) => {
          latestScene = next;
        }}
      />
    );

    const snapshotA = structuredClone(latestScene.circuits![0]);

    // 1. Edit Circuit B: rename, change bulb count on branch 2, add branch 3, then delete branch 3
    fireEvent.change(screen.getByLabelText('Tên sơ đồ 2'), {
      target: { value: 'Sơ đồ B (Song song)' },
    });
    fireEvent.change(screen.getByLabelText('Số bóng nhánh 2 của Sơ đồ B (Song song)'), {
      target: { value: '3' },
    });
    fireEvent.click(screen.getByLabelText('Thêm nhánh cho Sơ đồ B (Song song)'));
    expect(latestScene.circuits![1].branches.length).toBe(3);

    fireEvent.click(screen.getByLabelText('Xóa nhánh 3 của Sơ đồ B (Song song)'));
    expect(latestScene.circuits![1].branches.length).toBe(2);
    expect(latestScene.circuits![1].branches[1].bulbs).toBe(3);

    // Confirm Circuit A is 100% untouched
    expect(latestScene.circuits![0]).toEqual(snapshotA);

    // 2. Add a 3rd circuit and delete it cleanly
    fireEvent.click(screen.getByRole('button', { name: /Thêm sơ đồ/i }));
    expect(latestScene.circuits!.length).toBe(3);
    fireEvent.click(screen.getByLabelText('Xóa sơ đồ Sơ đồ C'));
    expect(latestScene.circuits!.length).toBe(2);
    expect(latestScene.circuits![0]).toEqual(snapshotA);

    // 3. Save & reopen round-trip through compositionService
    let persistedPayload: string | null = null;
    vi.spyOn(apiClient, 'put').mockImplementation(async (_url, body: any) => {
      persistedPayload = JSON.stringify(body.scenes);
      return {
        id: 'comp-1',
        projectId: 'proj-1',
        scriptVersionId: 'v1',
        scriptVersionNo: 1,
        revision: 2,
        editable: true,
        scenes: JSON.parse(persistedPayload),
      } as any;
    });
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      id: 'comp-1',
      projectId: 'proj-1',
      scriptVersionId: 'v1',
      scriptVersionNo: 1,
      revision: 2,
      editable: true,
      scenes: JSON.parse(persistedPayload!),
    }));

    const saved = await compositionService.save('proj-1', 1, [latestScene]);
    expect(saved.revision).toBe(2);

    const reopened = await compositionService.get('proj-1');
    const reopenedScene = reopened.scenes[0] as DiagramExplainerProps;
    expect(reopenedScene.circuits).toHaveLength(2);
    expect(reopenedScene.circuits![0]).toEqual(snapshotA);
    expect(reopenedScene.circuits![1].label).toBe('Sơ đồ B (Song song)');
    expect(reopenedScene.circuits![1].branches.map((b) => b.bulbs)).toEqual([2, 3]);

    // 4. Re-render SVG from reopened scene and verify both circuits remain intact & isolated
    cleanup();
    render(<DiagramExplainer {...reopenedScene} />);
    const svg = screen.getByRole('img', { name: 'Mạch điện kín' });
    const groupA = svg.querySelector('[data-circuit-id="circuit-a"]')!;
    const groupB = svg.querySelector('[data-circuit-id="circuit-b"]')!;
    expect(groupA.querySelectorAll('[data-bulb-index]').length).toBe(2);
    expect(groupB.querySelectorAll('[data-branch-index]').length).toBe(2);
    expect(groupB.querySelectorAll('[data-bulb-index]').length).toBe(5); // 2 + 3
  });
});
