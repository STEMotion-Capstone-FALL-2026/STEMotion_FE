import { useEffect, useRef, useState } from 'react';
import { renderService, type RenderHistoryEntry } from '../services/renderService';
import { notifyError } from '../lib/toast';

export interface UseRenderProgressOptions {
  /** Only jobs matching the current script version / composition revision count for this render. */
  matchJob?: (job: RenderHistoryEntry) => boolean;
}

/**
 * Poll after each response, so slow requests never overlap or overwrite another project.
 * A screen that shows the outcome itself passes `quiet`, so a failure is not told twice.
 */
export function useRenderProgress(
  projectId: string,
  enabled: boolean,
  onCompleted: (videoUrl: string) => void,
  quiet = false,
  options?: UseRenderProgressOptions
) {
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [retryToken, setRetryToken] = useState(0);
  const completed = useRef(onCompleted);
  completed.current = onCompleted;
  const matchJobRef = useRef(options?.matchJob);
  matchJobRef.current = options?.matchJob;

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let emptyPolls = 0;
    setStatus(null);
    setError('');
    if (!enabled) return;
    const poll = async () => {
      let terminal = false;
      try {
        const jobs = await renderService.getHistory(projectId);
        if (!active) return;
        const job = matchJobRef.current ? jobs.find(matchJobRef.current) : jobs[0];
        setError('');
        failures = 0;
        if (!job) {
          emptyPolls++;
          // If history already has older jobs from prior revisions (or two polls found no job at all),
          // no background job was queued for the current revision: surface MISSING instead of spinning forever.
          if (jobs.length > 0 || emptyPolls >= 2) {
            terminal = true;
            setStatus('MISSING');
          } else {
            setStatus('QUEUED');
          }
        } else {
          emptyPolls = 0;
          setStatus(job.status);
          if (job.status === 'COMPLETED' && job.videoUrl) {
            terminal = true;
            completed.current(job.videoUrl);
          } else if (job.status === 'FAILED') {
            terminal = true;
            const msg = 'Không kết xuất được video. Producer cần mở dự án và bấm "Kết xuất lại".';
            setError(msg);
            if (!quiet) notifyError(msg);
          } else if (job?.status === 'COMPLETED') {
            const msg = 'Không nhận được tệp video dù đã kết xuất xong. Hệ thống đang kiểm tra lại.';
            setError(msg);
            if (!quiet) notifyError(msg);
          }
        }
      } catch {
        if (!active) return;
        failures++;
        const msg = 'Không đọc được tiến độ kết xuất. Hệ thống sẽ tự kiểm tra lại.';
        setError(msg);
        if (!quiet) notifyError(msg);
      }
      if (active && !terminal) timer = setTimeout(poll, Math.min(30000, 4000 * 2 ** failures));
    };
    void poll();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [projectId, enabled, retryToken, quiet]);

  return { status, error, retry: () => setRetryToken(value => value + 1) };
}
