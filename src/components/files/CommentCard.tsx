import { useRef, useState } from 'react';
import { Check, Clock, Reply, RotateCcw, Trash2 } from 'lucide-react';
import type { FeedbackComment } from '../../types/stem';
import { formatDuration } from '../../utils/fileInfo';
import { Spinner } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import { AttachmentPicker, CommentAttachment } from './CommentAttachment';

interface CommentCardProps {
  comment: FeedbackComment;
  onResolve: (id: string) => Promise<unknown>;
  /** Reviewer only: the writer answers a note but cannot open or remove it. */
  onReopen?: (id: string) => Promise<unknown>;
  onDelete?: (id: string) => Promise<unknown>;
  onReply: (id: string) => Promise<unknown>;
  onSeek?: (timestampSec: number) => void;
  replyingToId: string | null;
  setReplyingToId: (id: string | null) => void;
  replyInput: string;
  setReplyInput: (val: string) => void;
  replyFile: File | null;
  setReplyFile: (file: File | null) => void;
  submittingReply: boolean;
  /** The notes can be read but not answered. */
  readOnly?: boolean;
  disabled?: boolean;
  canDeleteItem?: (item: FeedbackComment) => boolean;
}

const FIXED = { label: 'Đã sửa', tone: 'success' } as const;
const OPEN = { label: 'Chưa sửa', tone: 'warn' } as const;

/** One note of the reviewer with its file, its answers and what may be done with it. The same card for every role. */
export function CommentCard({
  comment, onResolve, onReopen, onDelete, onReply, onSeek, replyingToId, setReplyingToId, replyInput, setReplyInput,
  replyFile, setReplyFile, submittingReply, readOnly = false, disabled = false, canDeleteItem,
}: CommentCardProps) {
  const actionInFlight = useRef(false);
  const [actionPending, setActionPending] = useState(false);
  const runAction = async (action: () => Promise<unknown>) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setActionPending(true);
    try { await action(); }
    finally { actionInFlight.current = false; setActionPending(false); }
  };
  const resolved = comment.status === 'RESOLVED';
  const replying = replyingToId === comment.id;
  const locked = disabled || actionPending;
  const atSecond = comment.timestampSec != null && !comment.sceneId;
  const removable = (item: FeedbackComment) => Boolean(onDelete) && (!canDeleteItem || canDeleteItem(item));

  return (
    <article className={`space-y-2 rounded-lg border p-3 text-sm text-slate-800 ${resolved ? 'border-slate-200 bg-slate-50' : 'border-slate-300 bg-white'}`}>
      <header className="flex flex-wrap items-center gap-2">
        {atSecond && (onSeek ? (
          <button type="button" onClick={() => onSeek(comment.timestampSec)} aria-label={`Nhảy tới ${formatDuration(comment.timestampSec)}`} className="btn btn-secondary btn-sm tabular-nums"><Clock aria-hidden="true" className="h-4 w-4" /> {formatDuration(comment.timestampSec)}</button>
        ) : <span className="tabular-nums text-[13px] font-semibold">{formatDuration(comment.timestampSec)}</span>)}
        <StatusBadge status={resolved ? FIXED : OPEN}>{resolved && comment.resolvedByName ? `Đã sửa bởi ${comment.resolvedByName}` : undefined}</StatusBadge>
        {comment.author && <span className="text-[13px] text-slate-600">{comment.author}{comment.role ? ` · ${comment.role}` : ''}</span>}
      </header>
      <p className="whitespace-pre-line break-words">{comment.content}</p>
      <CommentAttachment comment={comment} />

      {Boolean(comment.replies?.length) && (
        <ul className="space-y-2 border-l-2 border-slate-200 pl-3">
          {comment.replies!.map((reply) => (
            <li key={reply.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] text-slate-600">{reply.author || 'Thành viên'}{reply.role ? ` · ${reply.role}` : ''}</span>
                {!readOnly && removable(reply) && (
                  <button type="button" disabled={locked} onClick={() => void runAction(() => onDelete!(reply.id))} title="Xóa câu trả lời" aria-label="Xóa câu trả lời" className="btn btn-ghost btn-sm btn-icon"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>
                )}
              </div>
              <p className="whitespace-pre-line break-words">{reply.content}</p>
              <CommentAttachment comment={reply} />
            </li>
          ))}
        </ul>
      )}

      {!readOnly && !replying && (
        <footer className="flex flex-wrap items-center gap-1">
          {!resolved && <button type="button" disabled={locked} onClick={() => void runAction(() => onResolve(comment.id))} className="btn btn-secondary btn-sm">{actionPending ? <Spinner /> : <Check aria-hidden="true" className="h-4 w-4" />} Đánh dấu đã sửa</button>}
          {resolved && onReopen && <button type="button" disabled={locked} onClick={() => void runAction(() => onReopen(comment.id))} className="btn btn-secondary btn-sm">{actionPending ? <Spinner /> : <RotateCcw aria-hidden="true" className="h-4 w-4" />} Mở lại</button>}
          <button type="button" disabled={disabled} onClick={() => { setReplyingToId(comment.id); setReplyInput(''); }} className="btn btn-ghost btn-sm"><Reply aria-hidden="true" className="h-4 w-4" /> Trả lời</button>
          {removable(comment) && <button type="button" disabled={locked} onClick={() => void runAction(() => onDelete!(comment.id))} title="Xóa nhận xét" aria-label="Xóa nhận xét" className="btn btn-ghost btn-sm btn-icon ml-auto"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>}
        </footer>
      )}
      {!readOnly && replying && (
        <div className="space-y-2 border-l-2 border-brand-300 pl-3">
          <textarea rows={2} value={replyInput} onChange={(e) => setReplyInput(e.target.value)} aria-label="Câu trả lời" placeholder="Nhập câu trả lời" className="field" autoFocus />
          <AttachmentPicker file={replyFile} onChange={setReplyFile} disabled={submittingReply} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setReplyingToId(null); setReplyInput(''); }} className="btn btn-ghost btn-sm">Hủy</button>
            <button type="button" disabled={submittingReply || !replyInput.trim()} onClick={() => void onReply(comment.id)} className="btn btn-primary btn-sm">{submittingReply && <Spinner />} Gửi trả lời</button>
          </div>
        </div>
      )}
    </article>
  );
}
