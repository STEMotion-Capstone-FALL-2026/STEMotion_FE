import { formatErrorForUser } from '../../../lib/errorMessages';
import type { AppToastType } from '../../../lib/toast';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { FeedbackComment } from '../../../types/stem';
import { reviewService } from '../../../services';
import { formatDuration } from '../../../utils/fileInfo';
import { CommentAttachment } from '../../files/CommentAttachment';
import { Disclosure } from '../../ui/Disclosure';
import { Notice } from '../../ui/Notice';
import { Spinner } from '../../ui/States';

interface ClipNotesBarProps {
  projectId: string;
  /** Why the reviewer sent the clip back; shown above the notes. */
  reason?: string | null;
  /** Reloads the notes when the clip changes hands. */
  videoStatus?: string;
  /** Notes can be marked fixed only while the producer may still edit the clip. */
  canResolve: boolean;
  onSeek: (seconds: number) => void;
  showToast?: (message: string, type?: AppToastType) => void;
}

/** The reviewer's open notes on the clip: what the producer has to fix, at which second. */
export function ClipNotesBar({ projectId, reason, videoStatus, canResolve, onSeek, showToast }: ClipNotesBarProps) {
  const [notes, setNotes] = useState<FeedbackComment[]>([]);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [resolving, setResolving] = useState<string | null>(null);
  const activeProject = useRef(projectId);
  activeProject.current = projectId;

  useEffect(() => {
    let active = true;
    setNotes([]);
    setFailed(false);
    reviewService
      .getComments(projectId)
      .then((rows) => { if (active) setNotes(rows); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [projectId, videoStatus, reload]);

  const open = useMemo(
    () => notes
      .filter((n) => !n.parentId && !n.sceneId && n.status === 'OPEN')
      .sort((a, b) => a.timestampSec - b.timestampSec),
    [notes]
  );

  const resolve = async (id: string) => {
    setResolving(id);
    try {
      const saved = await reviewService.resolveComment(projectId, id);
      if (activeProject.current === projectId) {
        setNotes((rows) => rows.map((n) => (n.id === id ? { ...n, ...saved } : n)));
      }
    } catch (err: any) {
      showToast?.(formatErrorForUser(err, 'Không đánh dấu được nhận xét. Hãy thử lại.'), 'error');
    } finally {
      setResolving(null);
    }
  };

  if (failed) {
    return <Notice bar tone="error" action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => setReload((n) => n + 1)}>Tải lại</button>}>Không tải được nhận xét của Reviewer.</Notice>;
  }
  if (open.length === 0) return reason ? <Notice bar tone="warn" title="Reviewer yêu cầu sửa video:">“{reason}”</Notice> : null;

  return (
    <section aria-label="Nhận xét của Reviewer trên video" className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-slate-800 sm:px-6">
      <Disclosure defaultOpen summary={<>Reviewer yêu cầu sửa video: {open.length} chỗ{reason && <span className="font-normal"> · “{reason}”</span>}</>}>
        <ul className="custom-scrollbar mt-1 max-h-28 divide-y divide-amber-200 overflow-y-auto">
          {open.map((note) => (
            <li key={note.id} className="flex items-center gap-2 py-1">
              <button type="button" onClick={() => onSeek(note.timestampSec)} aria-label={`Xem đoạn ${formatDuration(note.timestampSec)}`} className="btn btn-secondary btn-sm tabular-nums">{formatDuration(note.timestampSec)}</button>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words">{note.content}</p>
                <CommentAttachment comment={note} />
              </div>
              {canResolve && <button type="button" disabled={resolving !== null} onClick={() => void resolve(note.id)} className="btn btn-secondary btn-sm">{resolving === note.id ? <Spinner /> : <Check aria-hidden="true" className="h-4 w-4" />} Đã sửa</button>}
            </li>
          ))}
        </ul>
      </Disclosure>
    </section>
  );
}
