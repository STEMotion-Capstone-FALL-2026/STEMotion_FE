import React, { useEffect, useId, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, X } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import { MAX_WORKBOOK_BYTES, WORKBOOK_EXTENSIONS, workbookService, type WorkbookImport } from '../../services/workbookService';
import { formatBytes, formatDuration, saveFile, uploadProblem } from '../../utils/fileInfo';
import { findingMessage } from '../stem/stemLabels';
import { FieldRow, SceneCard } from './SceneChanges';

interface Props {
  projectId: string;
  title: string;
  onClose: () => void;
  /** Saves what is still being typed, so the file is compared with everything on screen. */
  onBeforeRead: () => Promise<void>;
  onApplied: (result: WorkbookImport) => Promise<void>;
}

const fileName = (title: string) => `Kịch bản - ${title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'STEMotion'}.xlsx`;
const messageOf = (error: unknown, fallback: string) => (error as Error | undefined)?.message || fallback;

/** Fill in the script and the STEM brief in Excel: template, upload, a look at the changes, then apply. */
export function WorkbookImportModal({ projectId, title, onClose, onBeforeRead, onApplied }: Props) {
  const [busy, setBusy] = useState<'' | 'template' | 'preview' | 'apply'>('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<WorkbookImport | null>(null);
  const [error, setError] = useState('');
  const dialog = useDialog(true, 'Nhập kịch bản từ Excel', onClose, busy === 'apply');
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);

  const run = async (step: typeof busy, fallback: string, work: () => Promise<void>) => {
    setBusy(step);
    setError('');
    try {
      await work();
    } catch (err) {
      if (open.current) setError(messageOf(err, fallback));
    } finally {
      if (open.current) setBusy('');
    }
  };

  const download = () => run('template', 'Chưa tải được file mẫu. Vui lòng thử lại.', async () => {
    await onBeforeRead();
    saveFile(await workbookService.template(projectId), fileName(title));
  });

  const choose = (chosen: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!chosen) return;
    setPreview(null);
    setFile(null);
    const problem = uploadProblem(chosen, WORKBOOK_EXTENSIONS, MAX_WORKBOOK_BYTES);
    if (problem) { setError(problem); return; }
    void run('preview', 'Chưa đọc được tệp. Vui lòng thử lại.', async () => {
      // Kept in memory: saving again in Excel must not change what was previewed.
      const copy = new File([await chosen.arrayBuffer()], chosen.name, { type: chosen.type });
      if (!open.current) return;
      setFile(copy);
      await onBeforeRead();
      const result = await workbookService.preview(projectId, copy);
      if (open.current) setPreview(result);
    });
  };

  const apply = () => run('apply', 'Chưa áp dụng được tệp. Vui lòng thử lại.', async () => {
    if (!file || !preview) return;
    try {
      const result = await workbookService.apply(projectId, file, preview);
      await onApplied(result);
    } catch (err) {
      if ((err as { status?: number }).status !== 409) throw err;
      const fresh = await workbookService.preview(projectId, file);
      if (!open.current) return;
      setPreview(fresh);
      setError('Nội dung trên web vừa được sửa sau lần xem trước. Hãy xem lại các thay đổi bên dưới rồi áp dụng.');
    }
  });

  // One line per kind of gap: three unfinished tasks are one thing to go and finish.
  const missing = [...new Set(preview?.stemMissing.map((f) => (f.ruleId === 'TECH-BRIEF' ? 'Dự án chưa có hồ sơ STEM.' : findingMessage(f))))];
  const same = preview && preview.errors.length === 0 && preview.sceneChanges.length === 0 && preview.briefChanges.length === 0;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 p-4 flex items-center justify-center">
      <div ref={dialog} className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col text-[15px] text-slate-800">
        <div className="flex justify-between items-center gap-3 px-5 pt-5 pb-3">
          <h2 className="font-bold text-lg text-slate-900">Nhập kịch bản từ Excel</h2>
          <button type="button" aria-label="Đóng nhập từ Excel" disabled={busy === 'apply'} onClick={onClose}><X /></button>
        </div>

        <div className="overflow-y-auto px-5 pb-4 space-y-4">
          <section className="space-y-2">
            <h3 className="font-bold text-slate-900">1. Tải file mẫu</h3>
            <p>File có hai sheet “Phân cảnh” và “Hồ sơ STEM”, điền sẵn nội dung đang có trên web cùng lớp, môn và yêu cầu cần đạt của dự án.</p>
            <button type="button" disabled={busy !== ''} onClick={() => void download()}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
              {busy === 'template' ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Download aria-hidden="true" className="h-4 w-4 text-brand-700" />}
              Tải file mẫu (.xlsx)
            </button>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900">2. Chọn file đã điền</h3>
            <input ref={input} type="file" hidden data-testid="workbook-input" accept={WORKBOOK_EXTENSIONS.join(',')} onChange={(e) => choose(e.target.files?.[0])} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" disabled={busy !== ''} onClick={() => input.current?.click()} aria-describedby={hint}
                className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
                <FileSpreadsheet aria-hidden="true" className="h-4 w-4 text-brand-700" /> {file ? 'Chọn file khác' : 'Chọn file'}
              </button>
              <span id={hint} className="text-slate-600">
                {file ? <><b className="text-slate-800">{file.name}</b> · Excel · {formatBytes(file.size)}</> : `Chỉ nhận .xlsx, tối đa ${MAX_WORKBOOK_BYTES / (1024 * 1024)} MB`}
              </span>
            </div>
            {busy === 'preview' && <p role="status">Đang đọc và kiểm tra tệp…</p>}
          </section>

          {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900">{error}</p>}

          {preview && <section aria-label="Xem trước thay đổi" className="space-y-3">
            <h3 className="font-bold text-slate-900">3. Xem trước</h3>
            {preview.errors.length > 0 && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900">
                <p className="font-bold">Chưa áp dụng được, dự án vẫn giữ nguyên. Hãy sửa các chỗ sau trong Excel, lưu lại rồi chọn lại file:</p>
                <ul className="mt-1 list-disc pl-5">{preview.errors.map((text, i) => <li key={i}>{text}</li>)}</ul>
              </div>
            )}
            {preview.warnings.length > 0 && (
              <ul aria-label="Lưu ý" className="rounded-lg border border-amber-200 bg-amber-50 p-3 pl-8 list-disc text-amber-950">
                {preview.warnings.map((text, i) => <li key={i}>{text}</li>)}
              </ul>
            )}
            {same && <p>Nội dung trong file giống hệt nội dung trên web, không có gì để áp dụng.</p>}
            {preview.sceneChanges.length > 0 && <>
              <h4 className="font-bold text-slate-900">
                Phân cảnh: sau khi áp dụng có {preview.sceneCount} cảnh{preview.totalDurationSeconds != null && `, dài ${formatDuration(preview.totalDurationSeconds)}`}
              </h4>
              <ol className="space-y-3">{preview.sceneChanges.map((c) => <SceneCard key={(c.after ?? c.before)!.id} change={c} />)}</ol>
            </>}
            {preview.briefChanges.length > 0 && <>
              <h4 className="font-bold text-slate-900">Hồ sơ STEM</h4>
              <div className="rounded-lg border border-slate-200 px-3 pb-1">
                {preview.briefChanges.map((c) => <FieldRow key={c.label} change={{
                  label: c.label,
                  before: c.before === null ? undefined : { label: c.label, text: c.before },
                  after: c.after === null ? undefined : { label: c.label, text: c.after },
                }} />)}
              </div>
            </>}
            {preview.errors.length === 0 && preview.stemMissing.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
                <p className="font-bold">Vẫn áp dụng được, nhưng hồ sơ STEM còn thiếu trước khi gửi duyệt:</p>
                <ul className="mt-1 list-disc pl-5">
                  {missing.map((text) => <li key={text}>{text}</li>)}
                </ul>
              </div>
            )}
          </section>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" disabled={busy === 'apply'} onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-50 disabled:opacity-50">Đóng</button>
          <button type="button" disabled={busy !== '' || !preview || preview.errors.length > 0 || Boolean(same)} onClick={() => void apply()}
            className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === 'apply' && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {busy === 'apply' ? 'Đang áp dụng…' : 'Áp dụng vào dự án'}
          </button>
        </div>
      </div>
    </div>
  );
}
