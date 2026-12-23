import React, { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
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
  showToast: (message: string, type?: 'success' | 'warn' | 'info') => void;
}

/** A project without scenes: the Writer starts from an Excel file or from a first scene. */
export function EmptyScriptView({ script, loading, canWrite, onBack, onAddScene, onImported, showToast }: Props) {
  const [importing, setImporting] = useState(false);

  const showImported = async () => {
    setImporting(false);
    try {
      onImported(await sceneSaveQueue.reloadDraft(script.id, (id) => projectService.getProjectById(id)));
      showToast('Đã áp dụng nội dung từ Excel vào kịch bản.', 'success');
    } catch {
      showToast('Đã áp dụng nội dung từ Excel, nhưng chưa hiện được bản mới. Hãy tải lại trang.', 'warn');
    }
  };

  return (
    <main className="flex-1 bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-800">
          {loading ? 'Đang tải kịch bản...' : 'Kịch bản chưa có phân cảnh'}
        </h2>
        <p className="text-[13px] text-slate-600">
          {loading ? 'Đang lấy dữ liệu từ máy chủ.'
            : canWrite ? 'Điền phân cảnh và hồ sơ STEM trong một file Excel rồi nhập vào, hoặc thêm từng cảnh ở đây.'
            : 'Kịch bản này chưa có nội dung.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[13px] font-semibold">
          <button type="button" onClick={onBack} className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg cursor-pointer">
            ← Về kho kịch bản
          </button>
          {!loading && canWrite && (
            <>
              <button type="button" onClick={onAddScene} className="px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-lg cursor-pointer">
                + Thêm phân cảnh
              </button>
              <button type="button" onClick={() => setImporting(true)} className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg cursor-pointer">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                Nhập từ Excel
              </button>
            </>
          )}
        </div>
      </div>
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
