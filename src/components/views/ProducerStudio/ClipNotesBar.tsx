import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MessageSquare } from 'lucide-react';
import type { FeedbackComment } from '../../../types/stem';
import { reviewService } from '../../../services';
import { CommentAttachment } from '../../files/CommentAttachment';

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

interface ClipNotesBarProps {
  projectId: string;
  /** Reloads the notes when the clip changes hands. */
  videoStatus?: string;
  /** Notes can be marked fixed only while the producer may still edit the clip. */
  canResolve: boolean;
  onSeek: (seconds: number) => void;
  showToast?: (message: string, type?: 'success' | 'info' | 'warn') => void;
}

/** The reviewer's open notes on the clip: what the producer has to fix, at which second. */
export function ClipNotesBar({ projectId, videoStatus, canResolve, onSeek, showToast }: ClipNotesBarProps) {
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
      showToast?.(err?.message || 'Chưa đánh dấu được ghi chú. Vui lòng thử lại.', 'warn');
    } finally {
      setResolving(null);
    }
  };

  if (failed) {
    return (
      <div role="alert" className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 text-[13px] text-amber-900 shrink-0">
        Chưa tải được ghi chú của người duyệt.{' '}
        <button type="button" className="underline font-semibold" onClick={() => setReload((n) => n + 1)}>Tải lại</button>
      </div>
    );
  }
  if (open.length === 0) return null;

  return (
    <section aria-label="Ghi chú của người duyệt trên video" className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 shrink-0">
      <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
        <MessageSquare className="w-4 h-4 text-amber-600" /> Chỗ cần sửa trong video
      </h2>
      <ul className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
        {open.map((note) => (
          <li key={note.id} className="flex items-start gap-2 text-[13px] text-slate-800">
            <button
              type="button"
              onClick={() => onSeek(note.timestampSec)}
              className="font-mono font-semibold text-brand-700 underline shrink-0"
              aria-label={`Xem đoạn ${clock(note.timestampSec)}`}
            >
              {clock(note.timestampSec)}
            </button>
            <div className="flex-1 space-y-1">
              <p>{note.content}</p>
              <CommentAttachment comment={note} />
            </div>
            {canResolve && (
              <button
                type="button"
                disabled={resolving !== null}
                onClick={() => void resolve(note.id)}
                className="shrink-0 flex items-center gap-1 text-emerald-700 font-semibold underline disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" /> Đã sửa
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
