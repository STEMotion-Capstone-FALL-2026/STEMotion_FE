import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scriptService } from '../../services/scriptService';
import { StemBriefPanel } from './StemBriefPanel';
import { WriterStudio } from '../views/WriterStudio/WriterStudio';
import type { SceneData, STEMScript, StemViewResponse } from '../../types/stem';

vi.mock('../../hooks/useEditLease', () => ({
  useEditLease: () => ({ canEdit: true, heldBy: null, error: null, retry: vi.fn() }),
}));
vi.mock('../../hooks/useActiveTemplates', () => ({
  useActiveTemplates: () => ({ templates: [], loading: false, error: null, reload: vi.fn() }),
}));
vi.mock('../../services', async (load) => ({
  ...(await load<typeof import('../../services')>()),
  projectService: { getVersions: vi.fn(async () => []) },
  reviewService: { getComments: vi.fn(async () => []) },
}));
vi.mock('./StemWorkspaceSettings', () => ({ StemWorkspaceSettings: () => null }));

const scenes: SceneData[] = [
  {
    id: 'sc-1',
    type: 'MATH_FORMULA',
    title: 'Công thức Định luật Ôm',
    latex: 'I = U / R',
    steps: [],
    narration: 'Cường độ dòng điện tỉ lệ thuận với hiệu điện thế.',
    durationInFrames: 150,
  },
  {
    id: 'sc-2',
    type: 'ALGORITHM_WALKTHROUGH',
    title: 'Mô phỏng code điều khiển',
    language: 'python',
    codeSnippet: 'print(1)',
    steps: [],
    narration: 'Viết chương trình đọc cảm biến dòng điện.',
    durationInFrames: 150,
  },
];

const emptyView = (): StemViewResponse => ({
  schemaVersion: 'stem.v1',
  scriptVersionId: 'ver-1',
  revision: 0,
  verificationStatus: 'UNVERIFIED',
  readiness: 'INCOMPLETE',
  effectiveMode: 'STRICT',
  modeRevision: 1,
  brief: null,
  evidence: [],
  findings: [],
});

beforeEach(() => {
  vi.spyOn(scriptService, 'getCatalog').mockResolvedValue([]);
  vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({
    workspaceId: 'ws-1',
    modeRevision: 1,
    mode: 'STRICT',
    policyVersionIds: [],
    defaultPolicyVersionId: null,
  });
  vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({
    versionId: 'ver-1',
    scriptRevision: 1,
    workspaceId: 'ws-1',
    versionNo: 1,
  });
  vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(emptyView());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('StemBrief & WriterStudio UX Enhancements', () => {
  it('provides a missing-items checklist jump button, scene quick summaries, and 1-click evidence suggestion from scenes', async () => {
    const toast = vi.fn();
    render(
      <StemBriefPanel
        projectId="proj-1"
        versionId="ver-1"
        scriptRevision={1}
        scenes={scenes}
        isWriter
        workspaceId="ws-1"
        effectiveMode="STRICT"
        showToast={toast}
      />
    );

    // Wait for brief load & checklist bar to appear
    const jumpBtn = await screen.findByRole('button', { name: 'Tới mục thiếu tiếp theo' });

    // Jump from OVERVIEW -> CONTEXT
    fireEvent.click(jumpBtn);
    expect(await screen.findByRole('combobox', { name: /Bối cảnh học tập chính/ })).toBeTruthy();

    // Go straight to EVIDENCE tab
    fireEvent.click(screen.getByRole('button', { name: 'Minh chứng STEM' }));
    fireEvent.click(await screen.findByRole('button', { name: /Gợi ý từ các cảnh/i }));

    // Should auto-create M (MATH_FORMULA) and T (ALGORITHM_WALKTHROUGH) evidence with inline scene narration
    await waitFor(() => {
      expect(screen.getAllByText(/Lời thoại của cảnh:/).length).toBe(2);
    });
    expect(screen.getByText(/Cường độ dòng điện tỉ lệ thuận với hiệu điện thế/i)).toBeTruthy();
  });

  it('marks fields as required only when the group checks the STEM profile', async () => {
    const stars = async (mode: 'OFF' | 'STRICT') => {
      vi.mocked(scriptService.getWorkspaceStemSettings).mockResolvedValue({ workspaceId: 'ws-1', modeRevision: 1, mode, policyVersionIds: [], defaultPolicyVersionId: null });
      vi.mocked(scriptService.getStemBrief).mockResolvedValue({ ...emptyView(), effectiveMode: mode });
      const { container } = render(<StemBriefPanel projectId="proj-1" versionId="ver-1" scriptRevision={1} scenes={scenes} isWriter workspaceId="ws-1" effectiveMode={mode} showToast={vi.fn()} />);
      await waitFor(() => expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
      const count = [...container.querySelectorAll('span')].filter((el) => el.textContent === '*').length;
      cleanup();
      return count;
    };
    expect(await stars('STRICT')).toBeGreaterThan(0);
    expect(await stars('OFF')).toBe(0);
  });

  it('allows WriterStudio split-view ("Song song") showing both scenes and StemBriefPanel side-by-side', async () => {
    const script: STEMScript = {
      id: 'proj-split',
      title: 'Định luật Ôm',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      scriptStatus: 'DRAFT',
      scenes,
    };

    const { container } = render(
      <WriterStudio
        script={script}
        setScript={vi.fn()}
        selectedScene={scenes[0]}
        setActiveSceneId={vi.fn()}
        updateSceneProperty={vi.fn()}
        handleDeleteScene={vi.fn()}
        handleReorderScenes={vi.fn()}
        onOpenVersionDiffModal={vi.fn()}
        onOpenTemplateCatalog={vi.fn()}
        onSetReviewerMode={vi.fn()}
        aiAnalysisResult={{ type: null, title: '', details: [] }}
        onAiDecision={vi.fn()}
        handleTriggerAiAction={vi.fn()}
        showToast={vi.fn()}
      />
    );

    const splitBtn = await screen.findByRole('tab', { name: /Song song/ });
    fireEvent.click(splitBtn);

    // The scene list (numbers only, to leave room) and the STEM brief are visible at the same time.
    expect(screen.getByRole('list', { name: 'Các cảnh' }).querySelectorAll('button')).toHaveLength(2);
    expect(await screen.findByRole('button', { name: 'Tới mục thiếu tiếp theo' })).toBeTruthy();
    expect(container.querySelector('.studio-columns')?.hasAttribute('hidden')).toBe(false);
  });
});
