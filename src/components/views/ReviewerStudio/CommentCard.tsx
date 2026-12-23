import { useRef, useState } from 'react';
import type { FeedbackComment } from '../../../types/stem';
import { Check, Reply, Trash2, Loader2 } from 'lucide-react';
import { AttachmentPicker, CommentAttachment } from '../../files/CommentAttachment';

interface CommentCardProps {
  comment: FeedbackComment;
  onResolve: (id: string) => Promise<void>;
  onReopen: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onReply: (id: string) => Promise<void>;
  onSeek?: (timestampSec: number) => void;
  replyingToId: string | null;
  setReplyingToId: (id: string | null) => void;
  replyInput: string;
  setReplyInput: (val: string) => void;
  replyFile: File | null;
  setReplyFile: (file: File | null) => void;
  submittingReply: boolean;
  readOnly?: boolean;
  canDeleteItem?: (item: FeedbackComment) => boolean;
}

export function CommentCard({
  comment,
  onResolve,
  onReopen,
  onDelete,
  onReply,
  onSeek,
  replyingToId,
  setReplyingToId,
  replyInput,
  setReplyInput,
  replyFile,
  setReplyFile,
  submittingReply,
  readOnly = false,
  canDeleteItem,
}: CommentCardProps) {
  const actionInFlight = useRef(false);
  const [actionPending, setActionPending] = useState(false);
  const runAction = async (action: () => Promise<void>) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setActionPending(true);
    try { await action(); }
    finally { actionInFlight.current = false; setActionPending(false); }
  };
  const isResolved = comment.status === 'RESOLVED';
  const hasReplies = Boolean(comment.replies && comment.replies.length > 0);
  const isReplying = replyingToId === comment.id;

  return (
    <div
      className={`p-3 rounded-xl text-[13px] space-y-1.5 transition-colors border ${
        isResolved
          ? 'bg-slate-100/70 border-slate-200 opacity-80'
          : 'bg-white border-slate-200 hover:border-brand-300 shadow-2xs'
      }`}
    >
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5 flex-wrap">
          {comment.timestampSec !== undefined && comment.timestampSec !== null && !comment.sceneId && (
            <span className="font-mono font-bold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200 text-xs">
              ⏱ {Math.floor(comment.timestampSec / 60).toString().padStart(2, '0')}:
              {(Math.floor(comment.timestampSec) % 60).toString().padStart(2, '0')}
            </span>
          )}
          {isResolved ? (
            <span className="text-xs px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Đã sửa{comment.resolvedByName ? ` bởi ${comment.resolvedByName}` : ''}
            </span>
          ) : (
            <span className="text-xs px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-semibold">
              Chưa sửa
            </span>
          )}
          {comment.author && (
            <span className="text-xs text-slate-500 font-medium">
              • {comment.author} ({comment.role || 'Reviewer'})
            </span>
          )}
        </div>
        {onSeek && comment.timestampSec !== undefined && (
          <button
            type="button"
            onClick={() => onSeek(comment.timestampSec)}
            className="text-xs text-brand-600 font-semibold hover:underline cursor-pointer"
          >
            Nhảy tới ▶
          </button>
        )}
      </div>

      <p className={`text-[13px] leading-relaxed ${isResolved ? 'line-through text-slate-500' : 'text-slate-700'}`}>
        {comment.content}
      </p>
      <CommentAttachment comment={comment} />

      {/* Action buttons for ROOT comment — ẩn toàn bộ khi chế độ thẩm định đã khóa */}
      {!readOnly && (
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
          {actionPending && <span role="status" className="text-[13px] text-slate-500">Đang cập nhật…</span>}
          <button
            type="button"
            onClick={() => {
              if (isReplying) {
                setReplyingToId(null);
              } else {
                setReplyingToId(comment.id);
                setReplyInput('');
              }
            }}
            className="text-xs text-brand-700 hover:text-brand-800 font-semibold flex items-center gap-0.5 cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5" /> Trả lời
          </button>

          {isResolved ? (
            <button
              type="button"
              disabled={actionPending}
              onClick={() => void runAction(() => onReopen(comment.id))}
              className="text-xs text-amber-700 hover:text-amber-800 font-semibold cursor-pointer"
            >
              Mở lại
            </button>
          ) : (
            <button
              type="button"
              disabled={actionPending}
              onClick={() => void runAction(() => onResolve(comment.id))}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-0.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Đánh dấu đã sửa
            </button>
          )}

          {(!canDeleteItem || canDeleteItem(comment)) && (
            <button
              type="button"
              disabled={actionPending}
              onClick={() => void runAction(() => onDelete(comment.id))}
              className="text-xs text-rose-600 hover:text-rose-700 p-0.5 rounded hover:bg-rose-50 cursor-pointer"
              title="Xóa nhận xét"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Nested Replies (Bug 2.2: Note that reply items do NOT have a resolve button) */}
      {hasReplies && (
        <div className="ml-3 pl-3 border-l-2 border-brand-200 space-y-1.5 mt-2 pt-1">
          {comment.replies!.map((reply) => (
            <div key={reply.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[13px] space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  {reply.author || 'Thành viên'} <span className="font-normal text-slate-500">({reply.role || 'Member'})</span>
                </span>
                {!readOnly && (!canDeleteItem || canDeleteItem(reply)) && (
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => void runAction(() => onDelete(reply.id))}
                    className="text-rose-600 hover:text-rose-700 p-0.5 rounded cursor-pointer"
                    title="Xóa phản hồi"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <p className="text-slate-700 leading-snug">{reply.content}</p>
              <CommentAttachment comment={reply} />
            </div>
          ))}
        </div>
      )}

      {/* Inline Reply Form */}
      {!readOnly && isReplying && (
        <div className="ml-3 pl-3 border-l-2 border-brand-300 space-y-1.5 mt-2 pt-1">
          <textarea
            rows={2}
            value={replyInput}
            onChange={(e) => setReplyInput(e.target.value)}
            placeholder="Nhập câu trả lời cho nhận xét này..."
            className="w-full p-2 border border-brand-200 rounded-lg text-[13px] bg-white focus:outline-none focus:border-brand-400"
            autoFocus
          />
          <AttachmentPicker file={replyFile} onChange={setReplyFile} disabled={submittingReply} />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setReplyingToId(null);
                setReplyInput('');
              }}
              className="px-2.5 py-1 text-[13px] text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={submittingReply || !replyInput.trim()}
              onClick={() => void onReply(comment.id)}
              className="px-3 py-1 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded text-[13px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {submittingReply && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Gửi Phản Hồi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
