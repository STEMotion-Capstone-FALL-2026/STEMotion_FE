import type { AppToastType } from '../../../lib/toast';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewerStudio } from './ReviewerStudio';
import { StemRubricPanel, DEFAULT_CRITERIA_KEYS } from '../../stem/StemRubricPanel';
import { ApiError } from '../../../services/apiClient';
import {
  authService,
  compositionService,
  projectService,
  reviewService,
  scriptService,
} from '../../../services';
import * as stemClient from '../../../services/stemClient';
import type { STEMScript } from '../../../types/stem';

vi.mock('../../RemotionPlayerWrapper', () => ({
  RemotionPlayerWrapper: ({ script }: { script: STEMScript }) => (
    <div data-testid="review-player">{script.title}</div>
  ),
}));

const makeScript = (id: string, overrides: Partial<STEMScript> = {}): STEMScript => ({
  id,
  workspaceId: 'ws-1',
  title: `Dự án ${id}`,
  subject: 'Physics',
  gradeLevel: 'Lớp 8',
  scriptStatus: 'IN_REVIEW',
  videoStatus: 'NOT_RENDERED',
  version: '1',
  currentVersionNo: 1,
  draftRevision: 1,
  scenes: [
    {
      id: `${id}-s1`,
      type: 'TITLE_HERO',
      title: 'Mở đầu',
      subtitle: 'Định luật Ôm',
      badgeText: 'KHTN 8',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      narration: 'Khám phá định luật Ôm',
      durationInFrames: 150,
    },
  ],
  ...overrides,
});

const makeStemView = (fp: string, compFp = 'fp-comp-v1') => ({
  briefId: 'brief-1',
  revision: 1,
  modeRevision: 1,
  effectiveMode: 'STRICT' as const,
  readiness: 'READY_FOR_REVIEW',
  scriptFingerprint: fp,
  compositionFingerprint: compFp,
  findings: [],
  evidence: [],
  brief: {
    policyVersionId: 'pol-1',
    gradeKey: 'GRADE_8',
    subjectKeys: ['Physics'],
    outcomeIds: ['out-1'],
    context: { primary: { key: 'IN_CLASS_SCREEN' }, secondary: [] },
    distributionChannels: ['DEPARTMENT_LIBRARY'],
    objectives: [],
    studentTasks: [],
    progression: [],
    contributions: [],
  },
});

function ReviewerHarness({
  initialScript,
  initialMode,
  showToast,
}: {
  initialScript: STEMScript;
  initialMode: 'script' | 'video';
  showToast: ReturnType<typeof vi.fn>;
}) {
  const [script, setScript] = useState(initialScript);
  const [mode, setMode] = useState<'script' | 'video'>(initialMode);
  const [activeSceneId, setActiveSceneId] = useState(initialScript.scenes[0].id);
  const selectedScene = script.scenes.find((s) => s.id === activeSceneId) ?? script.scenes[0];

  return (
    <ReviewerStudio
      script={script}
      setScript={setScript}
      reviewerMode={mode}
      setReviewerMode={setMode}
      selectedScene={selectedScene}
      setActiveSceneId={setActiveSceneId}
      comments={[]}
      newCommentInput=""
      setNewCommentInput={vi.fn()}
      handleAddComment={vi.fn()}
      onOpenPublishModal={vi.fn()}
      showToast={showToast as (message: string, type?: AppToastType) => void}
    />
  );
}

beforeEach(() => {
  vi.spyOn(authService, 'getCurrentUser').mockReturnValue({ id: 'rev-1', fullName: 'Reviewer' } as any);
  vi.spyOn(stemClient, 'hasActiveReviewerSeat').mockResolvedValue(true);
  vi.spyOn(scriptService, 'getStemTarget').mockImplementation(async (projectId) => ({
    projectId,
    versionId: `ver-${projectId}`,
    scriptRevision: 1,
    workspaceId: 'ws-1',
  }) as any);
  vi.spyOn(projectService, 'getVersions').mockResolvedValue([
    { id: 'ver-1', versionNo: 1, draftRevision: 1, status: 'IN_REVIEW' } as any,
  ]);
  vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({
    workspaceId: 'ws-1',
    mode: 'STRICT',
    modeRevision: 1,
    policyVersionIds: ['pol-1'],
  } as any);
  vi.spyOn(scriptService, 'getCatalog').mockImplementation(async (kind) =>
    kind === 'RUBRIC'
      ? [{ id: 'rubric-v1', kind: 'RUBRIC', logicalKey: 'stem-rubric', version: 1, status: 'DRAFT', verificationStatus: 'UNVERIFIED', revision: 0, data: {} }]
      : []
  );
  vi.spyOn(reviewService, 'getQaReport').mockResolvedValue({ passed: true, checks: [] } as any);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rationale = (key: string) => {
  const field = document.querySelector<HTMLInputElement>(`[name="rationale_${key}"]`);
  if (!field) throw new Error(`no rationale field for ${key}`);
  return field;
};

async function fillAllSixCriteria(rationalePrefix: string) {
  await waitFor(() => rationale(DEFAULT_CRITERIA_KEYS[0].key));
  for (const crit of DEFAULT_CRITERIA_KEYS) {
    const input = rationale(crit.key);
    fireEvent.change(input, { target: { value: `${rationalePrefix} ${crit.key}` } });
    const radios = document.querySelectorAll<HTMLInputElement>(`input[name="judgment_${crit.key}"][value="ADEQUATE"]`);
    if (radios[0]) fireEvent.click(radios[0]);
  }
}

describe('Reviewer STEM_FINGERPRINT_STALE UX', () => {
  it('handles script-review STEM_FINGERPRINT_STALE with single Vietnamese notice, preserves rationales, and never auto-approves on reload', async () => {
    const showToast = vi.fn();
    let currentFp = 'fp-script-old';
    vi.spyOn(scriptService, 'getStemBrief').mockImplementation(async () => makeStemView(currentFp) as any);
    const submitSpy = vi
      .spyOn(reviewService, 'submitReviewDecision')
      .mockRejectedValueOnce(new ApiError('stale', 'STEM_FINGERPRINT_STALE', 409));
    const latestScript = makeScript('proj-s', { title: 'Dự án proj-s (Mới nhất)', draftRevision: 2 });
    const getProjectSpy = vi.spyOn(projectService, 'getProjectById').mockImplementation(async () => {
      currentFp = 'fp-script-new';
      return latestScript;
    });

    render(<ReviewerHarness initialScript={makeScript('proj-s')} initialMode="script" showToast={showToast} />);

    // Open rubric, fill all 6 criteria, then attempt approval
    fireEvent.click(await screen.findByRole('button', { name: /Bảng chấm STEM/ }));
    await fillAllSixCriteria('Nhận xét của tôi cho');

    fireEvent.click(screen.getByRole('button', { name: 'Duyệt kịch bản' }));

    // Single primary Vietnamese notice near rubric; NO duplicate toast for STEM_FINGERPRINT_STALE
    expect(await screen.findByText('Kịch bản đã thay đổi trong lúc bạn chấm')).toBeTruthy();
    expect(screen.getByText('Quyết định duyệt chưa được lưu. Hãy mở bản mới nhất, kiểm tra lại nội dung rồi gửi duyệt.')).toBeTruthy();
    expect(screen.getByText('Chi tiết kỹ thuật')).toBeTruthy();
    expect(screen.getByText('STEM_FINGERPRINT_STALE')).toBeTruthy();
    expect(showToast).not.toHaveBeenCalledWith(expect.stringContaining('Fingerprint'), expect.anything());

    // Dismissing notice still keeps a recovery path
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo tạm thời' }));
    expect(screen.getByRole('button', { name: 'Mở bản mới nhất' })).toBeTruthy();

    // Click "Mở bản mới nhất" -> reloads project + rubric brief, preserves rationales, does NOT call approve
    fireEvent.click(screen.getByRole('button', { name: 'Mở bản mới nhất' }));
    await waitFor(() => expect(getProjectSpy).toHaveBeenCalledWith('proj-s'));
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Bảng chấm STEM' }).querySelector<HTMLElement>('[data-fingerprint]')!.dataset.fingerprint).toBe('fp-script-new'));

    expect(submitSpy).toHaveBeenCalledTimes(1); // NEVER re-submitted automatically!
    expect(await screen.findByText(/Đã mở bản mới nhất/)).toBeTruthy();
    expect(rationale(DEFAULT_CRITERIA_KEYS[0].key).value).toBe(
      `Nhận xét của tôi cho ${DEFAULT_CRITERIA_KEYS[0].key}`
    );
  });

  it('handles video-review STEM_FINGERPRINT_STALE, reloads both composition and rubric, prevents double-click, and keeps content on network error', async () => {
    const showToast = vi.fn();
    const initialVideoScript = makeScript('proj-v', {
      scriptStatus: 'APPROVED',
      videoStatus: 'IN_QA',
    });

    let currentCompFp = 'fp-comp-old';
    vi.spyOn(scriptService, 'getStemBrief').mockImplementation(async () => makeStemView('fp-s1', currentCompFp) as any);

    const compOld = { id: 'c1', projectId: 'proj-v', revision: 4, editable: false, scenes: initialVideoScript.scenes };
    const compNew = {
      id: 'c1',
      projectId: 'proj-v',
      revision: 5,
      editable: false,
      scenes: [{ ...initialVideoScript.scenes[0], title: 'Cảnh bản dựng mới r5' }],
    };
    const getCompSpy = vi
      .spyOn(compositionService, 'get')
      .mockResolvedValueOnce(compOld as any)
      .mockRejectedValueOnce(new Error('Mất kết nối mạng'))
      .mockImplementationOnce(async () => {
        currentCompFp = 'fp-comp-new';
        return compNew as any;
      });

    const approveVideoSpy = vi
      .spyOn(reviewService, 'approveVideo')
      .mockRejectedValueOnce(new ApiError('stale', 'STEM_FINGERPRINT_STALE', 409));

    let resolveReloadProject!: (s: STEMScript) => void;
    const getProjectSpy = vi
      .spyOn(projectService, 'getProjectById')
      .mockResolvedValueOnce(initialVideoScript) // first reload attempt (composition will fail)
      .mockImplementationOnce(
        () => new Promise<STEMScript>((res) => { resolveReloadProject = res; })
      );

    render(<ReviewerHarness initialScript={initialVideoScript} initialMode="video" showToast={showToast} />);
    await waitFor(() => expect(getCompSpy).toHaveBeenCalledTimes(1));

    fireEvent.click(await screen.findByRole('button', { name: /Bảng chấm STEM/ }));
    await fillAllSixCriteria('Ghi chú video');

    fireEvent.click(screen.getByRole('button', { name: 'Duyệt video và gửi phiếu chấm' }));

    expect(await screen.findByText('Bản dựng đã thay đổi trong lúc bạn chấm')).toBeTruthy();

    // Attempt 1: network error on composition fetch -> keeps current content & typed rationale, allows retry
    fireEvent.click(screen.getByRole('button', { name: 'Mở bản mới nhất' }));
    expect(await screen.findByText(/Không tải được bản mới nhất/)).toBeTruthy();
    expect(rationale(DEFAULT_CRITERIA_KEYS[0].key).value).toBe(
      `Ghi chú video ${DEFAULT_CRITERIA_KEYS[0].key}`
    );

    // Attempt 2: in-flight shows loading copy and blocks double-click
    const reloadBtn = screen.getByRole('button', { name: 'Mở bản mới nhất' }) as HTMLButtonElement;
    fireEvent.click(reloadBtn);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Đang tải bản mới nhất…' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Đang tải bản mới nhất…' }));
    expect(getProjectSpy).toHaveBeenCalledTimes(2); // second click ignored!

    await act(async () => {
      resolveReloadProject({ ...initialVideoScript, title: 'Dự án proj-v (Bản dựng r5)' });
    });

    await waitFor(() => expect(getCompSpy).toHaveBeenCalledTimes(3));
    expect(approveVideoSpy).toHaveBeenCalledTimes(1); // NEVER auto-approved!
    expect(await screen.findByText(/Đã mở bản mới nhất/)).toBeTruthy();
  });

  it('ignores a late reload response when Reviewer switches to another project mid-load', async () => {
    const showToast = vi.fn();
    let resolveLateProject!: (s: STEMScript) => void;
    vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(makeStemView('fp-a') as any);
    vi.spyOn(reviewService, 'submitReviewDecision').mockRejectedValueOnce(
      new ApiError('stale', 'STEM_FINGERPRINT_STALE', 409)
    );
    vi.spyOn(projectService, 'getProjectById').mockImplementationOnce(
      () => new Promise<STEMScript>((res) => { resolveLateProject = res; })
    );

    const setScript = vi.fn();
    const projA = makeScript('proj-A');
    const sharedStudioProps = {
      setScript,
      reviewerMode: 'script' as const,
      setReviewerMode: vi.fn(),
      setActiveSceneId: vi.fn(),
      comments: [],
      newCommentInput: '',
      setNewCommentInput: vi.fn(),
      handleAddComment: vi.fn(),
      onOpenPublishModal: vi.fn(),
      showToast: showToast as (message: string, type?: AppToastType) => void,
    };
    const { rerender } = render(
      <ReviewerStudio
        {...sharedStudioProps}
        script={projA}
        selectedScene={projA.scenes[0]}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Bảng chấm STEM/ }));
    await fillAllSixCriteria('Note A');
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt kịch bản' }));
    await screen.findByText('Kịch bản đã thay đổi trong lúc bạn chấm');

    fireEvent.click(screen.getByRole('button', { name: 'Mở bản mới nhất' }));
    await screen.findByRole('button', { name: 'Đang tải bản mới nhất…' });

    // Switch to proj-B before proj-A's reload finishes
    const projB = makeScript('proj-B');
    rerender(
      <ReviewerStudio
        {...sharedStudioProps}
        script={projB}
        selectedScene={projB.scenes[0]}
      />
    );

    await act(async () => {
      resolveLateProject(makeScript('proj-A', { title: 'Stale Late A' }));
    });

    expect(setScript).not.toHaveBeenCalled();
  });

  it('never maps an unmatched old criterion rationale positionally onto a different criterion', async () => {
    vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(makeStemView('fp-new') as any);
    let captured: any = null;

    render(
      <StemRubricPanel
        isOpen={true}
        onClose={vi.fn()}
        scriptId="proj-x"
        versionId="ver-1"
        scriptRevision={1}
        phase="SCRIPT"
        isReviewerActive={true}
        assessment={null}
        onAssessmentChange={(a) => {
          captured = a;
        }}
        preservedRationales={{
          [DEFAULT_CRITERIA_KEYS[0].key]: 'Nhận xét khớp mã Khoa học',
          CRIT_REMOVED_LEGACY: 'Nhận xét của tiêu chí cũ đã bị bỏ',
        }}
        recheckAfterReloadNotice={true}
      />
    );

    await waitFor(() => expect(captured).not.toBeNull());
    // Criterion 0 matched by key
    expect(captured.criteria[0].rationale).toBe('Nhận xét khớp mã Khoa học');
    // Other criteria stay empty (NOT positionally populated from CRIT_REMOVED_LEGACY)
    expect(captured.criteria[1].rationale).toBe('');
    // Unmatched old rationale is shown as read-only reference
    expect(await screen.findByText(/Nhận xét của tiêu chí cũ đã bị bỏ/)).toBeTruthy();
  });
});
