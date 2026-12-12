import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../../../services/apiClient';
import {
  workspaceService,
  WORKSPACE_STATUS_LABELS,
  type WorkspaceSummary,
} from '../../../services/workspaceService';
import { StemWorkspaceSettings } from '../../stem/StemWorkspaceSettings';
import { notifyError, notifySuccess } from '../../../lib/toast';

interface CatalogEntry {
  id: string;
  kind: string;
  logicalKey: string;
  version: number;
  status: string;
  verificationStatus: string;
  data?: any;
}

const KINDS: { value: string; label: string }[] = [
  { value: 'POLICY', label: 'Chính sách' },
  { value: 'RUBRIC', label: 'Rubric' },
  { value: 'PROFILE', label: 'Hồ sơ cấp học' },
  { value: 'OUTCOME', label: 'YCCĐ' },
  { value: 'SOURCE_EDITION', label: 'Văn bản nguồn' },
  { value: 'TOPIC_VERSION', label: 'Chủ đề' },
];

const GRADE_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: `GRADE_${i + 1}`,
  label: `Lớp ${i + 1}`,
}));

const SUBJECT_KEY_OPTIONS = [
  { value: 'Math', label: 'Toán học' },
  { value: 'NatureAndSociety', label: 'Tự nhiên & Xã hội (Lớp 1–3)' },
  { value: 'Science', label: 'Khoa học (Lớp 4–5 / KHTN)' },
  { value: 'Physics', label: 'Vật lí' },
  { value: 'Chemistry', label: 'Hóa học' },
  { value: 'Biology', label: 'Sinh học' },
  { value: 'ComputerScience', label: 'Tin học' },
  { value: 'Technology', label: 'Công nghệ' },
];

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
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);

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
      notifyError(e, 'Không tải được danh mục STEM (STEM có thể đang tắt)');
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
        notifyError(err, 'Không tải được danh sách nhóm làm việc.');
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
      setCatalogRefreshKey((k) => k + 1);
      await Promise.all([load(), loadReferenceLists()]);
    } catch (e) {
      notifyError(e, 'Không nhập được gói danh mục');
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
        throw new Error('File JSON phải chứa mảng "items" hợp lệ.');
      }
      const result = await apiClient.post<{ created: number; skipped: number }>('/stem/catalog/import', {
        schemaVersion: 'stem.v1',
        idempotencyKey: `admin-file-${Date.now()}`,
        items,
      });
      notifySuccess(`Đã nhập từ file ${file.name}: ${result.created} mục mới, ${result.skipped} mục đã có.`);
      setCatalogRefreshKey((k) => k + 1);
      await Promise.all([load(), loadReferenceLists()]);
    } catch (err) {
      notifyError(err, 'Không đọc hoặc nhập được file JSON.');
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
      notifyError('Vui lòng nhập đầy đủ Mã YCCĐ và Nội dung YCCĐ.');
      return;
    }
    const resolvedKey =
      slugifyKey(outcomeForm.logicalKey) ||
      slugifyKey(`stem-outcome-${outcomeForm.gradeKey}-${outcomeForm.subjectKey}-${code}`);
    if (!resolvedKey) {
      notifyError('Khóa định danh (logicalKey) không hợp lệ.');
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
          ? `Đã thêm YCCĐ "${code}" (${resolvedKey} v${item.versionNo}) vào danh mục (DRAFT/UNVERIFIED).`
          : `YCCĐ "${resolvedKey} v${item.versionNo}" đã tồn tại và không có thay đổi.`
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
      notifyError(err, 'Không thêm được YCCĐ mới.');
    } finally {
      setBusy(false);
    }
  };

  const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) ?? null;

  return (
    <div className="space-y-4">
      {/* Workspace-level STEM Policy Assignment & Mode Configuration */}
      <section
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 text-[13px]"
        aria-label="Cấu hình chính sách STEM theo nhóm"
      >
        <div>
          <h3 className="font-extrabold text-[15px] text-slate-900">
            Cấu hình chế độ &amp; chính sách STEM theo nhóm (Workspace)
          </h3>
          <p className="text-slate-600 mt-0.5">
            Chọn một nhóm làm việc để bật chế độ kiểm định (OFF / ADVISORY / STRICT) và gán các bộ Chính sách STEM mà Writer trong nhóm đó được phép chọn.
          </p>
        </div>

        {workspaces.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 font-bold text-slate-700">
                <span>Nhóm làm việc:</span>
                <select
                  aria-label="Chọn nhóm làm việc cấu hình STEM"
                  value={selectedWorkspaceId}
                  onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 bg-white font-semibold text-slate-800 min-w-[240px]"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({ws.id.slice(0, 6)})
                      {ws.status !== 'ACTIVE' ? ` — ${WORKSPACE_STATUS_LABELS[ws.status]}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              {selectedWorkspace && selectedWorkspace.status !== 'ACTIVE' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold text-[13px]">
                  {WORKSPACE_STATUS_LABELS[selectedWorkspace.status]} (chỉ đọc)
                </span>
              )}
            </div>

            {selectedWorkspaceId && (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <StemWorkspaceSettings
                  key={selectedWorkspaceId}
                  workspaceId={selectedWorkspaceId}
                  defaultOpen
                  refreshKey={catalogRefreshKey}
                />
              </div>
            )}
          </div>
        ) : (
          <p className="text-slate-500">Chưa có nhóm làm việc nào để cấu hình chính sách STEM.</p>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 text-[13px]" aria-label="Chính sách STEM">
      <div>
        <h3 className="font-extrabold text-[15px] text-slate-900">Chính sách và danh mục STEM</h3>
        <p className="text-slate-600">
          Nhập gói danh mục có sẵn, tải file JSON từ máy, hoặc thêm trực tiếp YCCĐ mới trên web. Mục mới ở trạng thái DRAFT/UNVERIFIED cho đến khi được xác minh.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1">
          <span className="font-bold text-slate-700 block">Gói danh mục</span>
          <input
            value={pack}
            onChange={(e) => setPack(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 w-60"
          />
        </label>
        <button
          type="button"
          onClick={() => void importPack()}
          disabled={busy || !pack.trim()}
          className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-50"
        >
          {busy ? 'Đang xử lý…' : 'Nhập gói'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Chọn file JSON gói danh mục"
          onChange={(e) => void handleUploadJsonFile(e)}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
          className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold border border-slate-300 disabled:opacity-50"
        >
          Tải file JSON
        </button>

        <button
          type="button"
          onClick={() => setShowAddOutcome((v) => !v)}
          disabled={busy}
          className="px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50"
        >
          {showAddOutcome ? 'Đóng form YCCĐ' : '+ Thêm YCCĐ mới'}
        </button>
      </div>

      {showAddOutcome && (
        <form onSubmit={(e) => void handleCreateOutcome(e)} className="p-4 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-brand-950 text-[13px]">Thêm Yêu cầu cần đạt (YCCĐ) trực tiếp</h4>
            <span className="text-[13px] text-brand-700">Lưu ở trạng thái DRAFT / UNVERIFIED</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Khối lớp</span>
              <select
                value={outcomeForm.gradeKey}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, gradeKey: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                {GRADE_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Môn học (GDPT 2018)</span>
              <select
                value={outcomeForm.subjectKey}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, subjectKey: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                {SUBJECT_KEY_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Mã YCCĐ *</span>
              <input
                required
                value={outcomeForm.code}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="VD: SCI4-WATER-01"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Hồ sơ cấp học (Profile)</span>
              <select
                value={outcomeForm.parentId}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, parentId: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="">— Không gắn (tùy chọn) —</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.data?.name || p.logicalKey}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Văn bản nguồn</span>
              <select
                value={outcomeForm.sourceId}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, sourceId: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              >
                <option value="">— Không gắn (tùy chọn) —</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.data?.docNumber ? `${s.data.docNumber} · ${s.data.title}` : s.logicalKey}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-1.5">
              <label className="col-span-2 space-y-1">
                <span className="font-bold text-slate-700 block">Khóa (tự sinh nếu trống)</span>
                <input
                  value={outcomeForm.logicalKey}
                  onChange={(e) => setOutcomeForm((f) => ({ ...f, logicalKey: e.target.value }))}
                  placeholder="stem-outcome-..."
                  className="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 block">Phiên bản</span>
                <input
                  type="number"
                  min={1}
                  value={outcomeForm.versionNo}
                  onChange={(e) => setOutcomeForm((f) => ({ ...f, versionNo: Number(e.target.value) || 1 }))}
                  className="w-full border border-slate-300 rounded-lg px-2 py-1.5 bg-white text-center"
                />
              </label>
            </div>
          </div>

          <label className="space-y-1 block">
            <span className="font-bold text-slate-700 block">Nội dung Yêu cầu cần đạt *</span>
            <textarea
              required
              rows={2}
              value={outcomeForm.text}
              onChange={(e) => setOutcomeForm((f) => ({ ...f, text: e.target.value }))}
              placeholder="VD: Vận dụng được kiến thức về tính chất của nước để giải quyết vấn đề lọc nước đơn giản."
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Tóm tắt ngắn (tùy chọn)</span>
              <input
                value={outcomeForm.summary}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Ghi chú tóm tắt cho Writer..."
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Mục / Chủ đề nguồn</span>
              <input
                value={outcomeForm.section}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, section: e.target.value }))}
                placeholder="VD: Chủ đề Năng lượng - Nhiệt"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Trang tài liệu</span>
              <input
                type="number"
                min={1}
                value={outcomeForm.page}
                onChange={(e) => setOutcomeForm((f) => ({ ...f, page: e.target.value }))}
                placeholder="VD: 11"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddOutcome(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50"
            >
              {busy ? 'Đang lưu…' : 'Lưu YCCĐ vào danh mục'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2" role="tablist">
        {KINDS.map((k) => (
          <button
            key={k.value}
            role="tab"
            aria-selected={kind === k.value}
            onClick={() => setKind(k.value)}
            className={`px-3 py-1.5 rounded-lg font-bold ${kind === k.value ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-slate-500">
              <th className="py-1">Khoá</th>
              <th>Phiên bản</th>
              <th>Trạng thái</th>
              <th>Xác minh</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <React.Fragment key={e.id}>
                <tr className="border-t border-slate-100">
                  <td className="py-1.5 font-mono">{e.logicalKey}</td>
                  <td>{e.version}</td>
                  <td>{e.status}</td>
                  <td>{e.verificationStatus}</td>
                  <td className="text-right">
                    <button onClick={() => setOpen(open === e.id ? null : e.id)} className="underline">
                      {open === e.id ? 'Ẩn' : 'Xem'}
                    </button>
                  </td>
                </tr>
                {open === e.id && (
                  <tr>
                    <td colSpan={5}>
                      <pre className="bg-slate-50 rounded p-2 overflow-x-auto max-h-64">
                        {JSON.stringify(e.data, null, 2)}
                      </pre>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="py-2 text-slate-500">Chưa có mục nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </section>
    </div>
  );
};
