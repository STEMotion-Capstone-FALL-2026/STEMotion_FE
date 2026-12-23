import { useId, useRef, useState } from 'react';
import { Download, Loader2, Paperclip, X } from 'lucide-react';
import { reviewService } from '../../services/reviewService';
import type { FeedbackComment } from '../../types/stem';
import { ATTACHMENT_EXTENSIONS, fileExtension, formatBytes, saveFile, uploadProblem } from '../../utils/fileInfo';

const KIND: Record<string, string> = { '.docx': 'Word', '.pdf': 'PDF', '.png': 'Ảnh PNG', '.jpg': 'Ảnh JPG', '.jpeg': 'Ảnh JPG' };
const describe = (name: string, size: number) => [KIND[fileExtension(name)], formatBytes(size)].filter(Boolean).join(' · ');

/** The file sent with a comment: name, kind and size first, then the download. */
export function CommentAttachment({ comment }: { comment: FeedbackComment }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const file = comment.attachment;
  if (!file) return null;

  const open = async () => {
    setLoading(true);
    setError('');
    try {
      saveFile(await reviewService.getAttachment(comment.id), file.name);
    } catch (err: any) {
      setError(err?.message || 'Chưa tải được tệp. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-[13px]">
      <button type="button" disabled={loading} onClick={() => void open()} aria-label={`Tải tệp ${file.name}`}
        className="flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left hover:bg-slate-100 disabled:opacity-60">
        <Paperclip aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-slate-800">{file.name}</span>
          <span className="block text-slate-500">{describe(file.name, file.size)}</span>
        </span>
        {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" /> : <Download aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-700" />}
      </button>
      {error && <p role="alert" className="mt-1 text-rose-700">{error}</p>}
    </div>
  );
}

interface AttachmentPickerProps {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

/** Says what may be attached before anything is chosen, and refuses the rest on the spot. */
export function AttachmentPicker({ file, onChange, disabled = false }: AttachmentPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const [problem, setProblem] = useState('');

  const choose = (chosen: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!chosen) return;
    const reason = uploadProblem(chosen, ATTACHMENT_EXTENSIONS);
    setProblem(reason ?? '');
    if (!reason) onChange(chosen);
  };

  return (
    <div className="space-y-1 text-[13px]">
      <input ref={input} type="file" hidden data-testid="attachment-input" accept={ATTACHMENT_EXTENSIONS.join(',')}
        onChange={(e) => choose(e.target.files?.[0])} />
      {file ? (
        <p className="flex items-center gap-2 text-slate-700">
          <Paperclip aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="min-w-0 truncate"><span className="font-semibold">{file.name}</span> · {describe(file.name, file.size)}</span>
          <button type="button" disabled={disabled} onClick={() => onChange(null)} aria-label="Bỏ tệp đính kèm"
            className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-200 disabled:opacity-50"><X className="h-4 w-4" /></button>
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2">
          <button type="button" disabled={disabled} onClick={() => input.current?.click()} aria-describedby={hint}
            className="flex items-center gap-1 font-semibold text-brand-700 hover:underline disabled:opacity-50">
            <Paperclip aria-hidden="true" className="h-4 w-4" /> Đính kèm tệp
          </button>
          <span id={hint} className="text-slate-500">.docx, .pdf, .png, .jpg; tối đa 10 MB</span>
        </p>
      )}
      {problem && <p role="alert" className="text-rose-700">{problem}</p>}
    </div>
  );
}
