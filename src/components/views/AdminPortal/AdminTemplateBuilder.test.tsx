import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  buildSceneFromTemplate,
  parseTemplateSlots,
  resolveTemplateFromDto,
  validateTemplateDraft,
} from '../../../lib/templateCatalog';
import { renderSceneComponent } from '../../../remotion/compositions/FullSTEMVideo';
import type { ComposedProps, DiagramExplainerProps, STEMQuizProps, STEMScript } from '../../../types/stem';
import { ADMIN_VISUAL_THEME_OPTIONS, SCENE_TYPE_OPTIONS } from './adminConstants';
import { TemplateConfigEditor } from './TemplateConfigEditor';

vi.mock('remotion', async (load) => ({
  ...(await load<typeof import('remotion')>()),
  useCurrentFrame: () => 45,
  useVideoConfig: () => ({ fps: 30, durationInFrames: 180, width: 1920, height: 1080 }),
}));

function StatefulAdminEditor({
  sceneType,
  initialSlots = '',
}: {
  sceneType: string;
  initialSlots?: string;
}) {
  const [slots, setSlots] = useState(initialSlots);
  const parsed = parseTemplateSlots(slots);
  const validation = validateTemplateDraft({
    name: `Mẫu ${sceneType}`,
    previewUrl: sceneType,
    propsSchema: `{"sceneType":"${sceneType}"}`,
    defaultProps: parsed.defaultProps,
    description: parsed.description,
  });

  return (
    <div>
      <TemplateConfigEditor
        name={`Mẫu ${sceneType}`}
        category="Physics"
        sceneType={sceneType}
        defaultVisualTheme="blueprint"
        propsSchema={`{"sceneType":"${sceneType}"}`}
        slots={slots}
        onChangeSlots={setSlots}
        validationErrors={validation.errors}
        hidePlayer
      />
      <pre data-testid="serialized-slots">{slots}</pre>
    </div>
  );
}

describe('Admin Visual Template Builder & Full Director Options', () => {
  const dummyScript: STEMScript = {
    id: 'script-1',
    title: 'Bài giảng STEM',
    subject: 'Physics',
    gradeLevel: 'Lớp 8',
    scriptStatus: 'DRAFT',
    scenes: [],
  };

  it('exposes all 13 Remotion scene engines and all 7 visual themes to Admin', () => {
    const engineValues = SCENE_TYPE_OPTIONS.map((o) => o.value);
    expect(engineValues).toContain('COMPOSED');
    expect(engineValues).toContain('STEM_QUIZ');
    expect(engineValues).toContain('PROCESS_TIMELINE');
    expect(engineValues).toContain('COMPARISON_SPLIT');
    expect(engineValues.length).toBe(13);

    const themeValues = ADMIN_VISUAL_THEME_OPTIONS.map((t) => t.value);
    expect(themeValues).toContain('notebook');
    expect(themeValues).toContain('blueprint');
    expect(themeValues).toContain('daylight');
  });

  it('lets Admin build structurally distinct COMPOSED templates from blueprints + custom added blocks', () => {
    render(<StatefulAdminEditor sceneType="COMPOSED" />);

    // Pick freeform cascade blueprint (with custom x,y,w,h & arrows)
    fireEvent.click(screen.getByText(/Sơ đồ Nhân – Quả Tự do/i));
    let slotsJson = screen.getByTestId('serialized-slots').textContent || '';
    let parsed = parseTemplateSlots(slotsJson);
    expect(Array.isArray(parsed.defaultProps.blocks)).toBe(true);
    expect((parsed.defaultProps.blocks as any[])[0].x).toBe(90);

    // Add an extra kinetic number block from the palette
    fireEvent.click(screen.getByRole('button', { name: /Chỉ số Khoa học Nổi bật/i }));
    slotsJson = screen.getByTestId('serialized-slots').textContent || '';
    parsed = parseTemplateSlots(slotsJson);
    expect((parsed.defaultProps.blocks as any[]).length).toBe(6);

    // Resolve as Backend AdminTemplateDto and instantiate SceneData
    const dto = {
      id: 'tpl-composed-cascade',
      name: 'Sơ đồ Nhân Quả Nhà Kính',
      category: 'Physics',
      previewUrl: 'COMPOSED',
      propsSchema: '{"sceneType":"COMPOSED","fields":["frame","blocks"]}',
      slots: slotsJson,
      isActive: true,
      defaultVisualTheme: 'blueprint',
    };
    const resolved = resolveTemplateFromDto(dto)!;
    expect(resolved.description).toContain('6 khối lắp ghép');

    const scene = buildSceneFromTemplate(dummyScript, resolved) as ComposedProps;
    expect(scene.type).toBe('COMPOSED');
    expect(scene.blocks).toHaveLength(6);

    const rendered = render(<>{renderSceneComponent(scene)}</>);
    expect(rendered.container.textContent).toContain('VẤN ĐỀ THỰC TIỄN');
  });

  it('lets Admin configure layoutVariant, new optics/wave SVG models, director presets, and extra Lego blocks on fixed templates', () => {
    const quizView = render(<StatefulAdminEditor sceneType="STEM_QUIZ" />);

    // Switch layout variant to Kahoot 4-color tiles
    fireEvent.click(screen.getByText('4 Ô màu Tương tác'));
    // Configure Director preset: Sound -> sfx-only, Mascot -> corner, Pattern -> blueprint
    fireEvent.change(screen.getByLabelText('Âm thanh Đa lớp mặc định'), {
      target: { value: 'sfx-only' },
    });
    fireEvent.change(screen.getByLabelText('Trợ lý Robot STEM mặc định'), {
      target: { value: 'corner' },
    });
    fireEvent.change(screen.getByLabelText('Họa tiết lớp học mặc định'), {
      target: { value: 'blueprint' },
    });
    // Inject an extra freeform formula block onto the Quiz template!
    fireEvent.click(screen.getByRole('button', { name: /Công thức Toán \/ KaTeX/i }));

    const quizSlots = screen.getByTestId('serialized-slots').textContent || '';
    const resolvedQuiz = resolveTemplateFromDto({
      id: 'tpl-kahoot-custom',
      name: 'Trắc nghiệm Kahoot Có Công Thức Phụ',
      category: 'Physics',
      previewUrl: 'STEM_QUIZ',
      propsSchema: '{"sceneType":"STEM_QUIZ"}',
      slots: quizSlots,
      isActive: true,
    })!;
    expect(resolvedQuiz.description).toContain('4 Ô màu Tương tác');
    expect(resolvedQuiz.description).toContain('+1 khối Lego bổ sung');

    const quizScene = buildSceneFromTemplate(dummyScript, resolvedQuiz) as STEMQuizProps;
    expect(quizScene.componentLayouts?.__scene__?.layoutVariant).toBe('kahoot-tiles');
    expect(quizScene.componentLayouts?.__scene__?.soundMode).toBe('sfx-only');
    expect(quizScene.componentLayouts?.__scene__?.mascotMode).toBe('corner');
    expect(quizScene.extraBlocks).toHaveLength(1);
    quizView.unmount();

    // Verify new 'optics' & 'wave' simulations in DIAGRAM_EXPLAINER Admin editor & validator
    render(<StatefulAdminEditor sceneType="DIAGRAM_EXPLAINER" />);
    fireEvent.change(screen.getByLabelText('Loại mô hình SVG mặc định'), {
      target: { value: 'optics' },
    });
    const diagSlots = screen.getByTestId('serialized-slots').textContent || '';
    const diagParsed = parseTemplateSlots(diagSlots);
    const val = validateTemplateDraft({
      name: 'Thấu kính Hội tụ Laser',
      previewUrl: 'DIAGRAM_EXPLAINER',
      defaultProps: diagParsed.defaultProps,
    });
    expect(val.valid).toBe(true);

    const resolvedDiag = resolveTemplateFromDto({
      id: 'tpl-optics',
      name: 'Thấu kính Hội tụ Laser',
      category: 'Physics',
      previewUrl: 'DIAGRAM_EXPLAINER',
      propsSchema: '{"sceneType":"DIAGRAM_EXPLAINER"}',
      slots: diagSlots,
      isActive: true,
    })!;
    const diagScene = buildSceneFromTemplate(dummyScript, resolvedDiag) as DiagramExplainerProps;
    expect(diagScene.svgType).toBe('optics');
  });
});
