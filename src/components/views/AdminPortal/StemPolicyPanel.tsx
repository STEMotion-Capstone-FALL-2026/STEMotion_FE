import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../../../services/apiClient';
import {
  workspaceService,
  WORKSPACE_STATUS_LABELS,
  type WorkspaceSummary,
} from '../../../services/workspaceService';
import { StemWorkspaceSettings } from '../../stem/StemWorkspaceSettings';
import { notifyError, notifySuccess, notifyWarn } from '../../../lib/toast';
import { Plus } from 'lucide-react';
import { Chevron } from '../../ui/Chevron';
import { Dialog } from '../../ui/Dialog';
import { Disclosure } from '../../ui/Disclosure';
import { Select } from '../../ui/Select';
import { Empty } from '../../ui/States';

interface CatalogEntry {
  id: string;
  kind: string;
  logicalKey: string;
  version: number;
  status: string;
  verificationStatus: string;
  data?: any;
}

/** What an entry is called on screen; its key is only for the import files. */
const entryName = (e: CatalogEntry): string => {
  const d = e.data ?? {};
  if (e.kind === 'OUTCOME') return [d.code, d.text].filter(Boolean).join(' · ') || e.logicalKey;
  return [d.docNumber, d.title || d.name].filter(Boolean).join(' · ') || e.logicalKey;
};
const ENTRY_STATUS: Record<string, string> = { DRAFT: 'Bản nháp', ACTIVE: 'Đang dùng', PUBLISHED: 'Đang dùng', RETIRED: 'Ngừng dùng', ARCHIVED: 'Ngừng dùng' };
const VERIFICATION: Record<string, { label: string; look: string }> = {
  UNVERIFIED: { label: 'Chưa xác minh', look: 'badge badge-warn' },
  VERIFIED: { label: 'Đã xác minh', look: 'badge badge-success' },
};

const KINDS: { value: string; label: string }[] = [
  { value: 'POLICY', label: 'Hướng dẫn STEM' },
  { value: 'RUBRIC', label: 'Bảng chấm STEM' },
  { value: 'PROFILE', label: 'Hồ sơ cấp học' },
  { value: 'OUTCOME', label: 'Yêu cầu cần đạt' },
  { value: 'SOURCE_EDITION', label: 'Văn bản nguồn' },
  { value: 'TOPIC_VERSION', label: 'Chủ đề' },
];

const GRADE_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: `GRADE_${i + 1}`,
  label: `Lớp ${i + 1}`,
}));

/**
 * CT GDPT 2018 valid subject options per grade level:
 * - Grades 1–3: Toán, Tự nhiên và Xã hội, Tin học và Công nghệ
 * - Grades 4–5: Toán, Khoa học, Tin học và Công nghệ
 * - Grades 6–9: Khoa học tự nhiên, Toán học, Tin học, Công nghệ
 * - Grades 10–12: Vật lí, Hóa học, Sinh học, Toán học, Tin học, Công nghệ
 */
function getSubjectOptionsForGradeKey(gradeKey: string): { value: string; label: string }[] {
  const match = /^GRADE_(\d{1,2})$/.exec(gradeKey);
  const grade = match ? Number(match[1]) : 4;
  if (grade >= 1 && grade <= 3) {
    return [
      { value: 'NatureAndSociety', label: 'Tự nhiên và Xã hội (lớp 1–3)' },
      { value: 'Math', label: 'Toán' },
      { value: 'ComputerScience', label: 'Tin học và Công nghệ' },
    ];
  }
  if (grade >= 4 && grade <= 5) {
    return [
      { value: 'Science', label: 'Khoa học (lớp 4–5)' },
      { value: 'Math', label: 'Toán' },
      { value: 'ComputerScience', label: 'Tin học và Công nghệ' },
    ];
  }
  if (grade >= 6 && grade <= 9) {
    return [
      { value: 'Physics', label: 'Khoa học tự nhiên (THCS)' },
      { value: 'Math', label: 'Toán học' },
      { value: 'ComputerScience', label: 'Tin học' },
      { value: 'Technology', label: 'Công nghệ' },
    ];
  }
  return [
    { value: 'Physics', label: 'Vật lí' },
    { value: 'Chemistry', label: 'Hóa học' },
    { value: 'Biology', label: 'Sinh học' },
    { value: 'Math', label: 'Toán học' },
    { value: 'ComputerScience', label: 'Tin học' },
    { value: 'Technology', label: 'Công nghệ' },
  ];
}

function slugifyKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * UC-63: the Admin imports a STEM catalogue pack, adds individual outcomes directly on the web,
 * or uploads a JSON pack file. Entries stay DRAFT/UNVERIFIED until verified (FR-62).
 */
export const StemPolicyPanel: React.FC = () => {
  const [kind, setKind] = useState('POLICY');
  const [entries, setEntries] = useState<CatalogEntry[]>([]);
  const [profiles, setProfiles] = useState<CatalogEntry[]>([]);
  const [sources, setSources] = useState<CatalogEntry[]>([]);
  const [pack, setPack] = useState('stem-demo-pack.v1');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');

  // Direct Outcome creation form state
  const [showAddOutcome, setShowAddOutcome] = useState(false);
  const [outcomeForm, setOutcomeForm] = useState({
    gradeKey: 'GRADE_4',
    subjectKey: 'Science',
    code: '',
    logicalKey: '',
    versionNo: 1,
    parentId: '',
    sourceId: '',
    text: '',
    summary: '',
    section: '',
    page: '',
  });

  const load = useCallback(async () => {
    try {
      setEntries(await apiClient.get<CatalogEntry[]>(`/stem/catalog?kind=${encodeURIComponent(kind)}&page=0&size=100`));
    } catch (e) {
      setEntries([]);
      notifyError(e, 'Không tải được danh mục STEM. STEM có thể đang tắt trên máy chủ.');
    }
  }, [kind]);

  const loadReferenceLists = useCallback(async () => {
    try {
      const [profs, srcs] = await Promise.all([
        apiClient.get<CatalogEntry[]>('/stem/catalog?kind=PROFILE&page=0&size=100'),
        apiClient.get<CatalogEntry[]>('/stem/catalog?kind=SOURCE_EDITION&page=0&size=100'),
      ]);
      setProfiles(Array.isArray(profs) ? profs : []);
      setSources(Array.isArray(srcs) ? srcs : []);
    } catch {
      // Optional reference lists; keep empty if STEM is disabled
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadReferenceLists(); }, [loadReferenceLists]);
  useEffect(() => {
    let active = true;
    const loadWorkspaces = async () => {
      try {
        const list = await workspaceService.getAllWorkspaces();
        if (!active) return;
        setWorkspaces(list);
        setSelectedWorkspaceId((prev) => {
          if (prev && list.some((w) => w.id === prev)) return prev;
          const cached = workspaceService.getCachedWorkspaceId();
          if (cached && list.some((w) => w.id === cached)) return cached;
          return list[0]?.id ?? '';
        });
      } catch (err) {
        if (!active) return;
        setWorkspaces([]);
        notifyError(err, 'Không tải được danh sách không gian làm việc. Hãy tải lại trang.');
      }
    };
    void loadWorkspaces();
    return () => {
      active = false;
    };
  }, []);

  const importPack = async () => {
    if (busy || !pack.trim()) return;
    setBusy(true);
    try {
      const key = `admin-import-${Date.now()}`;
      const result = await apiClient.post<{ created: number; skipped: number }>('/stem/catalog/import', {
        pack: pack.trim(),
        idempotencyKey: key,
      });
      notifySuccess(`Đã nhập gói: ${result.created} mục mới, ${result.skipped} mục đã có.`);
      await Promise.all([load(), loadReferenceLists()]);
    } catch (e) {
      notifyError(e, 'Không nhập được gói danh mục. Hãy kiểm tra mã gói.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : parsed?.items;
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Tệp JSON phải có danh sách "items" hợp lệ.');
      }
      const result = await apiClient.post<{ created: number; skipped: number }>('/stem/catalog/import', {
        schemaVersion: 'stem.v1',
        idempotencyKey: `admin-file-${Date.now()}`,
        items,
      });
      notifySuccess(`Đã nhập tệp "${file.name}": ${result.created} mục mới, ${result.skipped} mục đã có.`);
      await Promise.all([load(), loadReferenceLists()]);
    } catch (err) {
      notifyError(err, 'Không đọc được tệp JSON.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const code = outcomeForm.code.trim();
    const text = outcomeForm.text.trim();
    if (!code || !text) {
      notifyWarn('Hãy nhập mã và nội dung yêu cầu cần đạt.');
      return;
    }
    const resolvedKey =
      slugifyKey(outcomeForm.logicalKey) ||
      slugifyKey(`stem-outcome-${outcomeForm.gradeKey}-${outcomeForm.subjectKey}-${code}`);
    if (!resolvedKey) {
      notifyWarn('Mã chỉ dùng chữ không dấu, số và dấu gạch ngang.');
      return;
    }

    setBusy(true);
    try {
      const selectedSource = sources.find((s) => s.id === outcomeForm.sourceId);
      const pageNum = outcomeForm.page.trim() ? Number(outcomeForm.page) : undefined;
      const item: Record<string, unknown> = {
        kind: 'OUTCOME',
        logicalKey: resolvedKey,
        versionNo: Math.max(1, Number(outcomeForm.versionNo) || 1),
        status: 'DRAFT',
        ...(outcomeForm.parentId ? { parentId: outcomeForm.parentId } : {}),
        ...(outcomeForm.sourceId ? { sourceId: outcomeForm.sourceId } : {}),
        data: {
          subjectKey: outcomeForm.subjectKey,
          gradeKey: outcomeForm.gradeKey,
          code,
          text,
          summary: outcomeForm.summary.trim() || null,
          verificationStatus: 'UNVERIFIED',
          ...(outcomeForm.section.trim() || Number.isFinite(pageNum)
            ? {
                locator: {
                  ...(selectedSource ? { sourceLogicalKey: selectedSource.logicalKey } : {}),
                  ...(outcomeForm.section.trim() ? { section: outcomeForm.section.trim() } : {}),
                  ...(Number.isFinite(pageNum) ? { page: pageNum } : {}),
                },
              }
            : {}),
        },
      };

      const result = await apiClient.post<{ created: number; skipped: number }>('/stem/catalog/import', {
        schemaVersion: 'stem.v1',
        idempotencyKey: `admin-outcome-${Date.now()}`,
        items: [item],
      });
      notifySuccess(
        result.created > 0
          ? `Đã thêm yêu cầu cần đạt "${code}".`
          : `Yêu cầu cần đạt "${code}" đã có sẵn, không có gì thay đổi.`
      );
      setOutcomeForm((prev) => ({
        ...prev,
        code: '',
        logicalKey: '',
        text: '',
        summary: '',
        section: '',
        page: '',
      }));
      setShowAddOutcome(false);
      if (kind !== 'OUTCOME') setKind('OUTCOME');
      else await load();
    } catch (err) {
      notifyError(err, 'Không thêm được yêu cầu cần đạt. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) ?? null;

  const set = (patch: Partial<typeof outcomeForm>) => setOutcomeForm((f) => ({ ...f, ...patch }));

  return (
    <div className="space-y-4 text-sm text-slate-800">
      <section className="card space-y-3" aria-labelledby="stem-mode-title">
        <div>
          <h2 id="stem-mode-title" className="heading-section">Mức kiểm tra hồ sơ STEM</h2>
          <p className="text-slate-600">Tắt, khuyến nghị hoặc bắt buộc, đặt riêng cho từng không gian làm việc.</p>
        </div>
        {workspaces.length === 0 ? <Empty title="Chưa có không gian làm việc nào." /> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="field-label !mb-0">Không gian làm việc</span>
              <Select aria-label="Không gian làm việc" value={selectedWorkspaceId} onChange={(e) => setSelectedWorkspaceId(e.target.value)} className="w-72">
                {workspaces.map((ws) => <option key={ws.id} value={ws.id} data-hint={ws.status !== 'ACTIVE' ? WORKSPACE_STATUS_LABELS[ws.status] : undefined}>{ws.name}</option>)}
              </Select>
              {selectedWorkspace && selectedWorkspace.status !== 'ACTIVE' && <span className="badge badge-warn">{WORKSPACE_STATUS_LABELS[selectedWorkspace.status]}, chỉ xem được</span>}
            </div>
            {selectedWorkspaceId && (
              <StemWorkspaceSettings
                key={selectedWorkspaceId}
                workspaceId={selectedWorkspaceId}
                canChange={!selectedWorkspace || selectedWorkspace.status === 'ACTIVE'}
              />
            )}
          </>
        )}
      </section>

      <section className="card space-y-4" aria-labelledby="stem-catalog-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="stem-catalog-title" className="heading-section">Danh mục STEM</h2>
            <p className="text-slate-600">Hướng dẫn, bảng chấm và yêu cầu cần đạt mà hồ sơ STEM dùng. Mục mới ở trạng thái chưa xác minh.</p>
          </div>
          <button type="button" onClick={() => setShowAddOutcome(true)} disabled={busy} className="btn btn-primary"><Plus aria-hidden="true" className="h-4 w-4" /> Thêm yêu cầu cần đạt</button>
        </div>

        <div className="tabs" role="tablist" aria-label="Loại mục">
          {KINDS.map((k) => <button key={k.value} type="button" role="tab" aria-selected={kind === k.value} onClick={() => setKind(k.value)} className="tab">{k.label}</button>)}
        </div>

        {entries.length === 0 ? <Empty title="Chưa có mục nào." /> : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>Tên</th><th>Phiên bản</th><th>Trạng thái</th><th>Xác minh</th><th className="text-right">Chi tiết</th></tr></thead>
              <tbody>
                {entries.map((e) => {
                  const verified = VERIFICATION[e.verificationStatus];
                  return (
                    <React.Fragment key={e.id}>
                      <tr>
                        <td className="min-w-64 font-medium text-slate-900">{entryName(e)}</td>
                        <td className="tabular-nums">{e.version}</td>
                        <td className="whitespace-nowrap">{ENTRY_STATUS[e.status] ?? e.status}</td>
                        <td><span className={verified?.look ?? 'badge badge-neutral'}>{verified?.label ?? e.verificationStatus}</span></td>
                        <td className="text-right"><button type="button" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)} className="btn btn-ghost btn-sm">{open === e.id ? 'Ẩn' : 'Xem'} <Chevron open={open === e.id} /></button></td>
                      </tr>
                      {open === e.id && (
                        <tr>
                          <td colSpan={5}>
                            <p className="mb-2 text-[13px] text-slate-600">Khóa dùng trong tệp nhập: <code className="font-mono">{e.logicalKey}</code></p>
                            <pre className="max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-[13px]">{JSON.stringify(e.data, null, 2)}</pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Disclosure summary="Nhập nhiều mục một lần" className="border-t border-slate-200 pt-4">
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block"><span className="field-label">Mã gói có sẵn trên máy chủ</span>
              <input value={pack} onChange={(e) => setPack(e.target.value)} className="field w-64" />
            </label>
            <button type="button" onClick={() => void importPack()} disabled={busy || !pack.trim()} className="btn btn-secondary">{busy ? 'Đang nhập…' : 'Nhập gói'}</button>
            <input ref={fileInputRef} type="file" accept=".json,application/json" aria-label="Chọn tệp JSON" onChange={(e) => void handleUploadJsonFile(e)} className="hidden" />
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={busy} className="btn btn-secondary">Nhập từ tệp JSON</button>
          </div>
        </Disclosure>
      </section>

      {showAddOutcome && (
        <Dialog title="Thêm yêu cầu cần đạt" size="lg" onClose={() => setShowAddOutcome(false)} busy={busy} onSubmit={(e) => void handleCreateOutcome(e)}
          footer={<>
            <button type="button" onClick={() => setShowAddOutcome(false)} className="btn btn-secondary">Hủy</button>
            <button type="submit" disabled={busy} className="btn btn-primary">{busy ? 'Đang lưu…' : 'Lưu vào danh mục'}</button>
          </>}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><span className="field-label">Lớp</span>
              <Select aria-label="Lớp" value={outcomeForm.gradeKey} onChange={(e) => {
                const nextGradeKey = e.target.value;
                const validSubjects = getSubjectOptionsForGradeKey(nextGradeKey);
                const keepSubject = validSubjects.some((s) => s.value === outcomeForm.subjectKey);
                set({
                  gradeKey: nextGradeKey,
                  ...(keepSubject ? {} : { subjectKey: validSubjects[0].value }),
                });
              }}>{GRADE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</Select></div>
            <div><span className="field-label">Môn học</span>
              <Select aria-label="Môn học" value={outcomeForm.subjectKey} onChange={(e) => set({ subjectKey: e.target.value })}>{getSubjectOptionsForGradeKey(outcomeForm.gradeKey).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select></div>
            <label className="block"><span className="field-label field-required">Mã</span>
              <input required value={outcomeForm.code} onChange={(e) => set({ code: e.target.value })} placeholder="Ví dụ: SCI4-WATER-01" className="field" /></label>
          </div>
          <label className="block"><span className="field-label field-required">Nội dung</span>
            <textarea required rows={3} value={outcomeForm.text} onChange={(e) => set({ text: e.target.value })} placeholder="Ví dụ: Vận dụng được kiến thức về tính chất của nước để giải quyết vấn đề lọc nước đơn giản." className="field" /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><span className="field-label">Hồ sơ cấp học</span>
              <Select aria-label="Hồ sơ cấp học" value={outcomeForm.parentId} onChange={(e) => set({ parentId: e.target.value })}>
                <option value="">Không gắn</option>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.data?.name || p.logicalKey}</option>)}
              </Select></div>
            <div><span className="field-label">Văn bản nguồn</span>
              <Select aria-label="Văn bản nguồn" value={outcomeForm.sourceId} onChange={(e) => set({ sourceId: e.target.value })}>
                <option value="">Không gắn</option>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.data?.docNumber ? `${s.data.docNumber} · ${s.data.title}` : s.logicalKey}</option>)}
              </Select></div>
            <label className="block"><span className="field-label">Mục hoặc chủ đề trong văn bản</span>
              <input value={outcomeForm.section} onChange={(e) => set({ section: e.target.value })} placeholder="Ví dụ: Chủ đề Năng lượng" className="field" /></label>
            <label className="block"><span className="field-label">Trang</span>
              <input type="number" min={1} value={outcomeForm.page} onChange={(e) => set({ page: e.target.value })} className="field" /></label>
          </div>
          <label className="block"><span className="field-label">Tóm tắt cho Writer</span>
            <input value={outcomeForm.summary} onChange={(e) => set({ summary: e.target.value })} className="field" /></label>
          <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
            <label className="block"><span className="field-label">Khóa</span>
              <input value={outcomeForm.logicalKey} onChange={(e) => set({ logicalKey: e.target.value })} className="field" /><span className="field-hint">Để trống, hệ thống tự đặt.</span></label>
            <label className="block"><span className="field-label">Phiên bản</span>
              <input type="number" min={1} value={outcomeForm.versionNo} onChange={(e) => set({ versionNo: Number(e.target.value) || 1 })} className="field" /></label>
          </div>
        </Dialog>
      )}
    </div>
  );
};
