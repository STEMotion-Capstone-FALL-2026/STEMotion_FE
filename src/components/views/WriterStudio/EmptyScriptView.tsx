import type { AppToastType } from '../../../lib/toast';
import { useState } from 'react';
import { ArrowLeft, FileSpreadsheet, Plus } from 'lucide-react';
import { Empty, Loading } from '../../ui/States';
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
    <main className="flex flex-1 bg-slate-50 items-center justify-center p-6">
      {loading ? <Loading what="kịch bản" /> : (
        <Empty title="Kịch bản chưa có phân cảnh" action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={onBack} className="btn btn-ghost"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Về kho kịch bản</button>
            {canWrite && <>
              <button type="button" onClick={() => setImporting(true)} className="btn btn-secondary"><FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Nhập từ Excel</button>
              <button type="button" onClick={onAddScene} className="btn btn-primary"><Plus className="h-4 w-4" aria-hidden="true" /> Thêm phân cảnh</button>
            </>}
          </div>
        }>
          {canWrite ? 'Thêm từng cảnh ở đây, hoặc điền phân cảnh và hồ sơ STEM trong một tệp Excel rồi nhập vào.' : 'Writer chưa soạn cảnh nào.'}
        </Empty>
      )}
      {importing && (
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
