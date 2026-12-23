import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WriterStudio } from './WriterStudio';
import { scriptService } from '../../../services/scriptService';
import { projectService } from '../../../services/projectService';
import { narrationService, reviewService } from '../../../services';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import { apiClient } from '../../../services/apiClient';
import { collabService } from '../../../services/collabService';

const scene = { id: 's', title: 'Scene', narration: 'Hello', type: 'TITLE_HERO', durationInFrames: 90 };
function props(id = 'p'): ComponentProps<typeof WriterStudio> {
  return { script: { id, title: 'Project', scriptStatus: 'DRAFT', scenes: [scene], fps: 30 }, selectedScene: scene,
    setScript: vi.fn(), setActiveSceneId: vi.fn(), updateSceneProperty: vi.fn(),
    handleDeleteScene: vi.fn(), handleMoveScene: vi.fn(), handleReorderScenes: vi.fn(), onOpenCreateProjectModal: vi.fn(),
    onOpenVersionDiffModal: vi.fn(), onOpenTemplateCatalog: vi.fn(), onSetReviewerMode: vi.fn(),
    aiAnalysisResult: { type: null, title: '', details: [] }, onAiDecision: vi.fn(), handleTriggerAiAction: vi.fn(), showToast: vi.fn(),
  } as any;
}
beforeEach(() => {
  vi.spyOn(reviewService, 'getComments').mockResolvedValue([]);
  vi.spyOn(collabService, 'acquireLease').mockResolvedValue({
    projectId: 'p', resourceType: 'script-draft', mine: false, required: false, held: false,
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('disables editing and explains why after a script is submitted', async () => {
  const input = props(); input.script.scriptStatus = 'IN_REVIEW';
  render(<WriterStudio {...input} />);
  expect(screen.getByText(/chỉ chỉnh sửa sau khi Reviewer/)).toBeTruthy();
  const title = screen.getByDisplayValue('Scene');
  expect(title.closest('fieldset')?.disabled).toBe(true);
  expect(screen.queryByTitle('Xóa cảnh')).toBeNull();
  await screen.findByRole('button', { name: 'Lịch sử phiên bản' });
});

it('locks sync while saving and preserves durations on a 503 response', async () => {
  vi.spyOn(sceneSaveQueue, 'saveNow').mockResolvedValue(props().script);
  let fail!: (e: Error) => void;
  const sync = vi.spyOn(narrationService, 'syncDurations').mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
  const input = props(); render(<WriterStudio {...input} />);
  const button = screen.getByRole('button', { name: /Khớp Thời Lượng Giọng Đọc/ });
  await waitFor(() => expect(button.matches(':disabled')).toBe(false));
  await act(async () => { fireEvent.click(button); fireEvent.click(button); });
  expect(sync).toHaveBeenCalledTimes(1);
  expect(button.closest('fieldset')?.disabled).toBe(true);
  await act(async () => fail(new Error('503 unavailable')));
  expect(input.setScript).not.toHaveBeenCalled();
  expect(input.showToast).toHaveBeenCalledWith('503 unavailable', 'warn');
  expect(button.closest('fieldset')?.disabled).toBe(false);
});

it('P4 keeps untouched OFF legacy submission without creating or validating a missing brief',async()=>{
  const input=props();
  vi.spyOn(scriptService,'getStemTarget').mockResolvedValue({versionId:'TEST_ONLY_real_version',scriptRevision:0,workspaceId:'w',versionNo:1});
  vi.spyOn(scriptService,'getStemBrief').mockResolvedValue({schemaVersion:'stem.v1',scriptVersionId:'TEST_ONLY_real_version',brief:null,revision:0,modeRevision:0,effectiveMode:'OFF',verificationStatus:'UNVERIFIED',readiness:'LEGACY_UNMAPPED',evidence:[],findings:[]});
  vi.spyOn(scriptService,'getCatalog').mockResolvedValue([]);
  vi.spyOn(scriptService,'getWorkspaceStemSettings').mockResolvedValue({workspaceId:'w',modeRevision:0,mode:'OFF',policyVersionIds:[],defaultPolicyVersionId:null});
  const create=vi.spyOn(scriptService,'createStemBrief');const validate=vi.spyOn(scriptService,'validateStem');
  vi.spyOn(sceneSaveQueue,'saveNow').mockResolvedValue(input.script);vi.spyOn(sceneSaveQueue,'getDraftRevision').mockReturnValue(0);
  const submit=vi.spyOn(projectService,'submitForReview').mockResolvedValue({...input.script,scriptStatus:'IN_REVIEW'});
  vi.spyOn(projectService,'getProjectById').mockResolvedValue({...input.script,scriptStatus:'IN_REVIEW'});
  render(<WriterStudio {...input}/>);
  fireEvent.click(screen.getByRole('button',{name:/Hồ Sơ STEM/}));
  await waitFor(()=>expect(screen.getByLabelText('Phạm vi clip').closest('fieldset')?.disabled).toBe(false));
  fireEvent.click(screen.getByRole('button',{name:/Gửi Kịch Bản Cho Reviewer/}));
  await waitFor(()=>expect(submit).toHaveBeenCalledWith('p'));
  expect(create).not.toHaveBeenCalled();expect(validate).not.toHaveBeenCalled();
});

import { adminService } from '../../../services/adminService';

it('applies the timeline template to a planned scene with fields the renderer can read', async () => {
  vi.spyOn(adminService, 'getAdminTemplates').mockResolvedValue([
    {
      id: 'tpl-timeline-1',
      name: 'PROCESS_TIMELINE — Quy trình',
      category: 'Biology',
      previewUrl: 'PROCESS_TIMELINE',
      propsSchema: '{"sceneType":"PROCESS_TIMELINE","fields":["stages"]}',
      isActive: true,
    },
  ]);
  const input = props();
  const selected = { ...input.selectedScene, narration: 'Các giai đoạn của quy trình', visualPlan: { template_id: 'cosmic_zoom' } } as typeof input.selectedScene;
  input.selectedScene = selected;
  input.script.scenes = [selected];
  render(<WriterStudio {...input} />);
  const apply = await screen.findByRole('button', { name: 'Áp Dụng Mẫu Này' });
  await waitFor(() => expect(apply.matches(':disabled')).toBe(false));
  fireEvent.click(apply);
  const updater = vi.mocked(input.updateSceneProperty).mock.calls[0][0];
  const updated = updater(selected);
  expect(updated.visualPlan).toBeUndefined();
  expect(selected.visualPlan).toBeDefined();
  expect(updated).toMatchObject({
    id: selected.id, narration: selected.narration, type: 'PROCESS_TIMELINE',
    stages: [
      { stageNumber: 1, title: 'Giai đoạn 1', description: 'Bắt đầu' },
      { stageNumber: 2, title: 'Giai đoạn 2', description: 'Phát triển' },
    ],
  });
});

it('shows early QA duration warnings below 20s and above the recommended 180s in the scenes sidebar', () => {
  // The sidebar total comes from the scenes, not a cached project value.
  const shortInput = props();
  shortInput.script.scenes = [{ ...scene, durationInFrames: 360 }] as any;
  const { rerender } = render(<WriterStudio {...shortInput} />);
  expect(screen.getByTestId('qa-duration-warning').textContent).toContain('Dưới ngưỡng 20s QA');

  const longInput = props();
  longInput.script.scenes = [{ ...scene, durationInFrames: 6000 }] as any;
  rerender(<WriterStudio {...longInput} />);
  expect(screen.getByTestId('qa-duration-warning').textContent).toContain('Dài hơn khuyến nghị 180s');

  const okInput = props();
  okInput.script.scenes = [{ ...scene, durationInFrames: 3600 }] as any;
  rerender(<WriterStudio {...okInput} />);
  expect(screen.queryByTestId('qa-duration-warning')).toBeNull();
});

it('jumps from STEM_VALIDATION_FAILED finding directly to the matching StemBriefPanel sub-tab', async () => {
  const { ApiError } = await import('../../../services/apiClient');
  const input = props();
  input.script.gradeLevel = 'Lớp 8';
  input.script.subject = 'Physics';
  vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({
    versionId: 'v-strict',
    scriptRevision: 0,
    workspaceId: 'w',
    versionNo: 1,
  });
  vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue({
    schemaVersion: 'stem.v1',
    scriptVersionId: 'v-strict',
    briefId: 'b-1',
    revision: 0,
    modeRevision: 0,
    effectiveMode: 'STRICT',
    verificationStatus: 'UNVERIFIED',
    readiness: 'INCOMPLETE',
    brief: {
      policyVersionId: null,
      topicVersionId: null,
      gradeKey: null,
      subjectKeys: [],
      outcomeIds: [],
      scopeOfClip: '',
      context: { primary: null, secondary: [] },
      distributionChannels: [],
      objectives: [],
      studentTasks: [],
      contributions: [],
      steps: [],
      safetyNotes: '',
      rawLegacy: null,
    },
    evidence: [],
    findings: [],
  });
  vi.spyOn(scriptService, 'getCatalog').mockResolvedValue([]);
  vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({
    workspaceId: 'w',
    modeRevision: 0,
    mode: 'STRICT',
    policyVersionIds: [],
    defaultPolicyVersionId: null,
  });
  vi.spyOn(sceneSaveQueue, 'saveNow').mockResolvedValue(input.script);
  vi.spyOn(sceneSaveQueue, 'flush').mockResolvedValue();
  vi.spyOn(sceneSaveQueue, 'getDraftRevision').mockReturnValue(0);
  vi.spyOn(scriptService, 'saveStemBrief').mockImplementation(async (_p, _v, req) => ({
    schemaVersion: 'stem.v1',
    scriptVersionId: 'v-strict',
    briefId: 'b-1',
    revision: req.baseRevision + 1,
    modeRevision: 0,
    effectiveMode: 'STRICT',
    verificationStatus: 'UNVERIFIED',
    readiness: 'INCOMPLETE',
    brief: req.brief,
    evidence: req.evidence,
    findings: [],
  }));
  vi.spyOn(scriptService, 'validateStem').mockResolvedValue({
    schemaVersion: 'stem.v1',
    scriptVersionId: 'v-strict',
    briefId: 'b-1',
    revision: 1,
    modeRevision: 0,
    effectiveMode: 'STRICT',
    verificationStatus: 'UNVERIFIED',
    readiness: 'INCOMPLETE',
    brief: null,
    evidence: [],
    findings: [],
  });
  vi.spyOn(projectService, 'submitForReview').mockRejectedValue(
    new ApiError('STEM prerequisites not satisfied', 'STEM_VALIDATION_FAILED', 400, {
      findings: [
        { ruleId: 'TECH-CONTEXT', field: 'brief.context.primary', severity: 'ERROR', message: 'Primary context is incomplete' },
      ],
    })
  );

  render(<WriterStudio {...input} />);
  await screen.findByText('(Thiếu 7 mục)');

  // Submit -> opens centered popup modal without firing a duplicate warning toast
  fireEvent.click(screen.getByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ }));
  const modal = await screen.findByRole('dialog', { name: 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt' });
  expect(modal.getAttribute('aria-modal')).toBe('true');
  expect(screen.getByText('Cần bổ sung (1 mục bắt buộc)')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Để sau' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Mở Hồ Sơ STEM để bổ sung' })).toBeTruthy();
  expect(input.showToast).not.toHaveBeenCalledWith(expect.stringContaining('Kiểm định STEM'), 'warn');

  // Escape key closes the popup modal
  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt' })).toBeNull());

  // Re-trigger and test clicking dark backdrop closes it
  fireEvent.click(screen.getByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ }));
  await screen.findByRole('dialog', { name: 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt' });
  fireEvent.click(screen.getByTestId('stem-validation-modal-backdrop'));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt' })).toBeNull());

  // Re-trigger and click "Điền ngay →" -> closes modal, switches to STEM_BRIEF, opens CONTEXT sub-tab
  fireEvent.click(screen.getByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ }));
  const jumpBtn = await screen.findByRole('button', { name: /Điền ngay:/ });
  fireEvent.click(jumpBtn);

  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt' })).toBeNull());
  expect(await screen.findByRole('combobox', { name: 'Bối cảnh học tập chính' })).toBeTruthy();
});

it('shows a single no-change message for an identical proposal and hides apply', () => {
  const input = props();
  input.aiAnalysisResult = {type: 'resegment', title: 'Đề xuất phân cảnh', details: [], requestId: 'r',
    proposal: {original: input.script.scenes, scenes: input.script.scenes.map(scene => ({...scene}))}};
  render(<WriterStudio {...input}/>);
  expect(screen.getByText(/Không có thay đổi để áp dụng/)).toBeTruthy();
  expect(screen.queryByText(/cảnh vào bản nháp/)).toBeNull();
  expect(screen.queryByText(/Lời cũ:/)).toBeNull();
});

it('shows changed narration even when scene count and duration match', () => {
  const input = props();
  input.aiAnalysisResult = {type: 'resegment', title: 'Đề xuất phân cảnh', details: [], requestId: 'r',
    proposal: {original: input.script.scenes, scenes: input.script.scenes.map(scene => ({...scene, narration: 'Different narration'}))}};
  render(<WriterStudio {...input}/>);
  expect(screen.getByText('Lời đề xuất: Different narration')).toBeTruthy();
  expect(screen.getByText(/Áp dụng 1 cảnh/)).toBeTruthy();
});

it('offers automatic scene segmentation only while the draft can be edited', async () => {
  const locked = props(); locked.script.scriptStatus = 'IN_REVIEW';
  const view = render(<WriterStudio {...locked} />);
  // Workflow-locked scripts hide editing, sync, template, submit and AI action buttons completely.
  expect(screen.queryByRole('button', { name: /Phân Cảnh Tự Động/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Chấm Độ Khó/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Trích Xuất Khái Niệm/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Bắt Lỗi Thuật Ngữ/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Khớp Thời Lượng Giọng Đọc/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /\+ Kho Template STEM/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ })).toBeNull();
  view.unmount();

  // Temporarily lease-locked drafts keep the AI buttons visible but disabled.
  vi.mocked(collabService.acquireLease).mockResolvedValue({
    projectId: 'p', resourceType: 'script-draft', mine: false, required: true, held: true, holderName: 'Other Writer',
  } as any);
  const leaseLocked = props();
  const leaseView = render(<WriterStudio {...leaseLocked} />);
  const segment = () => screen.getByRole('button', { name: /Phân Cảnh Tự Động/ }) as HTMLButtonElement;
  await waitFor(() => expect(segment().disabled).toBe(true));
  fireEvent.click(segment());
  expect(leaseLocked.handleTriggerAiAction).not.toHaveBeenCalled();
  leaseView.unmount();

  vi.mocked(collabService.acquireLease).mockResolvedValue({
    projectId: 'p', resourceType: 'script-draft', mine: true, required: true, held: true,
  } as any);
  const editable = props();
  render(<WriterStudio {...editable} />);
  await waitFor(() => expect(segment().disabled).toBe(false));
  fireEvent.click(segment());
  expect(editable.handleTriggerAiAction).toHaveBeenCalledWith('resegment');
});

import { getContextualTemplateSuggestion } from './suggestTemplate';

it('passes the newly saved draftRevision to syncDurations to avoid 409 STALE_REVISION and keeps TTS preview active when locked', async () => {
  const input = props();
  input.script.draftRevision = 3;
  vi.spyOn(sceneSaveQueue, 'saveNow').mockResolvedValue({ ...input.script, draftRevision: 4 });
  const sync = vi.spyOn(narrationService, 'syncDurations').mockResolvedValue({
    revision: 5,
    totalDurationSeconds: 5,
    scenes: [{ id: 's', durationInFrames: 150 }],
  } as any);

  const view = render(<WriterStudio {...input} />);
  const syncBtn = screen.getByRole('button', { name: /Khớp Thời Lượng Giọng Đọc/ });
  await waitFor(() => expect(syncBtn.matches(':disabled')).toBe(false));
  expect(screen.queryByRole('button', { name: /Thêm Câu Dẫn Mẫu/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Bỏ Cụm Từ Thừa/ })).toBeNull();

  await act(async () => {
    fireEvent.click(syncBtn);
  });
  expect(sync).toHaveBeenCalledWith('p', 4);
  expect(screen.queryByRole('button', { name: /Nghe Thử Giọng Đọc/ })).toBeNull();
  view.unmount();

  const locked = props();
  locked.script.scriptStatus = 'IN_REVIEW';
  render(<WriterStudio {...locked} />);
  expect(screen.queryByRole('button', { name: /Nghe Thử Giọng Đọc/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Ước Tính Thời Lượng/ })).toBeNull();

  // Primary grades (GDPT 2018 CV 909) never receive CHEMICAL_REACTION or calculus integral suggestions
  expect(getContextualTemplateSuggestion('Phản ứng hóa học giữa axit và bazơ', 'TITLE_HERO', 'Lớp 4')).toBeNull();
  const primaryMath = getContextualTemplateSuggestion('Công thức tính diện tích hình chữ nhật', 'TITLE_HERO', 'Lớp 4');
  expect(primaryMath?.type).toBe('MATH_FORMULA');
  expect((primaryMath?.defaultProps as any)?.latex).not.toContain('\\int');
});

it('hides create and edit controls when workspaceReadOnly is true and surfaces MetaphorPanel only on editable ILLUSTRATED_EXPLAINER scenes', () => {
  const explainer = {
    id: 'ex1',
    type: 'ILLUSTRATED_EXPLAINER',
    title: 'Dòng điện',
    narration: 'Dòng các electron dịch chuyển có hướng.',
    durationInFrames: 150,
    headline: 'Dòng điện',
    ambience: 'sky',
    layout: 'focus',
    icons: [{ name: 'lightning', label: 'Điện' }],
  } as any;

  const editable = props();
  editable.script.scenes = [explainer];
  editable.selectedScene = explainer;
  const view = render(<WriterStudio {...editable} />);
  expect(screen.getByRole('button', { name: 'Gợi ý ẩn dụ' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '+ Đề Tài Mới' })).toBeTruthy();
  view.unmount();

  const wsReadOnly = props();
  wsReadOnly.script.scenes = [explainer];
  wsReadOnly.selectedScene = explainer;
  render(<WriterStudio {...wsReadOnly} workspaceReadOnly />);
  expect(screen.queryByRole('button', { name: 'Gợi ý ẩn dụ' })).toBeNull();
  expect(screen.queryByRole('button', { name: '+ Đề Tài Mới' })).toBeNull();
  expect(screen.queryByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ })).toBeNull();
});

it('imports from Excel: saves pending edits first, then opens the draft and the STEM brief again', async () => {
  const input = props();
  vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({ versionId: 'v1', scriptRevision: 1, workspaceId: 'w', versionNo: 1 });
  const brief = vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue({
    schemaVersion: 'stem.v1', scriptVersionId: 'v1', briefId: null, brief: null, revision: 0, modeRevision: 0,
    verificationStatus: 'UNVERIFIED', readiness: 'INCOMPLETE', effectiveMode: 'ADVISORY', evidence: [], findings: [],
  } as any);
  const flush = vi.spyOn(sceneSaveQueue, 'flush').mockResolvedValue(undefined);
  const change = { beforeNo: null, before: null, afterNo: 2, after: { ...scene, id: 's2', title: 'Cảnh từ Excel' }, moved: false };
  const post = vi.spyOn(apiClient, 'postForm').mockResolvedValue({ applied: false, errors: [], warnings: [], sceneCount: 2, totalDurationSeconds: 6,
    sceneChanges: [change], briefChanges: [], stemMissing: [], scriptRevision: 1, briefRevision: null });
  const fresh = { ...input.script, draftRevision: 2, scenes: [scene, change.after] } as any;
  vi.spyOn(projectService, 'getProjectById').mockResolvedValue(fresh);
  render(<WriterStudio {...input} />);
  await waitFor(() => expect(brief).toHaveBeenCalledTimes(1));

  fireEvent.click(screen.getByRole('button', { name: 'Nhập từ Excel' }));
  const file = new File(['x'], 'kich-ban.xlsx');
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new ArrayBuffer(1) });
  fireEvent.change(screen.getByTestId('workbook-input'), { target: { files: [file] } });
  expect(await screen.findByText('Cảnh 2: Cảnh từ Excel (cảnh mới)')).toBeTruthy();
  expect(flush.mock.invocationCallOrder[0]).toBeLessThan(post.mock.invocationCallOrder[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng vào dự án' }));
  await waitFor(() => expect(input.setScript).toHaveBeenCalledWith(fresh));
  expect(screen.queryByRole('dialog', { name: 'Nhập kịch bản từ Excel' })).toBeNull();
  expect(input.showToast).toHaveBeenCalledWith('Đã áp dụng nội dung từ Excel vào kịch bản.', 'success');
  await waitFor(() => expect(brief).toHaveBeenCalledTimes(2));
});

it('offers no Excel import once the script is submitted', () => {
  const input = props(); input.script.scriptStatus = 'IN_REVIEW';
  render(<WriterStudio {...input} />);
  expect(screen.queryByRole('button', { name: 'Nhập từ Excel' })).toBeNull();
});
