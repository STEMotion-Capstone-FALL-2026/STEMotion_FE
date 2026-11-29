import React, { useRef, useState } from 'react';
import type { FeedbackComment } from '../../../types/stem';
import { Check, Reply, Trash2, Loader2 } from 'lucide-react';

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
  submittingReply: boolean;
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
  submittingReply,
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
      className={`p-3 rounded-xl text-xs space-y-1.5 transition-colors border ${
        isResolved
          ? 'bg-slate-100/70 border-slate-200 opacity-80'
          : 'bg-white border-slate-200 hover:border-purple-300 shadow-2xs'
      }`}
    >
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-1.5 flex-wrap">
          {comment.timestampSec !== undefined && comment.timestampSec !== null && !comment.sceneId && (
            <span className="font-mono font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 text-[10px]">
              ⏱ {Math.floor(comment.timestampSec / 60).toString().padStart(2, '0')}:
              {(Math.floor(comment.timestampSec) % 60).toString().padStart(2, '0')}
            </span>
          )}
          {isResolved ? (
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-semibold flex items-center gap-1">
              <Check className="w-3 h-3" />
              Đã sửa{comment.resolvedByName ? ` bởi ${comment.resolvedByName}` : ''}
            </span>
          ) : (
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-semibold">
              Chưa sửa
            </span>
          )}
          {comment.author && (
            <span className="text-[10px] text-slate-500 font-medium">
              • {comment.author} ({comment.role || 'Reviewer'})
            </span>
          )}
        </div>
        {onSeek && comment.timestampSec !== undefined && (
          <button
            type="button"
            onClick={() => onSeek(comment.timestampSec)}
            className="text-[10px] text-blue-600 font-semibold hover:underline cursor-pointer"
          >
            Nhảy tới ▶
          </button>
        )}
      </div>

      <p className={`text-[11px] leading-relaxed ${isResolved ? 'line-through text-slate-500' : 'text-slate-700'}`}>
        {comment.content}
      </p>

      {/* Action buttons for ROOT comment */}
      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
        {actionPending && <span role="status" className="text-xs text-slate-500">Đang cập nhật…</span>}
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
          className="text-[10px] text-purple-700 hover:text-purple-800 font-semibold flex items-center gap-0.5 cursor-pointer"
        >
          <Reply className="w-3 h-3" /> Trả lời
        </button>

        {isResolved ? (
          <button
            type="button"
            disabled={actionPending}
            onClick={() => void runAction(() => onReopen(comment.id))}
            className="text-[10px] text-amber-700 hover:text-amber-800 font-semibold cursor-pointer"
          >
            Mở lại
          </button>
        ) : (
          <button
            type="button"
            disabled={actionPending}
            onClick={() => void runAction(() => onResolve(comment.id))}
            className="text-[10px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-0.5 cursor-pointer"
          >
            <Check className="w-3 h-3" /> Đánh dấu đã sửa
          </button>
        )}

        <button
          type="button"
          disabled={actionPending}
          onClick={() => void runAction(() => onDelete(comment.id))}
          className="text-[10px] text-rose-600 hover:text-rose-700 p-0.5 rounded hover:bg-rose-50 cursor-pointer"
          title="Xóa nhận xét"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>

      {/* Nested Replies (Bug 2.2: Note that reply items do NOT have a resolve button) */}
      {hasReplies && (
        <div className="ml-3 pl-3 border-l-2 border-purple-200 space-y-1.5 mt-2 pt-1">
          {comment.replies!.map((reply) => (
            <div key={reply.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-slate-800">
                  {reply.author || 'Thành viên'} <span className="font-normal text-slate-500">({reply.role || 'Member'})</span>
                </span>
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={() => void runAction(() => onDelete(reply.id))}
                  className="text-rose-600 hover:text-rose-700 p-0.5 rounded cursor-pointer"
                  title="Xóa phản hồi"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
              <p className="text-slate-700 leading-snug">{reply.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Inline Reply Form */}
      {isReplying && (
        <div className="ml-3 pl-3 border-l-2 border-purple-300 space-y-1.5 mt-2 pt-1">
          <textarea
            rows={2}
            value={replyInput}
            onChange={(e) => setReplyInput(e.target.value)}
            placeholder="Nhập câu trả lời cho nhận xét này..."
            className="w-full p-2 border border-purple-200 rounded-lg text-xs bg-white focus:outline-none focus:border-purple-400"
            autoFocus
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setReplyingToId(null);
                setReplyInput('');
              }}
              className="px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={submittingReply || !replyInput.trim()}
              onClick={() => void onReply(comment.id)}
              className="px-3 py-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              {submittingReply && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>Gửi Phản Hồi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
