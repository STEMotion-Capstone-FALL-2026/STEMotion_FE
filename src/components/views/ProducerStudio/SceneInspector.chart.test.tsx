import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DataChartProps } from '../../../types/stem';
import { SceneInspector } from './SceneInspector';

it('edits a chart point without mutating the displayed scene or overwriting newer data', () => {
  const scene: DataChartProps = {
    id: 'c', type: 'DATA_CHART', title: 'Plot', narration: '', durationInFrames: 150, chartType: 'bar',
    xAxisLabel: 'X', yAxisLabel: 'Y', dataPoints: [{ label: 'Original', value: 4 }],
  };
  const save = vi.fn();
  render(<SceneInspector selectedScene={scene} updateSceneProperty={save} />);
  fireEvent.change(screen.getAllByDisplayValue('Original')[0], { target: { value: 'Edited' } });
  expect(scene.dataPoints[0]).toEqual({ label: 'Original', value: 4 });
  const latest = { ...scene, dataPoints: [{ label: 'Original', value: 8 }] };
  expect(save.mock.calls[0][0](latest).dataPoints).toEqual([{ label: 'Edited', value: 8 }]);

  fireEvent.click(screen.getByRole('button', { name: /Thêm Cột/ }));
  const added = save.mock.calls[1][0](scene);
  expect(added.dataPoints[1]).toMatchObject({ label: 'Mẫu 2', value: 0 });
});
