import { useId, useRef, useState } from 'react';
import { Download, Paperclip, X } from 'lucide-react';
import { Spinner } from '../ui/States';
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
      setError(err?.message || 'Không tải được tệp. Hãy thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-[13px]">
      <button type="button" disabled={loading} onClick={() => void open()} aria-label={`Tải tệp ${file.name}`}
        className="card-link !inline-flex !w-auto max-w-full items-center gap-2 !px-3 !py-2 text-[13px]">
        <Paperclip aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-600" />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-slate-800">{file.name}</span>
          <span className="block text-slate-600">{describe(file.name, file.size)}</span>
        </span>
        {loading ? <Spinner /> : <Download aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-700" />}
      </button>
      {error && <p role="alert" className="field-error">{error}</p>}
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
          <Paperclip aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-600" />
          <span className="min-w-0 truncate"><span className="font-semibold">{file.name}</span> · {describe(file.name, file.size)}</span>
          <button type="button" disabled={disabled} onClick={() => onChange(null)} aria-label="Bỏ tệp đính kèm"
            className="btn btn-ghost btn-sm btn-icon shrink-0"><X className="h-4 w-4" /></button>
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2">
          <button type="button" disabled={disabled} onClick={() => input.current?.click()} aria-describedby={hint}
            className="btn btn-secondary btn-sm">
            <Paperclip aria-hidden="true" className="h-4 w-4" /> Đính kèm tệp
          </button>
          <span id={hint} className="text-slate-600">.docx, .pdf, .png, .jpg; tối đa 10 MB</span>
        </p>
      )}
      {problem && <p role="alert" className="field-error">{problem}</p>}
    </div>
  );
}
