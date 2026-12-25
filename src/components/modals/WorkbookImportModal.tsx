import { useEffect, useId, useRef, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { MAX_WORKBOOK_BYTES, WORKBOOK_EXTENSIONS, workbookService, type WorkbookImport } from '../../services/workbookService';
import { formatBytes, formatDuration, saveFile, uploadProblem } from '../../utils/fileInfo';
import { findingMessage } from '../stem/stemLabels';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Loading, Spinner } from '../ui/States';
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

  const download = () => run('template', 'Không tải được tệp mẫu. Hãy thử lại.', async () => {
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
    void run('preview', 'Không đọc được tệp. Hãy thử lại.', async () => {
      // Kept in memory: saving again in Excel must not change what was previewed.
      const copy = new File([await chosen.arrayBuffer()], chosen.name, { type: chosen.type });
      if (!open.current) return;
      setFile(copy);
      await onBeforeRead();
      const result = await workbookService.preview(projectId, copy);
      if (open.current) setPreview(result);
    });
  };

  const apply = () => run('apply', 'Không áp dụng được tệp. Hãy thử lại.', async () => {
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
    <Dialog title="Nhập kịch bản từ Excel" icon={FileSpreadsheet} size="xl" onClose={onClose} closeLabel="Đóng nhập từ Excel" busy={busy === 'apply'} bodyClassName="space-y-5"
      footer={<>
        {(!preview || preview.errors.length > 0) && <p className="mr-auto text-[13px] text-slate-600">{preview ? 'Cần sửa các lỗi trong tệp trước.' : 'Cần chọn tệp đã điền.'}</p>}
        <button type="button" onClick={onClose} className="btn btn-secondary">Hủy</button>
        <button type="button" disabled={busy !== '' || !preview || preview.errors.length > 0 || Boolean(same)} onClick={() => void apply()} className="btn btn-primary">
          {busy === 'apply' && <Spinner />} {busy === 'apply' ? 'Đang áp dụng…' : 'Áp dụng vào dự án'}
        </button>
      </>}>
          <section className="space-y-2">
            <h3 className="heading-section">1. Tải tệp mẫu</h3>
            <p>Tệp có hai sheet “Phân cảnh” và “Hồ sơ STEM”, điền sẵn nội dung đang có trên web cùng lớp, môn và yêu cầu cần đạt của dự án.</p>
            <button type="button" disabled={busy !== ''} onClick={() => void download()} className="btn btn-secondary">
              {busy === 'template' ? <Spinner /> : <Download aria-hidden="true" className="h-4 w-4" />} Tải tệp mẫu (.xlsx)
            </button>
          </section>

          <section className="space-y-2">
            <h3 className="heading-section">2. Chọn tệp đã điền</h3>
            <input ref={input} type="file" hidden data-testid="workbook-input" accept={WORKBOOK_EXTENSIONS.join(',')} onChange={(e) => choose(e.target.files?.[0])} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" disabled={busy !== ''} onClick={() => input.current?.click()} aria-describedby={hint} className="btn btn-secondary">
                <FileSpreadsheet aria-hidden="true" className="h-4 w-4" /> {file ? 'Chọn tệp khác' : 'Chọn tệp'}
              </button>
              <span id={hint} className="text-slate-600">
                {file ? <><b className="text-slate-800">{file.name}</b> · Excel · {formatBytes(file.size)}</> : `Chỉ nhận .xlsx, tối đa ${MAX_WORKBOOK_BYTES / (1024 * 1024)} MB`}
              </span>
            </div>
            {busy === 'preview' && <Loading what="nội dung tệp" className="py-3" />}
          </section>

          {error && <Notice tone="error">{error}</Notice>}

          {preview && <section aria-label="Xem trước thay đổi" className="space-y-3">
            <h3 className="heading-section">3. Xem trước</h3>
            {preview.errors.length > 0 && (
              <Notice tone="error" title="Chưa áp dụng được, dự án vẫn giữ nguyên. Hãy sửa các chỗ sau trong Excel, lưu lại rồi chọn lại tệp:">
                <ul className="mt-1 list-disc pl-5">{preview.errors.map((text, i) => <li key={i}>{text}</li>)}</ul>
              </Notice>
            )}
            {preview.warnings.length > 0 && (
              <Notice tone="warn"><ul aria-label="Lưu ý" className="list-disc pl-4">{preview.warnings.map((text, i) => <li key={i}>{text}</li>)}</ul></Notice>
            )}
            {same && <p>Nội dung trong tệp giống hệt nội dung trên web, không có gì để áp dụng.</p>}
            {preview.sceneChanges.length > 0 && <>
              <h4 className="font-semibold text-slate-900">
                Phân cảnh: sau khi áp dụng có {preview.sceneCount} cảnh{preview.totalDurationSeconds != null && `, dài ${formatDuration(preview.totalDurationSeconds)}`}
              </h4>
              <ol className="space-y-3">{preview.sceneChanges.map((c) => <SceneCard key={(c.after ?? c.before)!.id} change={c} />)}</ol>
            </>}
            {preview.briefChanges.length > 0 && <>
              <h4 className="font-semibold text-slate-900">Hồ sơ STEM</h4>
              <div className="rounded-lg border border-slate-200 px-3 pb-1">
                {preview.briefChanges.map((c) => <FieldRow key={c.label} change={{
                  label: c.label,
                  before: c.before === null ? undefined : { label: c.label, text: c.before },
                  after: c.after === null ? undefined : { label: c.label, text: c.after },
                }} />)}
              </div>
            </>}
            {preview.errors.length === 0 && preview.stemMissing.length > 0 && (
              <Notice tone="warn" title="Vẫn áp dụng được, nhưng hồ sơ STEM còn thiếu trước khi gửi duyệt:">
                <ul className="mt-1 list-disc pl-5">{missing.map((text) => <li key={text}>{text}</li>)}</ul>
              </Notice>
            )}
          </section>}
    </Dialog>
  );
}
