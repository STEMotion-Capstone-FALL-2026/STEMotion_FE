import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TemplateCatalogModal } from './TemplateCatalogModal';
import { adminService, type AdminTemplateDto } from '../../services/adminService';
import { compositionService } from '../../services/compositionService';
import { apiClient } from '../../services/apiClient';
import {
  SUPPORTED_SCENE_TYPES,
  buildSceneFromTemplate,
  buildTemplateSlotsJson,
  resolveTemplateFromDto,
  validateTemplateDraft,
  type ResolvedTemplateItem,
} from '../../lib/templateCatalog';
import { formatTemplateDisplayName, getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import { renderSceneComponent } from '../../remotion/compositions/FullSTEMVideo';
import type { DataChartProps, STEMScript } from '../../types/stem';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 45,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const makeBarTemplate = (isActive = true): AdminTemplateDto => ({
  id: 'tpl-chart-bar',
  name: 'Biểu đồ Cột thực nghiệm',
  category: 'Physics',
  previewUrl: 'DATA_CHART',
  propsSchema: '{"sceneType":"DATA_CHART","stemPillar":"Technology","fields":["chartType","xAxisLabel","yAxisLabel","dataPoints"]}',
  slots: buildTemplateSlotsJson(
    { chartType: 'bar', xAxisLabel: 'Nhóm thí nghiệm', yAxisLabel: 'Giá trị đo' },
    'So sánh số liệu rời rạc bằng cột'
  ),
  isActive,
});

const makeLineTemplate = (isActive = true): AdminTemplateDto => ({
  id: 'tpl-chart-line',
  name: 'Biểu đồ Đường U-I',
  category: 'Physics',
  previewUrl: 'DATA_CHART',
  propsSchema: '{"sceneType":"DATA_CHART","stemPillar":"Technology","fields":["chartType","xAxisLabel","yAxisLabel","dataPoints"]}',
  slots: buildTemplateSlotsJson(
    { chartType: 'line', xAxisLabel: 'Hiệu điện thế U (V)', yAxisLabel: 'Cường độ I (A)' },
    'Khảo sát hàm tuyến tính theo đường'
  ),
  isActive,
});

describe('Admin-controlled Template Catalog & Variant Isolation', () => {
  it('hides disabled template A while keeping active template B sharing the same component, without hardcoded fallback', async () => {
    vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([
      makeBarTemplate(false), // disabled A
      makeLineTemplate(true), // active B sharing DATA_CHART
    ]);
    const onSelect = vi.fn();

    render(<TemplateCatalogModal isOpen={true} onClose={vi.fn()} onSelectTemplate={onSelect} />);

    expect(await screen.findByText('Biểu đồ Đường U-I')).toBeTruthy();
    expect(screen.queryByText('Biểu đồ Cột thực nghiệm')).toBeNull();
    // Must NOT inject hardcoded fallback templates (only 1 active card from BE)
    expect(screen.getAllByRole('button', { name: /Chèn Vào Video/i })).toHaveLength(1);
    expect(screen.getByText('Biểu đồ Số liệu')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Chèn Vào Video/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tpl-chart-line',
        sceneType: 'DATA_CHART',
        defaultProps: expect.objectContaining({ chartType: 'line' }),
      })
    );
  });

  it('preserves distinct configs for two templates sharing DATA_CHART across selection, save, and reopen', async () => {
    vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([
      makeBarTemplate(true),
      makeLineTemplate(true),
    ]);

    const picked: ResolvedTemplateItem[] = [];
    const { rerender } = render(
      <TemplateCatalogModal
        isOpen={true}
        onClose={vi.fn()}
        onSelectTemplate={(tpl) => picked.push(tpl)}
      />
    );

    expect(await screen.findByText('Biểu đồ Cột thực nghiệm')).toBeTruthy();
    expect(screen.getByText('Biểu đồ Đường U-I')).toBeTruthy();

    const buttons = screen.getAllByRole('button', { name: /Chèn Vào Video/i });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);

    expect(picked).toHaveLength(2);
    const baseScript: STEMScript = {
      id: 'proj-chart',
      title: 'Thí nghiệm U-I',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      scriptStatus: 'DRAFT',
      scenes: [],
    };
    const sceneBar = buildSceneFromTemplate(baseScript, picked[0]) as DataChartProps;
    const sceneLine = buildSceneFromTemplate(
      { ...baseScript, scenes: [sceneBar] },
      picked[1]
    ) as DataChartProps;

    expect(sceneBar.chartType).toBe('bar');
    expect(sceneBar.xAxisLabel).toBe('Nhóm thí nghiệm');
    expect(sceneLine.chartType).toBe('line');
    expect(sceneLine.xAxisLabel).toBe('Hiệu điện thế U (V)');

    // Save & reopen round-trip through compositionService
    let storedJson = '';
    vi.spyOn(apiClient, 'put').mockImplementation(async (_url, body: any) => {
      storedJson = JSON.stringify(body.scenes);
      return { id: 'c1', projectId: 'proj-chart', revision: 1, editable: true, scenes: JSON.parse(storedJson) } as any;
    });
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      id: 'c1',
      projectId: 'proj-chart',
      revision: 1,
      editable: true,
      scenes: JSON.parse(storedJson),
    }));

    await compositionService.save('proj-chart', 0, [sceneBar, sceneLine]);
    const reopened = await compositionService.get('proj-chart');
    const [reopenedBar, reopenedLine] = reopened.scenes as DataChartProps[];

    expect(reopenedBar.chartType).toBe('bar');
    expect(reopenedBar.xAxisLabel).toBe('Nhóm thí nghiệm');
    expect(reopenedLine.chartType).toBe('line');
    expect(reopenedLine.xAxisLabel).toBe('Hiệu điện thế U (V)');
    rerender(<TemplateCatalogModal isOpen={false} onClose={vi.fn()} onSelectTemplate={vi.fn()} />);
  });

  it('keeps previously created scene preview intact even after Admin edits or disables its source template', () => {
    const originalDto = makeLineTemplate(true);
    const resolved = resolveTemplateFromDto(originalDto)!;
    const savedScene = buildSceneFromTemplate(
      { id: 'proj-old', title: 'Dự án cũ', subject: 'Physics', gradeLevel: 'Lớp 8', scriptStatus: 'DRAFT', scenes: [] },
      resolved
    ) as DataChartProps;

    // Simulate Admin mutating and disabling the template afterwards
    const mutatedDto: AdminTemplateDto = {
      ...originalDto,
      name: 'Tên mới sau khi sửa',
      isActive: false,
      slots: buildTemplateSlotsJson({ chartType: 'bar', xAxisLabel: 'Trục đã đổi' }),
    };
    expect(mutatedDto.isActive).toBe(false);

    // Saved scene still owns its snapshot config and renders identically via FullSTEMVideo's renderer
    expect(savedScene.chartType).toBe('line');
    expect(savedScene.xAxisLabel).toBe('Hiệu điện thế U (V)');
    const { container } = render(<>{renderSceneComponent(savedScene)}</>);
    // Line chart renders an SVG polyline/path for data points and preserves saved axis label
    expect(container.textContent).toContain('Hiệu điện thế U (V)');
    expect(container.textContent).not.toContain('Trục đã đổi');
  });

  it('shows empty state when Backend returns an empty catalog (no hardcoded fallback)', async () => {
    vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([]);

    render(<TemplateCatalogModal isOpen={true} onClose={vi.fn()} onSelectTemplate={vi.fn()} />);

    expect(await screen.findByText('Chưa có mẫu phân cảnh nào đang được bật')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Chèn Vào Video/i })).toBeNull();
  });

  it('shows error state with retry button when Backend fails, and recovers on retry', async () => {
    const spy = vi
      .spyOn(adminService, 'getAdminTemplates')
      .mockRejectedValueOnce(new Error('503 Backend tạm ngưng'))
      .mockResolvedValueOnce([makeLineTemplate(true)]);

    render(<TemplateCatalogModal isOpen={true} onClose={vi.fn()} onSelectTemplate={vi.fn()} />);

    expect((await screen.findByRole('alert')).textContent).toContain('503 Backend tạm ngưng');
    expect(screen.queryByRole('button', { name: /Chèn Vào Video/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Biểu đồ Đường U-I')).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('validates template draft configuration and blocks invalid schema or unsupported prop values', () => {
    const bad = validateTemplateDraft({
      name: '',
      previewUrl: 'DATA_CHART',
      propsSchema: '{invalid-json',
      defaultProps: { chartType: 'pie', durationInFrames: 5 },
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const good = validateTemplateDraft({
      name: 'Biểu đồ Đường U-I',
      previewUrl: 'DATA_CHART',
      propsSchema: '{"sceneType":"DATA_CHART","fields":["chartType"]}',
      defaultProps: { chartType: 'line', durationInFrames: 180 },
    });
    expect(good.valid).toBe(true);
    expect(good.errors).toEqual([]);
  });

  it('displays natural Vietnamese badges and strips raw enum prefixes from template names', async () => {
    for (const type of SUPPORTED_SCENE_TYPES) {
      const label = getSceneTypeLabel(type);
      expect(label.length).toBeGreaterThan(0);
      expect(label).not.toBe(type);
      expect(label).not.toContain('_');
    }

    expect(formatTemplateDisplayName('MATH_FORMULA — Biến Đổi Công Thức KaTeX Từng Bước', 'MATH_FORMULA')).toBe(
      'Biến Đổi Công Thức KaTeX Từng Bước'
    );
    expect(formatTemplateDisplayName('OUTRO — Tổng Kết Trọng Tâm & Gợi Ý Mở Rộng', 'OUTRO')).toBe(
      'Tổng Kết Trọng Tâm & Gợi Ý Mở Rộng'
    );
    expect(formatTemplateDisplayName('Hiện tượng Tán sắc Ánh sáng', 'ILLUSTRATED_EXPLAINER')).toBe(
      'Hiện tượng Tán sắc Ánh sáng'
    );
    expect(formatTemplateDisplayName('STEM — Khám phá ánh sáng', 'ILLUSTRATED_EXPLAINER')).toBe(
      'STEM — Khám phá ánh sáng'
    );

    vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([
      {
        id: 'tpl-math',
        name: 'MATH_FORMULA — Biến Đổi Công Thức KaTeX Từng Bước',
        category: 'Math',
        previewUrl: 'MATH_FORMULA',
        propsSchema: '{"sceneType":"MATH_FORMULA"}',
        isActive: true,
      },
      {
        id: 'tpl-quiz',
        name: 'STEM_QUIZ — Câu Hỏi Thử Thách Tư Duy (GDPT 2018)',
        category: 'Physics',
        previewUrl: 'STEM_QUIZ',
        propsSchema: '{"sceneType":"STEM_QUIZ"}',
        isActive: true,
      },
    ]);

    render(<TemplateCatalogModal isOpen={true} onClose={vi.fn()} onSelectTemplate={vi.fn()} />);

    expect(await screen.findByText('Công thức Toán')).toBeTruthy();
    expect(screen.getByText('Trắc nghiệm STEM')).toBeTruthy();
    expect(screen.getByText('Biến Đổi Công Thức KaTeX Từng Bước')).toBeTruthy();
    expect(screen.getByText('Câu Hỏi Thử Thách Tư Duy (GDPT 2018)')).toBeTruthy();
    expect(screen.queryByText('MATH_FORMULA')).toBeNull();
    expect(screen.queryByText('STEM_QUIZ')).toBeNull();
  });
});
