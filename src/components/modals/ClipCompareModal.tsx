import React, { useEffect, useRef, useState } from 'react';
import { Columns2, Pause, Play } from 'lucide-react';
import { RenderHistoryEntry, renderService } from '../../services/renderService';
import { notifyError } from '../../lib/toast';
import { formatDateTime } from '../../lib/format';
import { formatDuration } from '../../utils/fileInfo';
import { Dialog } from '../ui/Dialog';
import { Select } from '../ui/Select';
import { Empty, Loading } from '../ui/States';

const describe = (job: RenderHistoryEntry, index: number) =>
  `Bản ${index + 1}${job.scriptVersionNo ? ` · kịch bản v${job.scriptVersionNo}` : ''}${
    job.createdAt ? ` · ${formatDateTime(job.createdAt)}` : ''
  }`;

/**
 * Compares two renders of the same clip side by side ("compare a re-rendered
 * clip across iterations" in the proposal). Both players share one play
 * button and one timeline, so the reviewer sees the same moment in each.
 */
export const ClipCompareModal: React.FC<{ projectId: string; onClose: () => void }> = ({ projectId, onClose }) => {
  const [renders, setRenders] = useState<RenderHistoryEntry[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [left, setLeft] = useState(1);
  const [right, setRight] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let active = true;
    setLoadFailed(false);
    setRenders(null);
    renderService
      .getHistory(projectId)
      .then((jobs) => { if (active) setRenders(jobs.filter((j) => j.status === 'COMPLETED' && j.videoUrl)); })
      .catch((err: any) => {
        if (active) {
          setLoadFailed(true);
          notifyError(err, 'Không tải được lịch sử kết xuất. Hãy thử lại.');
        }
      });
    return () => { active = false; };
  }, [projectId]);

  const both = (fn: (v: HTMLVideoElement) => void) => [a.current, b.current].forEach((v) => v && fn(v));
  const toggle = async () => {
    if (playing) { both((v) => v.pause()); setPlaying(false); return; }
    try {
      await Promise.all([a.current, b.current].filter(Boolean).map(v => v!.play()));
      setPlaying(true);
    } catch {
      both(v => v.pause()); setPlaying(false);
      notifyError('Không phát được video. Hãy kiểm tra mạng hoặc chọn bản khác.');
    }
  };
  const seek = (t: number) => {
    both((v) => (v.currentTime = Math.min(t, v.duration || t)));
    setTime(t);
  };

  const enough = renders && renders.length >= 2;

  return (
    <Dialog title="So sánh hai bản video" label="So sánh các bản video" icon={Columns2} size="full" onClose={onClose} bodyClassName="space-y-3">
          {!renders && !loadFailed && <Loading what="lịch sử kết xuất" />}
          {loadFailed && <Empty title="Không tải được lịch sử kết xuất của video này." />}
          {renders && !enough && <Empty title="Cần ít nhất hai bản video để so sánh.">Video này mới có {renders.length} bản hoàn tất.</Empty>}
          {enough && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { ref: a, value: left, set: setLeft },
                  { ref: b, value: right, set: setRight },
                ].map((side, k) => (
                  <div key={k} className="space-y-2">
                    <Select
                      aria-label={k === 0 ? 'Bản bên trái' : 'Bản bên phải'}
                      value={side.value}
                      onChange={(e) => {
                        side.set(Number(e.target.value));
                        setPlaying(false);
                        setTime(0);
                      }}
                    >
                      {renders!.map((job, i) => (
                        <option key={job.jobId} value={i}>
                          {describe(job, renders!.length - 1 - i)}
                          {i === 0 ? ' (mới nhất)' : ''}
                        </option>
                      ))}
                    </Select>
                    <video
                      ref={side.ref}
                      src={renders![side.value].videoUrl!}
                      className="w-full rounded-lg bg-black aspect-video"
                      muted={k === 1}
                      onLoadedMetadata={(e) => setDuration((d) => Math.max(d, e.currentTarget.duration || 0))}
                      onTimeUpdate={k === 0 ? (e) => setTime(e.currentTarget.currentTime) : undefined}
                      onEnded={() => { both(v => v.pause()); setPlaying(false); }}
                      onError={() => { both(v => v.pause()); setPlaying(false); notifyError('Không tải được video. Hãy kiểm tra mạng hoặc chọn bản khác.'); }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggle}
                  className="btn btn-primary"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {playing ? 'Tạm dừng' : 'Phát cả hai'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={time}
                  onChange={(e) => seek(Number(e.target.value))}
                  aria-label="Vị trí đang xem"
                  className="flex-1 accent-brand-600"
                />
                <span className="shrink-0 tabular-nums text-slate-600">
                  {formatDuration(time)} / {formatDuration(duration)}
                </span>
              </div>
              <p className="text-[13px] text-slate-600">Tiếng chỉ phát từ bản bên trái để không bị chồng âm.</p>
            </>
          )}
    </Dialog>
  );
};
