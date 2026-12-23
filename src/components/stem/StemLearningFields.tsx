import { useEffect, useRef, useState } from 'react';
import type { CatalogVersionEntry, StemBrief, StudentTask } from '../../types/stem';
import { scriptService } from '../../services/scriptService';
import {
  formatSubjectByGrade,
  getStemBriefSubjectsForLevelAndGrade,
  inferEducationLevelFromGrade,
  parseGradeNumber,
  type EducationLevelCode,
} from '../../lib/stemCurriculum';
import {
  formatCatalogKeyVi,
  formatCatalogOptionLabel,
  formatEducationLevelVi,
  formatGradeKeyVi,
  modeLabel,
} from './stemLabels';
import { StemErrorNotice } from './StemErrorNotice';
import type { CurriculumOutcome } from '../../services/curriculumService';
import { CurriculumCard } from '../curriculum/CurriculumCard';

type Props = { brief: StemBrief; onChange: (brief: StemBrief) => void };
type LearningFieldsProps = Props & { catalog?: CatalogVersionEntry[]; hasCurriculum?: boolean };
const ReqStar = () => <span aria-hidden="true" className="text-rose-600 font-bold ml-0.5">*</span>;

function nextSequentialKey(existingKeys: string[], prefix: string): string {
  const used = new Set(existingKeys.map((k) => k.trim()));
  let n = 1;
  while (used.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

function formatOutcomeOptionLabel(id: string, catalog?: CatalogVersionEntry[], fallbackIdx?: number): string {
  const entry = catalog?.find((c) => c.id === id);
  if (!entry) {
    return typeof fallbackIdx === 'number'
      ? `YCCĐ #${fallbackIdx + 1} (${id.length > 12 ? `${id.slice(0, 8)}…` : id})`
      : id;
  }
  const statement =
    (typeof entry.data.statement === 'string' && entry.data.statement.trim()) ||
    (typeof entry.data.text === 'string' && entry.data.text.trim()) ||
    (typeof entry.data.title === 'string' && entry.data.title.trim()) ||
    (typeof entry.data.summary === 'string' && entry.data.summary.trim()) ||
    '';
  if (!statement) return `${entry.logicalKey} (v${entry.version})`;
  const shortStatement = statement.length > 90 ? `${statement.slice(0, 87)}…` : statement;
  return `${entry.logicalKey} — ${shortStatement}`;
}

const OBJECTIVE_FIELD_LABELS: Record<'key' | 'learnerAction' | 'observableEvidence', string> = {
  key: 'Mã mục tiêu (định danh ngắn)',
  learnerAction: 'Hành động học sinh',
  observableEvidence: 'Minh chứng quan sát được',
};

const taskTextFields: Array<[Exclude<keyof Omit<StudentTask, 'key'>, 'executionContextKey'>, string, string]> = [
  ['learnerAction', 'Hành động học sinh', 'VD: Quan sát mô phỏng và lắp/vẽ sơ đồ theo yêu cầu...'],
  ['teacherSupport', 'Hỗ trợ của giáo viên', 'VD: Giáo viên đặt câu hỏi gợi mở, hướng dẫn nhóm ghi bảng số liệu...'],
  ['materials', 'Vật liệu', 'VD: Phiếu học tập, dụng cụ đo, vật liệu tái chế...'],
  ['safety', 'An toàn nhiệm vụ', 'VD: Chỉ dùng nguồn pin ≤ 12V hoặc nước ấm < 50°C, có giáo viên giám sát...'],
  ['assessmentEvidence', 'Minh chứng đánh giá', 'VD: Phiếu kết quả, bản vẽ thiết kế hoặc bảng đo của nhóm...'],
];

const INPUT_CLASS =
  'mt-1 block w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white font-normal focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition-colors';

export function StemLearningFields({ brief: b, onChange, catalog: propCatalog, hasCurriculum = false }: LearningFieldsProps) {
  const [fetchedOutcomes, setFetchedOutcomes] = useState<CatalogVersionEntry[]>([]);
  useEffect(() => {
    if (propCatalog && propCatalog.length > 0) return;
    if (b.outcomeIds.length === 0 || fetchedOutcomes.length > 0) return;
    let active = true;
    scriptService
      .getCatalog('OUTCOME', 0, 100)
      .then((rows) => {
        if (active && Array.isArray(rows)) setFetchedOutcomes(rows);
      })
      .catch(() => {
        // Fallback silently to short ID label if catalog is unavailable
      });
    return () => {
      active = false;
    };
  }, [b.outcomeIds.length, propCatalog, fetchedOutcomes.length]);

  const catalog = propCatalog && propCatalog.length > 0 ? propCatalog : fetchedOutcomes;
  const declaredContexts = new Set<string>([
    ...(b.context.primary ? [b.context.primary.key] : []),
    ...b.context.secondary.map((s) => s.key),
  ]);
  const primaryContextKey = b.context.primary?.key ?? null;

  return (
    <div className="space-y-6">
      <div data-testid="stem-objectives-section" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-[13px]">
            Mục tiêu ({b.objectives.length}/20)<ReqStar />
          </h3>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 font-semibold text-[13px] disabled:opacity-50 cursor-pointer"
            disabled={b.objectives.length >= 20}
            onClick={() =>
              onChange({
                ...b,
                objectives: [
                  ...b.objectives,
                  {
                    key: nextSequentialKey(
                      b.objectives.map((o) => o.key ?? ''),
                      'OBJ'
                    ),
                    outcomeId: b.outcomeIds[0] ?? null,
                    learnerAction: '',
                    observableEvidence: '',
                  },
                ],
              })
            }
          >
            Thêm mục tiêu
          </button>
        </div>

        {b.objectives.map((o, i) => (
          <fieldset
            key={i}
            className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-brand-700">Mục tiêu #{i + 1}</span>
              <button
                type="button"
                className="text-[13px] text-rose-600 hover:underline font-medium cursor-pointer"
                onClick={() => onChange({ ...b, objectives: b.objectives.filter((_, n) => n !== i) })}
              >
                Xóa mục tiêu {i + 1}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block text-[13px] font-semibold text-slate-700">
                {OBJECTIVE_FIELD_LABELS.key}<ReqStar />
                <input
                  className={INPUT_CLASS}
                  name="brief.objectives.key"
                  aria-label={`Mục tiêu ${i + 1} key`}
                  maxLength={128}
                  placeholder="VD: MT-1"
                  value={o.key ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...b,
                      objectives: b.objectives.map((x, n) => (n === i ? { ...x, key: e.target.value } : x)),
                    })
                  }
                />
              </label>

              {/* With a chosen requirement every objective serves it; the backend links them. */}
              {!hasCurriculum && <label className="block text-[13px] font-semibold text-slate-700">
                Yêu cầu cần đạt (YCCĐ) liên kết<ReqStar />
                <select
                  className={INPUT_CLASS}
                  name="brief.objectives.outcomeId"
                  value={o.outcomeId ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...b,
                      objectives: b.objectives.map((x, n) =>
                        n === i ? { ...x, outcomeId: e.target.value || null } : x
                      ),
                    })
                  }
                >
                  <option value="">Chưa gắn YCCĐ</option>
                  {o.outcomeId && !b.outcomeIds.includes(o.outcomeId) && (
                    <option value={o.outcomeId}>
                      (Chưa chọn ở tab Tổng quan) {formatOutcomeOptionLabel(o.outcomeId, catalog)}
                    </option>
                  )}
                  {b.outcomeIds.map((id, oIdx) => (
                    <option key={id} value={id}>
                      {formatOutcomeOptionLabel(id, catalog, oIdx)}
                    </option>
                  ))}
                </select>
              </label>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['learnerAction', 'observableEvidence'] as const).map((field) => (
                <label key={field} className="block text-[13px] font-semibold text-slate-700">
                  {OBJECTIVE_FIELD_LABELS[field]}<ReqStar />
                  <input
                    className={INPUT_CLASS}
                    name={`brief.objectives.${field}`}
                    aria-label={`Mục tiêu ${i + 1} ${field}`}
                    maxLength={4000}
                    placeholder={
                      field === 'learnerAction'
                        ? 'VD: Phân biệt được hiện tượng và giải thích bản chất...'
                        : 'VD: Học sinh hoàn thành phiếu bài tập hoặc trả lời câu hỏi kiểm tra...'
                    }
                    value={o[field] ?? ''}
                    onChange={(e) =>
                      onChange({
                        ...b,
                        objectives: b.objectives.map((x, n) =>
                          n === i ? { ...x, [field]: e.target.value } : x
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>

          </fieldset>
        ))}
      </div>

      <div data-testid="stem-tasks-section" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-[13px]">
            Nhiệm vụ ({b.studentTasks.length}/20)<ReqStar />
          </h3>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 font-semibold text-[13px] disabled:opacity-50 cursor-pointer"
            disabled={b.studentTasks.length >= 20}
            onClick={() =>
              onChange({
                ...b,
                studentTasks: [
                  ...b.studentTasks,
                  {
                    key: nextSequentialKey(
                      b.studentTasks.map((t) => t.key ?? ''),
                      'Task '
                    ),
                    learnerAction: '',
                    executionContextKey: primaryContextKey,
                  },
                ],
              })
            }
          >
            Thêm nhiệm vụ
          </button>
        </div>

        {b.studentTasks.map((t, i) => {
          const contextMismatch =
            Boolean(t.executionContextKey) &&
            declaredContexts.size > 0 &&
            !declaredContexts.has(t.executionContextKey!);

          return (
            <fieldset
              key={i}
              className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-brand-700">Nhiệm vụ #{i + 1}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block text-[13px] font-semibold text-slate-700">
                  Mã nhiệm vụ (định danh ngắn)<ReqStar />
                  <input
                    className={INPUT_CLASS}
                    name="brief.studentTasks.key"
                    aria-label={`Task ${i + 1} key`}
                    maxLength={128}
                    placeholder="VD: NV-1"
                    value={t.key}
                    onChange={(e) =>
                      onChange({
                        ...b,
                        studentTasks: b.studentTasks.map((x, n) =>
                          n === i ? { ...x, key: e.target.value } : x
                        ),
                      })
                    }
                  />
                </label>

                <div className="space-y-1">
                  <label className="block text-[13px] font-semibold text-slate-700">
                    Bối cảnh thực hiện<ReqStar />
                    <select
                      className={`${INPUT_CLASS} ${contextMismatch ? 'border-rose-400 bg-rose-50/60' : ''}`}
                      name="brief.studentTasks.executionContextKey"
                      value={t.executionContextKey ?? ''}
                      onChange={(e) =>
                        onChange({
                          ...b,
                          studentTasks: b.studentTasks.map((x, n) =>
                            n === i ? { ...x, executionContextKey: e.target.value || null } : x
                          ),
                        })
                      }
                    >
                      <option value="">Chưa chọn</option>
                      <option value="IN_CLASS_SCREEN">
                        Chiếu chung trong lớp (IN_CLASS_SCREEN)
                        {declaredContexts.size > 0 && !declaredContexts.has('IN_CLASS_SCREEN')
                          ? ' — chưa bật ở tab Bối cảnh'
                          : ''}
                      </option>
                      <option value="GROUP_PRACTICE">
                        Thực hành nhóm (GROUP_PRACTICE)
                        {declaredContexts.size > 0 && !declaredContexts.has('GROUP_PRACTICE')
                          ? ' — chưa bật ở tab Bối cảnh'
                          : ''}
                      </option>
                    </select>
                  </label>
                  {contextMismatch && primaryContextKey && (
                    <div className="flex items-center justify-between gap-2 text-[13px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                      <span>Bối cảnh này chưa khai báo ở tab Bối cảnh.</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...b,
                            studentTasks: b.studentTasks.map((x, n) =>
                              n === i ? { ...x, executionContextKey: primaryContextKey } : x
                            ),
                          })
                        }
                        className="font-bold underline shrink-0 cursor-pointer"
                      >
                        Đổi về bối cảnh chính
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {taskTextFields.map(([field, label, placeholder], fieldIdx) => (
                  <label
                    key={field}
                    className={`block text-[13px] font-semibold text-slate-700 ${
                      fieldIdx === 0 ? 'md:col-span-2' : ''
                    }`}
                  >
                    {label}<ReqStar />
                    <textarea
                      className={INPUT_CLASS}
                      rows={2}
                      maxLength={4000}
                      placeholder={placeholder}
                      name={`brief.studentTasks.${field}`}
                      aria-label={`Task ${i + 1} ${field}`}
                      value={t[field] ?? ''}
                      onChange={(e) =>
                        onChange({
                          ...b,
                          studentTasks: b.studentTasks.map((x, n) =>
                            n === i ? { ...x, [field]: e.target.value } : x
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  className="text-[13px] text-rose-600 hover:underline font-medium cursor-pointer"
                  onClick={() =>
                    onChange({ ...b, studentTasks: b.studentTasks.filter((_, n) => n !== i) })
                  }
                >
                  Xóa nhiệm vụ {i + 1}
                </button>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div data-testid="stem-contributions-section" className="space-y-3">
        <h3 className="font-bold text-slate-900 text-[13px]">Đóng góp S/T/E/M — do người dùng giải trình</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(['S', 'T', 'E', 'M'] as const).map((component) => {
            const c = b.contributions.find((x) => x.component === component);
            const update = (patch: Partial<NonNullable<typeof c>>) =>
              onChange({
                ...b,
                contributions: c
                  ? b.contributions.map((x) => (x.component === component ? { ...x, ...patch } : x))
                  : [...b.contributions, { component, objectiveKeys: [], taskKeys: [], ...patch }],
              });
            return (
              <fieldset
                key={component}
                className="border border-slate-200 rounded-xl p-3 bg-white space-y-2"
              >
                <legend className="px-1.5 font-bold text-brand-700">{component}</legend>
                <label className="block text-[13px] font-semibold text-slate-700">
                  Giải trình {component}
                  <textarea
                    className={INPUT_CLASS}
                    rows={2}
                    name="brief.contributions.explanation"
                    maxLength={4000}
                    placeholder={`Nêu rõ yếu tố ${component} đóng góp thế nào vào bài học...`}
                    value={c?.explanation ?? ''}
                    onChange={(e) => update({ explanation: e.target.value })}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2 text-[13px]">
                  <fieldset>
                    <legend className="text-slate-500 font-semibold mb-1">Mục tiêu liên kết {component}</legend>
                    {Array.from(new Set([...b.objectives.map((o) => o.key), ...(c?.objectiveKeys ?? [])])).map(
                      (key) => (
                        <label key={key} className="flex items-center gap-1.5 truncate">
                          <input
                            name="brief.contributions.objectiveKeys"
                            type="checkbox"
                            checked={c?.objectiveKeys.includes(key) ?? false}
                            onChange={(e) =>
                              update({
                                objectiveKeys: e.target.checked
                                  ? [...(c?.objectiveKeys ?? []), key]
                                  : (c?.objectiveKeys ?? []).filter((k) => k !== key),
                              })
                            }
                          />
                          <span className="truncate">{key}</span>
                        </label>
                      )
                    )}
                  </fieldset>
                  <fieldset>
                    <legend className="text-slate-500 font-semibold mb-1">Nhiệm vụ liên kết {component}</legend>
                    {Array.from(new Set([...b.studentTasks.map((t) => t.key), ...(c?.taskKeys ?? [])])).map(
                      (key) => (
                        <label key={key} className="flex items-center gap-1.5 truncate">
                          <input
                            name="brief.contributions.taskKeys"
                            type="checkbox"
                            checked={c?.taskKeys.includes(key) ?? false}
                            onChange={(e) =>
                              update({
                                taskKeys: e.target.checked
                                  ? [...(c?.taskKeys ?? []), key]
                                  : (c?.taskKeys ?? []).filter((k) => k !== key),
                              })
                            }
                          />
                          <span className="truncate">{key}</span>
                        </label>
                      )
                    )}
                  </fieldset>
                </div>
                {c && (
                  <button
                    type="button"
                    className="text-[13px] text-rose-600 hover:underline cursor-pointer"
                    onClick={() =>
                      onChange({
                        ...b,
                        contributions: b.contributions.filter((x) => x.component !== component),
                      })
                    }
                  >
                    Bỏ đóng góp {component}
                  </button>
                )}
              </fieldset>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Derive grade/subject choices only from declared catalog data, never from titles. */
export function StemCatalogFields({
  brief: b,
  onChange,
  workspaceId,
  scriptGradeLevel,
  curriculum,
  onCatalogLoaded,
}: {
  workspaceId: string;
  scriptGradeLevel?: string;
  /** The requirement the project teaches: grade, main subject and outcome are then shown, not asked. */
  curriculum?: CurriculumOutcome | null;
  onCatalogLoaded?: (catalog: CatalogVersionEntry[]) => void;
} & Props) {
  const [catalog, setCatalog] = useState<CatalogVersionEntry[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [settings, setSettings] = useState<Awaited<
    ReturnType<typeof scriptService.getWorkspaceStemSettings>
  > | null>(null);
  const [reload, setReload] = useState(0);
  const [level, setLevel] = useState('');
  const levelTouched = useRef(false);
  useEffect(() => {
    let current = true;
    const load = async () => {
      const rows: CatalogVersionEntry[] = [];
      for (let page = 0; ; page++) {
        const batch = await scriptService.getCatalog(undefined, page, 100);
        rows.push(...batch);
        if (batch.length < 100) break;
        if (page >= 99) throw new Error('Catalog vượt giới hạn tải; chưa có đủ lựa chọn.');
      }
      const mode = await scriptService.getWorkspaceStemSettings(workspaceId);
      if (current) {
        setCatalog(rows);
        setSettings(mode);
        setError(null);
        onCatalogLoaded?.(rows);
      }
    };
    void load().catch((err) => {
      if (current) setError(err);
    });
    return () => {
      current = false;
    };
  }, [workspaceId, reload]);
  const text = (entry: CatalogVersionEntry, key: string) =>
    typeof entry.data[key] === 'string' ? String(entry.data[key]) : null;
  const entryLevel = (entry: CatalogVersionEntry) =>
    text(entry, 'educationLevel') ?? text(entry, 'levelCode');
  const lockedByScript = Boolean(parseGradeNumber(scriptGradeLevel));
  const levels = Array.from(
    new Set(catalog.map((c) => entryLevel(c)).filter((s): s is string => Boolean(s)))
  );
  useEffect(() => {
    if ((!lockedByScript && levelTouched.current) || levels.length === 0) return;
    const sourceGrade = b.gradeKey || scriptGradeLevel;
    if (!sourceGrade) return;
    const sourceNum = parseGradeNumber(sourceGrade);
    const matchedEntry = catalog.find((c) => {
      const g = text(c, 'gradeKey');
      if (!g) return false;
      return g === sourceGrade || (sourceNum != null && parseGradeNumber(g) === sourceNum);
    });
    const inferred =
      (matchedEntry ? entryLevel(matchedEntry) : null) ?? inferEducationLevelFromGrade(sourceGrade);
    if (inferred && levels.includes(inferred) && level !== inferred) {
      setLevel(inferred);
    }
  }, [catalog, b.gradeKey, scriptGradeLevel, levels.length, lockedByScript]);
  const grades = Array.from(
    new Set(
      catalog
        .filter((c) => !level || entryLevel(c) === level)
        .map((c) => text(c, 'gradeKey'))
        .filter((s): s is string => Boolean(s))
    )
  );
  const activeGrade = b.gradeKey || scriptGradeLevel || null;
  const activeLevel = (
    level === 'PRIMARY' || level === 'LOWER_SECONDARY' || level === 'UPPER_SECONDARY'
      ? level
      : inferEducationLevelFromGrade(activeGrade)
  ) as EducationLevelCode | null;
  const activeGradeNum = parseGradeNumber(activeGrade);
  const catalogSubjectsForContext = Array.from(
    new Set(
      catalog
        .filter((c) => {
          const cLevel = entryLevel(c);
          if (activeLevel && cLevel && cLevel !== activeLevel) return false;
          const cGrade = text(c, 'gradeKey');
          if (activeGrade && cGrade) {
            const cNum = parseGradeNumber(cGrade);
            if (cGrade !== activeGrade && (activeGradeNum == null || cNum !== activeGradeNum)) {
              return false;
            }
          }
          return true;
        })
        .map((c) => text(c, 'subjectKey'))
        .filter((s): s is string => Boolean(s))
    )
  );
  const subjectOptions = (() => {
    const base = activeLevel
      ? getStemBriefSubjectsForLevelAndGrade(activeLevel, activeGrade)
      : [];
    const seen = new Set(base.map((o) => o.key));
    const extras = catalogSubjectsForContext
      .filter((s) => !seen.has(s))
      .map((s) => ({ key: s, label: formatSubjectByGrade(s, activeGrade) }));
    return [...base, ...extras];
  })();
  const primarySubjectOptions = (() => {
    const seen = new Set(subjectOptions.map((o) => o.key));
    const preserved = b.subjectKeys
      .filter((s) => !seen.has(s))
      .map((s) => ({ key: s, label: formatSubjectByGrade(s, activeGrade) }));
    return [...subjectOptions, ...preserved];
  })();
  const options = (kind: string) => catalog.filter((c) => c.kind === kind && c.status === 'DRAFT');
  // Until the brief is saved once, the newest policy of the education level, which is what the backend will pin.
  const policy =
    catalog.find((c) => c.id === b.policyVersionId) ??
    catalog
      .filter((c) => c.kind === 'POLICY' && text(c, 'levelCode') === inferEducationLevelFromGrade(b.gradeKey || scriptGradeLevel))
      .sort((x, y) => y.version - x.version || x.logicalKey.localeCompare(y.logicalKey))[0];
  const showTopicSelect = options('TOPIC_VERSION').length > 0 || Boolean(b.topicVersionId);
  const select = (
    label: string,
    kind: string,
    value: string | null | undefined,
    change: (value: string | null) => void,
    required = false,
    wrapperClassName = ''
  ) => (
    <label className={`block text-[13px] font-semibold text-slate-700 ${wrapperClassName}`}>
      {label}{required && <ReqStar />}
      <select
        className={INPUT_CLASS}
        name={kind === 'POLICY' ? 'brief.policyVersionId' : 'brief.topicVersionId'}
        value={value ?? ''}
        onChange={(e) => change(e.target.value || null)}
      >
        <option value="">Chưa chọn</option>
        {value && !catalog.some((c) => c.id === value) && (
          <option value={value}>Đã gắn, không khả dụng: {value}</option>
        )}
        {options(kind).map((c) => (
          <option key={c.id} value={c.id}>
            {formatCatalogOptionLabel(c)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div
      data-testid="stem-catalog-section"
      className="border border-slate-200 rounded-xl p-4 space-y-3.5 bg-slate-50/50"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500 pb-2 border-b border-slate-200/70">
        <span>Danh mục STEM bản nháp — chưa thẩm định chuyên môn.</span>
        <span>
          Chế độ nhóm: <b>{modeLabel(settings?.mode)}</b>
        </span>
      </div>
      <StemErrorNotice error={error} onReload={() => setReload((n) => n + 1)} />

      <CurriculumCard outcome={curriculum} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <p className="text-[13px] text-slate-700 md:col-span-2">
          Chính sách STEM (hệ thống chọn theo cấp học):{' '}
          <b>{policy ? formatCatalogOptionLabel(policy) : 'chưa có chính sách cho cấp học này'}</b>
        </p>
        {showTopicSelect &&
          select('Chủ đề STEM (tùy chọn)', 'TOPIC_VERSION', b.topicVersionId, (value) =>
            onChange({ ...b, topicVersionId: value })
          )}
        {!curriculum && <>
        <label className="block text-[13px] font-semibold text-slate-700">
          Cấp học {lockedByScript ? '(theo kịch bản)' : '(lọc theo danh mục)'}
          <select
            className={`${INPUT_CLASS} disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed`}
            value={level}
            disabled={lockedByScript}
            onChange={(e) => {
              levelTouched.current = true;
              setLevel(e.target.value);
            }}
          >
            <option value="">Tất cả cấp học</option>
            {levels.map((l) => (
              <option key={l} value={l}>{formatEducationLevelVi(l)}</option>
            ))}
          </select>
        </label>
        <label className="block text-[13px] font-semibold text-slate-700">
          Khối lớp<ReqStar /> {lockedByScript && <span className="font-normal text-slate-500">(theo kịch bản)</span>}
          <select
            className={`${INPUT_CLASS} disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed`}
            name="brief.gradeKey"
            value={b.gradeKey ?? ''}
            disabled={lockedByScript}
            onChange={(e) => onChange({ ...b, gradeKey: e.target.value || null })}
          >
            <option value="">Chưa chọn</option>
            {b.gradeKey && !grades.includes(b.gradeKey) && (
              <option value={b.gradeKey}>{formatGradeKeyVi(b.gradeKey)}</option>
            )}
            {grades.map((g) => (
              <option key={g} value={g}>{formatGradeKeyVi(g)}</option>
            ))}
          </select>
        </label>
        <label className="block text-[13px] font-semibold text-slate-700">
          Môn chính<ReqStar />
          <select
            className={INPUT_CLASS}
            name="brief.subjectKeys"
            value={b.subjectKeys[0] ?? ''}
            onChange={(e) =>
              onChange({
                ...b,
                subjectKeys: e.target.value
                  ? [e.target.value, ...b.subjectKeys.slice(1).filter((s) => s !== e.target.value)]
                  : [],
              })
            }
          >
            <option value="">Chưa chọn</option>
            {primarySubjectOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        </>}
        <fieldset className="bg-white border border-slate-200 rounded-lg p-2.5">
          <legend className="text-[13px] font-semibold text-slate-700 px-1">Môn phối hợp</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-0.5">
            {subjectOptions
              .filter((opt) => opt.key !== b.subjectKeys[0])
              .map((opt) => (
                <label key={opt.key} className="inline-flex items-center gap-1.5 text-[13px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    name="brief.subjectKeys"
                    checked={b.subjectKeys.slice(1).includes(opt.key)}
                    disabled={!b.subjectKeys.length}
                    onChange={(e) =>
                      onChange({
                        ...b,
                        subjectKeys: e.target.checked
                          ? [...b.subjectKeys, opt.key]
                          : b.subjectKeys.filter((x) => x !== opt.key),
                      })
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
          </div>
        </fieldset>
      </div>

      {!curriculum && <fieldset className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
        <legend className="text-[13px] font-semibold text-slate-700 px-1">
          Yêu cầu cần đạt (YCCĐ)<ReqStar />
        </legend>
        {options('OUTCOME')
          .filter(
            (c) =>
              (!text(c, 'gradeKey') || text(c, 'gradeKey') === b.gradeKey) &&
              (!text(c, 'subjectKey') || b.subjectKeys.includes(text(c, 'subjectKey')!))
          )
          .map((c) => {
            const statement = text(c, 'statement') || text(c, 'text') || text(c, 'title') || text(c, 'summary');
            const sourceEntry = catalog.find((source) => source.id === c.sourceId);
            const sourceLabel = sourceEntry
              ? formatCatalogKeyVi(sourceEntry.logicalKey, sourceEntry.data)
              : c.sourceId ?? 'Chưa có nguồn';
            return (
              <label
                key={c.id}
                className="block p-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  name="brief.outcomeIds"
                  checked={b.outcomeIds.includes(c.id)}
                  onChange={(e) =>
                    onChange({
                      ...b,
                      outcomeIds: e.target.checked
                        ? [...b.outcomeIds, c.id]
                        : b.outcomeIds.filter((id) => id !== c.id),
                    })
                  }
                />{' '}
                {c.logicalKey} v{c.version} · nguồn: {sourceLabel}
                {statement && <span className="block pl-5 text-slate-600 mt-0.5">{statement}</span>}
              </label>
            );
          })}
        {b.outcomeIds
          .filter((id) => !catalog.some((c) => c.id === id))
          .map((id) => (
            <p key={id} className="text-rose-700">
              Outcome đã pin, không khả dụng: {id}
            </p>
          ))}
      </fieldset>}
      {!catalog.length && !error && (
        <p className="text-[13px] text-slate-500">
          Catalog chưa có dữ liệu; giữ nháp, không tạo lựa chọn chính thức giả.
        </p>
      )}
    </div>
  );
}
