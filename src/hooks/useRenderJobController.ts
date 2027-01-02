import type { AppToastType } from '../lib/toast';
import { useState, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { renderService, type RenderHistoryEntry, type RenderJobStatus } from '../services/renderService';
import { projectService } from '../services';
import { formatErrorForUser, translateRenderJobError, translateRenderStage } from '../lib/errorMessages';
import type { STEMScript } from '../types/stem';

interface UseRenderJobControllerArgs {
  script: STEMScript;
  inProduction: boolean;
  flushComposition: () => Promise<void>;
  isBusy: () => boolean;
  setScript: Dispatch<SetStateAction<STEMScript>>;
  showToast: (message: string, type?: AppToastType) => void;
}

const POLL_MS = 3000;
/** Failed polls in a row before giving up: about half a minute without a connection. */
const MAX_FAILED_POLLS = 10;
const isActive = (job: RenderHistoryEntry) => ['PROCESSING', 'QUEUED', 'RENDERING'].includes(job.status);

export function useRenderJobController({
  script,
  inProduction,
  flushComposition,
  isBusy,
  setScript,
  showToast,
}: UseRenderJobControllerArgs) {
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderStageText, setRenderStageText] = useState('Đang bắt đầu kết xuất…');
  const [renderError, setRenderError] = useState('');
  const [renderPercentageText, setRenderPercentageText] = useState('0%');

  const renderGeneration = useRef(0);
  const renderingProjects = useRef(new Set<string>());
  /** The render on screen; stale once the generation has moved on. */
  const onScreen = useRef<{ projectId: string; generation: number } | null>(null);

  useEffect(() => {
    setIsRendering(false);
    setRenderError('');
    return () => {
      renderGeneration.current++;
    };
  }, [script.id]);

  const begin = (projectId: string, generation: number, stage: string) => {
    onScreen.current = { projectId, generation };
    setIsRendering(true);
    setRenderError('');
    setRenderProgress(0);
    setRenderPercentageText('0%');
    setRenderStageText(stage);
  };

  const activeJob = async (projectId: string): Promise<RenderJobStatus | null> => {
    const active = (await renderService.getHistory(projectId)).find(isActive);
    return active ? renderService.getRenderStatus(active.jobId) : null;
  };

  /** Shows a job until it ends, moving on to the retry the server starts after a failure. */
  const follow = async (first: RenderJobStatus, projectId: string, generation: number) => {
    let job = first;
    let failedPolls = 0;
    const deadline = Date.now() + 20 * 60 * 1000;
    while (generation === renderGeneration.current) {
      setRenderProgress(job.progressPercentage);
      setRenderPercentageText(`${job.progressPercentage}%`);
      setRenderStageText(translateRenderStage(job.stage, job.status));
      if (job.status === 'FAILED') {
        const retry = await activeJob(projectId).catch(() => null);
        if (!retry) throw new Error(translateRenderJobError(job.errorMessage));
        job = retry;
        continue;
      }
      if (job.status === 'COMPLETED') {
        if (!job.outputUrl) throw new Error('Máy chủ chưa trả về video.');
        const rendered = await projectService.getProjectById(projectId);
        if (generation !== renderGeneration.current) return;
        setScript(rendered);
        showToast('Đã kết xuất xong video.', 'success');
        return;
      }
      if (Date.now() >= deadline) {
        throw new Error('Kết xuất lâu hơn 20 phút nên đã ngừng theo dõi. Hãy xem lại trong lịch sử kết xuất.');
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      if (generation !== renderGeneration.current) return;
      try {
        job = await renderService.getRenderStatus(job.id);
        failedPolls = 0;
      } catch (error) {
        if (++failedPolls >= MAX_FAILED_POLLS) throw error;
      }
    }
  };

  const report = (error: unknown) => {
    const friendly = formatErrorForUser(error, 'Không kết xuất được video. Hãy thử lại.');
    setRenderStageText('Chưa hoàn tất kết xuất');
    setRenderError(friendly);
    showToast(friendly, 'error');
  };

  const startRender = async () => {
    if (isRendering || renderingProjects.current.has(script.id) || isBusy() || !script.id) return;
    const generation = ++renderGeneration.current;
    const projectId = script.id;
    renderingProjects.current.add(projectId);
    begin(projectId, generation, 'Đang gửi yêu cầu kết xuất…');
    try {
      if (inProduction) await flushComposition();
      let job: RenderJobStatus;
      try {
        job = await renderService.requestRender(projectId, { fps: script.fps || 30 });
      } catch (err: any) {
        const running = await activeJob(projectId);
        if (!running) throw err;
        job = running;
      }
      showToast('Đang kết xuất video…', 'info');
      await follow(job, projectId, generation);
    } catch (error: any) {
      if (generation === renderGeneration.current) report(error);
    } finally {
      renderingProjects.current.delete(projectId);
      if (generation === renderGeneration.current) {
        onScreen.current = null;
        setIsRendering(false);
      }
    }
  };

  // The page was reloaded, or opened again, while its clip renders: without this the studio
  // stays locked on "rendering" and never hears that the clip is done.
  const resume = async () => {
    const generation = ++renderGeneration.current;
    const projectId = script.id;
    const current = () => generation === renderGeneration.current;
    begin(projectId, generation, 'Đang kết xuất video…');
    const refresh = async () => {
      const fresh = await projectService.getProjectById(projectId);
      if (current()) setScript(fresh);
    };
    try {
      const job = await activeJob(projectId);
      if (job) await follow(job, projectId, generation);
      else await refresh();
    } catch (error) {
      if (!current()) return;
      report(error);
      await refresh().catch(() => {});
    } finally {
      if (current()) {
        onScreen.current = null;
        setIsRendering(false);
      }
    }
  };
  const resumable = inProduction && Boolean(script.id) && script.videoStatus === 'RENDERING';
  useEffect(() => {
    const shown = onScreen.current;
    const followed = shown?.projectId === script.id && shown.generation === renderGeneration.current;
    if (resumable && !followed) void resume();
    // Only when the project or its state changes; the job itself is followed inside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script.id, resumable]);

  return {
    isRendering,
    renderProgress,
    renderStageText,
    renderError,
    renderPercentageText,
    startRender,
  };
}
