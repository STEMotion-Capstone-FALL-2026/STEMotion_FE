import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WriterStudio } from './WriterStudio';
import { scriptService } from '../../../services/scriptService';
import { projectService } from '../../../services/projectService';
import { narrationService, reviewService } from '../../../services';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import { collabService } from '../../../services/collabService';

const scene = { id: 's', title: 'Scene', narration: 'Hello', type: 'TITLE_HERO', durationInFrames: 90 };
function props(id = 'p'): ComponentProps<typeof WriterStudio> {
  return { script: { id, title: 'Project', scriptStatus: 'DRAFT', scenes: [scene], fps: 30 }, selectedScene: scene,
    setScript: vi.fn(), setActiveSceneId: vi.fn(), updateSceneProperty: vi.fn(), handleAddNewScene: vi.fn(),
    handleDeleteScene: vi.fn(), handleMoveScene: vi.fn(), handleReorderScenes: vi.fn(), onOpenCreateProjectModal: vi.fn(),
    onOpenVersionDiffModal: vi.fn(), onOpenTemplateCatalog: vi.fn(), onRoleChange: vi.fn(), onSetReviewerMode: vi.fn(),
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
  const remove = screen.getByTitle('Xóa cảnh');
  expect(remove.closest('fieldset')?.disabled).toBe(true);
  await screen.findByRole('button', { name: 'Lịch Sử (Diff)' });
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

it('discards audio from a preview request after switching project', async () => {
  let finish!: (url: string) => void;
  vi.spyOn(narrationService, 'getTtsPreview').mockImplementation(() => new Promise(done => { finish = done; }));
  const revoke = vi.fn(); Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
  const audio = vi.fn(function () {}); vi.stubGlobal('Audio', audio);
  const { rerender } = render(<WriterStudio {...props('old')} />);
  await waitFor(() => expect(screen.getByRole('button', { name: /Nghe Thử Giọng Đọc/ }).matches(':disabled')).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: /Nghe Thử Giọng Đọc/ }));
  rerender(<WriterStudio {...props('new')} />);
  await act(async () => finish('blob:old-audio'));
  expect(audio).not.toHaveBeenCalled();
  expect(revoke).toHaveBeenCalledWith('blob:old-audio');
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

import { ApiError } from '../../../services/apiClient';
import { emptyStemBrief } from '../../../services/stemClient';

it('STRICT: a refused submission leads the writer straight to the missing field', async () => {
  const input = props();
  input.script.totalDurationSeconds = 184;
  const findings = [
    { ruleId: 'TECH-TASK', field: 'brief.studentTasks', severity: 'ERROR', message: 'Student task is incomplete' },
    { ruleId: 'TECH-CONTEXT', field: 'brief.context.primary', severity: 'ERROR', message: 'Primary context is incomplete' },
  ] as any;
  const stemView = { schemaVersion: 'stem.v1', scriptVersionId: 'v', briefId: 'b', brief: emptyStemBrief(), revision: 1, modeRevision: 1,
    effectiveMode: 'STRICT', verificationStatus: 'UNVERIFIED', readiness: 'INCOMPLETE', evidence: [], findings } as any;
  vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({ versionId: 'v', scriptRevision: 0, workspaceId: 'w', versionNo: 1 });
  vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(stemView);
  vi.spyOn(scriptService, 'getCatalog').mockResolvedValue([]);
  vi.spyOn(scriptService, 'getWorkspaceStemSettings').mockResolvedValue({ workspaceId: 'w', modeRevision: 1, mode: 'STRICT', policyVersionIds: [], defaultPolicyVersionId: null });
  vi.spyOn(scriptService, 'saveStemBrief').mockResolvedValue(stemView);
  vi.spyOn(scriptService, 'validateStem').mockRejectedValue(new ApiError('STEM validation failed', 'STEM_VALIDATION_FAILED', 400, { findings }));
  vi.spyOn(sceneSaveQueue, 'saveNow').mockResolvedValue(input.script);
  vi.spyOn(sceneSaveQueue, 'flush').mockResolvedValue();
  vi.spyOn(sceneSaveQueue, 'getDraftRevision').mockReturnValue(0);
  const submit = vi.spyOn(projectService, 'submitForReview');

  const { container } = render(<WriterStudio {...input} />);
  // The scene column warns that 184s is over the publishing QA limit.
  expect(screen.getByTestId('duration-qa-warning').textContent).toBe('Vượt ngưỡng 180s QA');
  // The toolbar tells how much of the STEM brief is missing.
  expect((await screen.findByTestId('stem-brief-status')).textContent).toBe('(Thiếu 2 mục)');

  fireEvent.click(screen.getByRole('button', { name: /Gửi Kịch Bản Cho Reviewer/ }));
  const fix = await screen.findByRole('button', { name: 'Điền ngay: Nhiệm vụ của học sinh chưa đủ.' });
  expect(submit).not.toHaveBeenCalled();

  fireEvent.click(fix);
  await waitFor(() => expect(container.querySelector('[data-stem-highlight="true"]')?.getAttribute('data-stem-field')).toBe('brief.studentTasks'));
  // The STEM tab is now the one on screen.
  expect(container.querySelector('[data-stem-highlight="true"]')?.closest('[hidden]')).toBeNull();
});
