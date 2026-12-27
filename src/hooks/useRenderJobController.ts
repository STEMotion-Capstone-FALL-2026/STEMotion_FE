import type { AppToastType } from '../lib/toast';
import { useState, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { renderService, type RenderJobStatus } from '../services/renderService';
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

  useEffect(() => {
    setIsRendering(false);
    setRenderError('');
    return () => {
      renderGeneration.current++;
    };
  }, [script.id]);

  const startRender = async () => {
    if (isRendering || renderingProjects.current.has(script.id) || isBusy() || !script.id) return;
    const generation = ++renderGeneration.current;
    const projectId = script.id;
    renderingProjects.current.add(projectId);
    setIsRendering(true);
    setRenderError('');
    setRenderProgress(0);
    setRenderPercentageText('0%');
    setRenderStageText('Đang gửi yêu cầu kết xuất…');
    try {
      if (inProduction) await flushComposition();
      let job: RenderJobStatus;
      try {
        job = await renderService.requestRender(projectId, { fps: script.fps || 30 });
      } catch (err: any) {
        const history = await renderService.getHistory(projectId);
        const active = history.find(
          (j) => j.status === 'PROCESSING' || j.status === 'QUEUED' || j.status === 'RENDERING'
        );
        if (active) {
          job = await renderService.getRenderStatus(active.jobId);
        } else {
          throw err;
        }
      }
      showToast('Đang kết xuất video…', 'info');
      const deadline = Date.now() + 20 * 60 * 1000;
      while (generation === renderGeneration.current) {
        setRenderProgress(job.progressPercentage);
        setRenderPercentageText(`${job.progressPercentage}%`);
        setRenderStageText(translateRenderStage(job.stage, job.status));
        if (job.status === 'FAILED') throw new Error(translateRenderJobError(job.errorMessage));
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
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (generation !== renderGeneration.current) return;
        job = await renderService.getRenderStatus(job.id);
      }
    } catch (error: any) {
      if (generation === renderGeneration.current) {
        const friendly = formatErrorForUser(error, 'Không kết xuất được video. Hãy thử lại.');
        setRenderStageText('Chưa hoàn tất kết xuất');
        setRenderError(friendly);
        showToast(friendly, 'error');
      }
    } finally {
      renderingProjects.current.delete(projectId);
      if (generation === renderGeneration.current) setIsRendering(false);
    }
  };

  return {
    isRendering,
    renderProgress,
    renderStageText,
    renderError,
    renderPercentageText,
    startRender,
  };
}
