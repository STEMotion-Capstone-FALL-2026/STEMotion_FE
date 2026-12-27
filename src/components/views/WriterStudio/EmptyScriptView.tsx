import type { AppToastType } from '../../../lib/toast';
import { useEffect, useState } from 'react';
import { ArrowLeft, FileSpreadsheet, Plus } from 'lucide-react';
import { Empty, Loading } from '../../ui/States';
import { Notice } from '../../ui/Notice';
import { ApiError } from '../../../services/apiClient';
import { collabService } from '../../../services/collabService';
import { LEASE_RENEW_MS } from '../../../hooks/useEditLease';
import { projectService } from '../../../services/projectService';
import { sceneSaveQueue } from '../../../services/sceneSaveQueue';
import type { STEMScript } from '../../../types/stem';
import { WorkbookImportModal } from '../../modals/WorkbookImportModal';

interface Props {
  script: STEMScript;
  loading: boolean;
  canWrite: boolean;
  onBack: () => void;
  onAddScene: () => void;
  onImported: (script: STEMScript) => void;
  showToast: (message: string, type?: AppToastType) => void;
}

/** A project without scenes: the Writer starts from an Excel file or from a first scene. */
export function EmptyScriptView({ script, loading, canWrite, onBack, onAddScene, onImported, showToast }: Props) {
  const [importing, setImporting] = useState(false);
  const [heldBy, setHeldBy] = useState<string | null>(null);
  const [leaseAttempt, setLeaseAttempt] = useState(0);

  useEffect(() => {
    setHeldBy(null);
    if (!canWrite || !script.id) return;
    let active = true;
    let mine = false;
    let timer: number | undefined;
    const id = script.id;
    const acquire = async () => {
      try {
        const lease = await collabService.acquireLease(id, 'script-draft');
        mine = Boolean(lease?.mine);
        if (active) setHeldBy(null);
      } catch (e) {
        if (active && e instanceof ApiError && e.code === 'EDIT_LEASE_HELD') {
          setHeldBy(e.details?.holderName || 'Một thành viên khác');
        }
      }
      if (active) timer = window.setTimeout(() => void acquire(), LEASE_RENEW_MS);
    };
    void acquire();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
      if (mine) void collabService.releaseLease(id, 'script-draft').catch(() => undefined);
    };
  }, [canWrite, script.id, leaseAttempt]);

  const writable = canWrite && !heldBy;

  const showImported = async () => {
    setImporting(false);
    try {
      onImported(await sceneSaveQueue.reloadDraft(script.id, (id) => projectService.getProjectById(id)));
      showToast('Đã nhập kịch bản từ Excel.', 'success');
    } catch {
      showToast('Đã nhập kịch bản từ Excel, nhưng chưa hiện được bản mới. Hãy tải lại trang.', 'warn');
    }
  };

  return (
    <main className="flex flex-1 flex-col bg-slate-50">
      {heldBy && (
        <Notice bar tone="info" title="Chỉ xem được." action={<button type="button" onClick={() => setLeaseAttempt((a) => a + 1)} className="btn btn-secondary btn-sm">Thử lại</button>}>
          {heldBy} đang chỉnh sửa kịch bản này. Bạn sửa được khi họ đóng trình soạn, chậm nhất 90 giây sau khi họ rời đi.
        </Notice>
      )}
      <div className="flex flex-1 items-center justify-center p-6">
        {loading ? <Loading what="kịch bản" /> : (
          <Empty title="Kịch bản chưa có phân cảnh" action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={onBack} className="btn btn-ghost"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Về kho kịch bản</button>
              {writable && <>
                <button type="button" onClick={() => setImporting(true)} className="btn btn-secondary"><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Nhập từ Excel</button>
                <button type="button" onClick={onAddScene} className="btn btn-primary"><Plus className="h-4 w-4" aria-hidden="true" /> Thêm phân cảnh</button>
              </>}
            </div>
          }>
            {writable
              ? 'Thêm từng cảnh ở đây, hoặc điền phân cảnh và hồ sơ STEM trong một tệp Excel rồi nhập vào.'
              : heldBy
                ? `${heldBy} đang soạn kịch bản này.`
                : 'Writer chưa soạn cảnh nào.'}
          </Empty>
        )}
      </div>
      {importing && writable && (
        <WorkbookImportModal
          projectId={script.id}
          title={script.title}
          onClose={() => setImporting(false)}
          onBeforeRead={() => sceneSaveQueue.flush(script.id)}
          onApplied={showImported}
        />
      )}
    </main>
  );
}
