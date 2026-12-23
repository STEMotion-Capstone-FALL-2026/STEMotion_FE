import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProducerStudio, THEME_OPTIONS } from './ProducerStudio';
import type { SceneData, STEMScript } from '../../../types/stem';

vi.mock('../../../hooks/useEditLease', () => ({
  useEditLease: () => ({ canEdit: true, heldBy: null, error: null, retry: vi.fn() }),
}));

vi.mock('../../../hooks/useActionGuard', () => ({
  useActionGuard: () => ({ busy: false, isBusy: () => false, wrap: <T extends (...args: never[]) => unknown>(fn: T) => fn }),
}));

vi.mock('../../../hooks/useDialog', () => ({
  useDialog: () => ({ confirm: vi.fn(async () => true), prompt: vi.fn(async () => null) }),
}));

vi.mock('../../../services', () => ({
  renderService: {
    getRenderHistory: vi.fn(async () => []),
  },
  reviewService: {
    getQaReport: vi.fn(async () => null),
    getReviewHistory: vi.fn(async () => []),
    getReviewComments: vi.fn(async () => []),
  },
}));

vi.mock('../../RemotionPlayerWrapper', () => ({
  RemotionPlayerWrapper: () => <div data-testid="mock-remotion-player" />,
}));

vi.mock('./SceneListColumn', () => ({
  SceneListColumn: () => <div data-testid="mock-scene-list" />,
}));

vi.mock('./SceneInspector', () => ({
  SceneInspector: () => <div data-testid="mock-scene-inspector" />,
}));

vi.mock('./useTtsPreview', () => ({
  useTtsPreview: () => ({
    previewAudioBySceneId: {},
    isPreviewing: false,
    previewSceneAudio: vi.fn(),
    previewAllAudio: vi.fn(),
    clearPreview: vi.fn(),
  }),
}));

vi.mock('../../stem/StemReadOnlySummary', () => ({
  StemReadOnlySummary: () => <div data-testid="mock-stem-summary" />,
}));

vi.mock('../../stem/useStemTarget', () => ({
  useStemTarget: () => ({ target: null }),
}));

vi.mock('../../stem/useStemOverlay', () => ({
  useStemOverlay: () => null,
}));

const sampleScene: SceneData = {
  id: 'sc-1',
  type: 'TITLE_HERO',
  title: 'Cảnh 1',
  subtitle: 'Giới thiệu',
  subject: 'Math',
  gradeLevel: '9',
  badgeText: 'STEM',
  narration: 'Xin chào',
  durationInFrames: 150,
};

const baseScript: STEMScript = {
  id: 'proj-1',
  workspaceId: 'ws-1',
  title: 'Khám phá định lý Vi-ét',
  subject: 'Math',
  gradeLevel: '9',
  visualTheme: 'default',
  scriptStatus: 'APPROVED',
  videoStatus: 'NOT_RENDERED',
  scenes: [sampleScene],
};

const baseProps = {
  production: {
    revision: 1,
    scriptVersionNo: 1,
    editable: true,
    saving: false,
  },
  selectedScene: sampleScene,
  activeSceneId: sampleScene.id,
  setActiveSceneId: vi.fn(),
  updateSceneProperty: vi.fn(),
  handleDeleteScene: vi.fn(),
  handleMoveScene: vi.fn(),
  handleReorderScenes: vi.fn(),
  handleDuplicateScene: vi.fn(),
  handleChangeDuration: vi.fn(),
  handleUpdateSceneTitle: vi.fn(),
  onOpenTemplateCatalog: vi.fn(),
  isRendering: false,
  renderProgress: 0,
  renderStageText: '',
  renderPercentageText: '0%',
  startRender: vi.fn(),
};

describe('ProducerStudio Phong cách scrollable dropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens a scrollable listbox bounded in height and selects a theme', () => {
    const onUpdateTheme = vi.fn();
    const showToast = vi.fn();

    render(
      <ProducerStudio
        {...baseProps}
        script={baseScript}
        onUpdateTheme={onUpdateTheme}
        showToast={showToast}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Phong cách bản dựng' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(trigger);

    const listbox = screen.getByRole('listbox', { name: 'Danh sách phong cách bản dựng' });
    expect(listbox.className).toContain('overflow-y-auto');
    expect(listbox.className).toContain('max-h-52');

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(THEME_OPTIONS.length);

    fireEvent.click(screen.getByRole('option', { name: /Dark Cyber/ }));
    expect(onUpdateTheme).toHaveBeenCalledWith('cyber');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('closes on Escape and on outside click', () => {
    render(
      <ProducerStudio
        {...baseProps}
        script={baseScript}
        onUpdateTheme={vi.fn()}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Phong cách bản dựng' });

    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('disables the trigger when production is locked (RENDERING)', () => {
    render(
      <ProducerStudio
        {...baseProps}
        production={{ revision: 1, scriptVersionNo: 1, editable: false, lockedReason: 'Đang kết xuất video', saving: false }}
        script={{ ...baseScript, videoStatus: 'RENDERING' }}
        onUpdateTheme={vi.fn()}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Phong cách bản dựng' }) as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);
    fireEvent.click(trigger);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('hides theme selector button, duration sync, submit and optional render when workflow-locked (IN_QA)', () => {
    render(
      <ProducerStudio
        {...baseProps}
        production={{ revision: 1, scriptVersionNo: 1, editable: false, lockedReason: 'Clip đang chờ duyệt', saving: false }}
        script={{ ...baseScript, videoStatus: 'IN_QA' }}
        onSubmitForReview={vi.fn()}
        onUpdateTheme={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: 'Phong cách bản dựng' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Khớp giọng đọc/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Gửi duyệt/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Kết xuất/ })).toBeNull();
    expect(screen.getByText('Đang chờ duyệt')).toBeTruthy();
  });

  it('does not treat RENDER_FRESHNESS as a technical QA error in ProducerStudio across workflow states', async () => {
    const { reviewService } = await import('../../../services');
    vi.mocked(reviewService.getQaReport).mockResolvedValue({
      projectId: 'proj-1',
      passed: false,
      failCount: 1,
      warnCount: 0,
      findings: [
        {
          check: 'RENDER_FRESHNESS',
          severity: 'FAIL',
          sceneId: null,
          message: 'Dự án chưa có video đã kết xuất.',
        },
      ],
    } as any);

    const validScene: SceneData = { ...sampleScene, durationInFrames: 750 }; // 25s >= 20s minimum
    for (const videoStatus of ['NOT_RENDERED', 'IN_QA', 'RENDERING'] as const) {
      const view = render(
        <ProducerStudio
          {...baseProps}
          selectedScene={validScene}
          script={{ ...baseScript, videoStatus, scenes: [validScene] }}
          onUpdateTheme={vi.fn()}
        />
      );

      expect(await screen.findByText('Đạt QA kỹ thuật')).toBeTruthy();
      expect(screen.queryByText(/QA kỹ thuật:.*lỗi cần sửa/)).toBeNull();
      expect(screen.queryByText('Dự án chưa có video đã kết xuất.')).toBeNull();
      view.unmount();
    }
  });
});
