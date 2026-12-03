import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Sparkles,
  Layers,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {
  StemViewResponse,
  StemAssessment,
  StemCriterion,
  StemChangeTarget,
  StemEvidence,
  CatalogVersionEntry,
} from '../../types/stem';
import { scriptService } from '../../services/scriptService';
import { stemMutationKey, stemError as readStemError } from '../../services/stemClient';
import { stemErrorTitle } from './stemLabels';
import { StemErrorNotice } from './StemErrorNotice';
import { useDialog } from '../../hooks/useDialog';

const COMPONENT_LABELS: Record<string, { short: string; badge: string }> = {
  S: { short: 'Khoa học', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  T: { short: 'Công nghệ', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  E: { short: 'Kỹ thuật', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  M: { short: 'Toán học', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const CONTEXT_LABELS: Record<string, string> = {
  IN_CLASS_SCREEN: 'Chiếu chung trong lớp',
  GROUP_PRACTICE: 'Thực hành nhóm',
};

const CHANNEL_LABELS: Record<string, string> = {
  DEPARTMENT_LIBRARY: 'Kho học liệu tổ chuyên môn',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const formatEvidenceRef = (e: StemEvidence): string | null => {
  if (e.taskKey && !UUID_RE.test(e.taskKey)) return `Nhiệm vụ: ${e.taskKey}`;
  if (e.sceneId && !UUID_RE.test(e.sceneId)) return `Cảnh ${e.sceneId}`;
  return null;
};

export interface StemRubricPanelProps {
  isOpen: boolean;
  onClose: () => void;
  scriptId: string;
  versionId: string;
  scriptRevision: number;
  phase?: 'SCRIPT'|'VIDEO';
  compositionRevision?: number;
  isReviewerActive: boolean;
  userRole?: string;
  assessment: StemAssessment | null;
  onAssessmentChange: (assessment: StemAssessment) => void;
  onRequestChangesWithTarget?: (changeTarget: StemChangeTarget, note: string) => Promise<void | boolean>;
  onApproveWithAssessment?: () => Promise<void | boolean>;
  strictMode?: boolean;
  approvalBlocked?: boolean;
  decisionPending?: boolean;
  /** Stale fingerprint error (STEM_FINGERPRINT_STALE) displayed inline right inside the rubric drawer. */
  staleFingerprintError?: unknown;
  staleNoticeDismissed?: boolean;
  onDismissStaleNotice?: () => void;
  onReopenStaleNotice?: () => void;
  isReloadingLatest?: boolean;
  staleReloadError?: string | null;
  onReloadLatest?: () => void;
  /** Incremented by parent after reloading the latest project/composition so StemRubricPanel refreshes its fingerprint. */
  refreshKey?: number;
  /** Rationales preserved by criterion key across a stale-reload (never mapped positionally). */
  preservedRationales?: Record<string, string> | null;
  recheckAfterReloadNotice?: boolean;
  onClearRecheckNotice?: () => void;
}

export const DEFAULT_CRITERIA_KEYS = [
  {
    key: 'CRIT_SCIENCE_INQUIRY',
    label: 'Science (Khoa học): Khám phá & Bản chất hiện tượng',
    description: 'Nội dung có làm rõ câu hỏi khoa học, dữ kiện thực nghiệm hoặc hiện tượng tự nhiên không?',
  },
  {
    key: 'CRIT_TECH_APPLICATION',
    label: 'Technology (Công nghệ): Ứng dụng & Công cụ số',
    description: 'Có sử dụng công cụ mô phỏng số, đo đạc hoặc thiết bị công nghệ hỗ trợ bài học không?',
  },
  {
    key: 'CRIT_ENG_DESIGN',
    label: 'Engineering (Kỹ thuật): Quy trình thiết kế & Giải pháp',
    description: 'Học sinh có được tiếp cận bước thiết kế, thử nghiệm, tối ưu hóa giải pháp kỹ thuật không?',
  },
  {
    key: 'CRIT_MATH_REASONING',
    label: 'Mathematics (Toán học): Mô hình hóa & Tính toán định lượng',
    description: 'Có áp dụng công thức, đồ thị, ước lượng dữ liệu hoặc phân tích định lượng không?',
  },
  {
    key: 'CRIT_INTERDISCIPLINARY',
    label: 'Tích hợp liên môn & Bối cảnh thực tiễn',
    description: 'Sự kết hợp giữa các lĩnh vực có tự nhiên, gắn với bối cảnh lớp học/thực tiễn đã khai báo không?',
  },
  {
    key: 'CRIT_PEDAGOGY',
    label: 'Tính sư phạm, Chuẩn đầu ra & Nhiệm vụ học sinh',
    description: 'Mục tiêu học tập rõ ràng, nhiệm vụ học sinh khả thi và đo lường được.',
  },
];

export interface RubricCriterionDef {
  key: string;
  label: string;
  description: string;
}

const CRITERION_KEY_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * The questions a reviewer answers: the criteria of the chosen rubric version from the STEM catalog.
 * A rubric without a usable criteria list (older catalog rows, test fixtures) falls back to the
 * six built-in S/T/E/M criteria, which the API also accepts for such rubrics.
 */
export const criteriaForRubric = (rubric?: CatalogVersionEntry | null): RubricCriterionDef[] => {
  const raw = rubric?.data?.criteria;
  if (!Array.isArray(raw)) return DEFAULT_CRITERIA_KEYS;
  const seen = new Set<string>();
  const defs: RubricCriterionDef[] = [];
  for (const item of raw) {
    const key = typeof item?.key === 'string' ? item.key.trim() : '';
    if (!CRITERION_KEY_RE.test(key) || seen.has(key)) continue;
    seen.add(key);
    defs.push({
      key,
      label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : key,
      description: typeof item.description === 'string' ? item.description.trim() : '',
    });
  }
  return defs.length > 0 ? defs : DEFAULT_CRITERIA_KEYS;
};

/** Criteria for a newly chosen rubric, keeping what the reviewer already wrote for a key that stays. */
export const criteriaForSwitch = (defs: RubricCriterionDef[], previous: StemCriterion[]): StemCriterion[] => {
  const byKey = new Map(previous.map((c) => [c.key, c]));
  return defs.map((d) => byKey.get(d.key) ?? { key: d.key, judgment: 'NOT_ASSESSED' as const, rationale: '', evidenceIds: [] });
};

export const JUDGMENT_LABELS: Record<StemCriterion['judgment'], { label: string; badge: string }> = {
  ADEQUATE: {
    label: 'Đạt yêu cầu (Adequate)',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  NEEDS_CHANGES: {
    label: 'Cần chỉnh sửa (Needs Changes)',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  NOT_ASSESSED: {
    label: 'Chưa đánh giá (Not Assessed)',
    badge: 'bg-slate-50 text-slate-600 border-slate-200',
  },
  NOT_APPLICABLE: {
    label: 'Không áp dụng (N/A)',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

export const StemRubricPanel: React.FC<StemRubricPanelProps> = ({
  isOpen,
  onClose,
  scriptId,
  versionId,
  scriptRevision,
  phase='SCRIPT',
  compositionRevision,
  isReviewerActive,
  userRole,
  assessment,
  onAssessmentChange,
  onRequestChangesWithTarget,
  onApproveWithAssessment,
  strictMode = false,
  approvalBlocked = false,
  decisionPending = false,
  staleFingerprintError = null,
  staleNoticeDismissed = false,
  onDismissStaleNotice,
  onReopenStaleNotice,
  isReloadingLatest = false,
  staleReloadError = null,
  onReloadLatest,
  refreshKey = 0,
  preservedRationales = null,
  recheckAfterReloadNotice = false,
  onClearRecheckNotice,
}) => {
  const [activeTab, setActiveTab] = useState<'RUBRIC' | 'BRIEF_VIEW'>('RUBRIC');
  const [stemData, setStemData] = useState<StemViewResponse | null>(null);
  const [rubricCatalog, setRubricCatalog] = useState<import('../../types/stem').CatalogVersionEntry[]>([]);
  const [loadingStem, setLoadingStem] = useState(false);
  const [stemError, setStemError] = useState<string | null>(null);

  // Target change state for request-changes
  const [changeTargetNote, setChangeTargetNote] = useState('');
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [preservedMatchedCount, setPreservedMatchedCount] = useState(0);
  const [unmatchedPreservedRationales, setUnmatchedPreservedRationales] = useState<
    { key: string; rationale: string }[]
  >([]);

  const [apiError,setApiError]=useState<unknown>(null);
  const [reload,setReload]=useState(0);
  const callback=useRef(onAssessmentChange);callback.current=onAssessmentChange;
  const assessmentRef=useRef(assessment);assessmentRef.current=assessment;
  const preservedRef=useRef(preservedRationales);preservedRef.current=preservedRationales;
  const requestKey=useRef<{payload:string;key:string}|null>(null);
  const targetDialog=useDialog(showTargetModal,'Chỉ định đích sửa đổi',()=>setShowTargetModal(false),decisionPending);
  useEffect(()=>{
    if(!isOpen||!scriptId||!versionId)return;
    let current=true;setLoadingStem(true);setApiError(null);setStemError(null);setStemData(null);
    scriptService.getStemBrief(scriptId,versionId).then(async data=>{
      if(!current)return;setStemData(data);setLoadingStem(false);
      let rubrics: import('../../types/stem').CatalogVersionEntry[] = [];
      try { rubrics = await scriptService.getCatalog('RUBRIC', 0, 50); } catch { /* ignore */ }
      let policyRubricId: string | null = null;
      if (data.brief?.policyVersionId) {
        try {
          const policies = await scriptService.getCatalog('POLICY', 0, 50);
          const matchedPolicy = policies.find(p => p.id === data.brief?.policyVersionId);
          if (typeof matchedPolicy?.data?.rubricVersionId === 'string') {
            policyRubricId = matchedPolicy.data.rubricVersionId;
          }
        } catch { /* ignore */ }
      }
      if(!current)return;
      setRubricCatalog(rubrics);
      const defaultRubricId = data.brief?.policyVersionId ?
        (policyRubricId ?? rubrics.find(r => r.id === data.brief?.policyVersionId || r.parentId === data.brief?.policyVersionId)?.id ?? rubrics[0]?.id ?? null)
        : (rubrics[0]?.id ?? null);
      const currentFp = phase === 'VIDEO' ? (data.compositionFingerprint ?? null) : (data.scriptFingerprint ?? null);
      const validEvidenceIds = new Set((data.evidence || []).map((ev) => ev.id).filter(Boolean));
      const preserved = preservedRef.current;
      const existingByKey = new Map((assessmentRef.current?.criteria ?? []).map((c) => [c.key, c]));
      const chosenRubricId = assessmentRef.current?.rubricVersionId ?? defaultRubricId;
      const defs = criteriaForRubric(rubrics.find((r) => r.id === chosenRubricId));
      const targetKeySet = new Set(defs.map((c) => c.key));

      let matchedCount = 0;
      const unmatched: { key: string; rationale: string }[] = [];

      let initialCriteria: StemCriterion[];
      if (preserved && Object.keys(preserved).length > 0) {
        // After opening the latest version, match preserved rationales strictly by criterion key (never positionally)
        initialCriteria = defs.map((c) => {
          const savedText = preserved[c.key] ?? '';
          if (savedText) matchedCount += 1;
          return {
            key: c.key,
            judgment: 'NOT_ASSESSED' as const,
            rationale: savedText,
            evidenceIds: [],
          };
        });
        for (const [k, text] of Object.entries(preserved)) {
          if (!targetKeySet.has(k) && text.trim()) {
            unmatched.push({ key: k, rationale: text });
          }
        }
      } else if (existingByKey.size > 0) {
        initialCriteria = defs.map((c) => {
          const prev = existingByKey.get(c.key);
          return prev
            ? {
                ...prev,
                evidenceIds: (prev.evidenceIds || []).filter((id) => validEvidenceIds.has(id)),
              }
            : { key: c.key, judgment: 'NOT_ASSESSED' as const, rationale: '', evidenceIds: [] };
        });
      } else {
        initialCriteria = defs.map((c) => ({
          key: c.key,
          judgment: 'NOT_ASSESSED' as const,
          rationale: '',
          evidenceIds: [],
        }));
      }

      setPreservedMatchedCount(matchedCount);
      setUnmatchedPreservedRationales(unmatched);

      if(isReviewerActive)callback.current({
        expectedBriefRevision:data.revision,
        expectedScriptRevision:scriptRevision,
        expectedModeRevision:data.modeRevision,
        expectedCompositionRevision:phase==='VIDEO'?compositionRevision:null,
        rubricVersionId:chosenRubricId,
        expectedFingerprint:currentFp,
        criteria:initialCriteria,
        idempotencyKey:stemMutationKey()
      });
    }).catch(err=>{if(current){setApiError(err);setStemError(stemErrorTitle(readStemError(err)));setLoadingStem(false);}});
    return()=>{current=false;};
  },[isOpen,scriptId,versionId,scriptRevision,phase,compositionRevision,isReviewerActive,reload,refreshKey]);

  const updateCriterion=(key:string,patch:Partial<StemCriterion>)=>{
    if(!isReviewerActive||!assessment||!stemData||apiError)return;
    onAssessmentChange({...assessment,criteria:assessment.criteria.map(c=>c.key===key?{...c,...patch}:c),idempotencyKey:stemMutationKey()});
  };
  const handleJudgmentChange=(key:string,judgment:StemCriterion['judgment'])=>updateCriterion(key,{judgment});
  const handleRationaleChange=(key:string,rationale:string)=>updateCriterion(key,{rationale});
  const handleTriggerChangeRequest=async()=>{
    if(!onRequestChangesWithTarget||!isReviewerActive||!stemData||!changeTargetNote.trim())return;
    const target={expectedVersionId:versionId,expectedScriptRevision:scriptRevision,expectedBriefRevision:stemData.revision};
    const payload=JSON.stringify([target,changeTargetNote.trim()]);
    if(requestKey.current?.payload!==payload)requestKey.current={payload,key:stemMutationKey()};
    try{const success=await onRequestChangesWithTarget({...target,idempotencyKey:requestKey.current.key},changeTargetNote.trim());if(success!==false)setShowTargetModal(false);}
    catch(err){setApiError(err);}
  };

  if (!isOpen) return null;

  const brief = stemData?.brief;
  const selectedRubric = rubricCatalog.find((r) => r.id === assessment?.rubricVersionId) ?? null;
  const criteriaDefs = criteriaForRubric(selectedRubric);
  const completed = criteriaDefs.filter(({ key }) => assessment?.criteria.some(c =>
    c.key === key && c.rationale.trim() && (!strictMode || c.judgment !== 'NOT_ASSESSED')
  )).length;
  const evidenceList = stemData?.evidence || [];

  return (
    <aside
      className="fixed inset-y-0 right-0 w-96 max-w-full bg-white shadow-2xl border-l border-slate-200 z-40 flex flex-col transition-transform duration-200 ease-in-out text-xs"
      aria-label="STEM Rubric QA Drawer"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-brand-400" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-100">Rubric Thẩm Định STEM</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                DRAFT / UNVERIFIED
              </span>
            </div>
            <p className="text-[10px] text-slate-400">Đề xuất UI DRAFT; chưa phải rubric P2 đã khóa/chuyên môn đã thẩm định</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Đóng bảng thẩm định"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Ranh giới phân quyền / Check ghế REVIEWER active (P4-Q04) */}
      {!isReviewerActive && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-rose-900 flex items-start gap-2 shrink-0">
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block text-[11px]">Chặn Bypass Quản Trị Viên (Admin)</span>
            <p className="text-[10px] text-rose-700 leading-tight">
              Tài khoản hiện tại ({userRole || 'Không xác định'}) chưa kích hoạt ghế <b>REVIEWER</b> hợp lệ trong workspace. Form chấm điểm bị khóa chỉ đọc nhằm đảm bảo tính trung thực chuyên môn.
            </p>
          </div>
        </div>
      )}

      {Boolean(staleFingerprintError) && !staleNoticeDismissed && (
        <StemErrorNotice
          inline
          error={staleFingerprintError}
          phase={phase}
          reloading={isReloadingLatest}
          reloadError={staleReloadError}
          onReload={() => {
            if (onReloadLatest) onReloadLatest();
            else setReload((n) => n + 1);
          }}
          onDismiss={onDismissStaleNotice}
        />
      )}
      {Boolean(staleFingerprintError) && staleNoticeDismissed && (
        <div
          role="status"
          className="px-3.5 py-2 bg-amber-50 border-b border-amber-300 text-amber-950 flex items-center justify-between gap-2 shrink-0 text-[11px]"
        >
          <span className="font-semibold">
            {phase === 'VIDEO' ? 'Bản dựng đã thay đổi — cần mở bản mới nhất.' : 'Kịch bản đã thay đổi — cần mở bản mới nhất.'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onReopenStaleNotice && (
              <button type="button" onClick={onReopenStaleNotice} className="underline text-amber-900 font-semibold cursor-pointer">
                Xem chi tiết
              </button>
            )}
            <button
              type="button"
              disabled={isReloadingLatest}
              onClick={() => (onReloadLatest ? onReloadLatest() : setReload((n) => n + 1))}
              className="px-2 py-0.5 rounded bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              {isReloadingLatest ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}
            </button>
          </div>
        </div>
      )}
      {recheckAfterReloadNotice && !staleFingerprintError && (
        <div
          role="status"
          className="px-3.5 py-2.5 bg-sky-50 border-b border-sky-200 text-sky-950 space-y-1 shrink-0 text-[11px]"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold">
              Đã mở bản mới nhất. Hãy kiểm tra lại nội dung và chọn mức đánh giá trước khi gửi duyệt.
            </p>
            {onClearRecheckNotice && (
              <button
                type="button"
                onClick={onClearRecheckNotice}
                className="text-[10px] underline text-sky-800 shrink-0 cursor-pointer"
              >
                Đã hiểu
              </button>
            )}
          </div>
          {preservedMatchedCount > 0 && (
            <p className="text-sky-800">
              Đã giữ lại nhận xét bạn đã gõ cho <b>{preservedMatchedCount} tiêu chí</b> khớp mã để tham khảo.
            </p>
          )}
          {unmatchedPreservedRationales.length > 0 && (
            <div className="mt-1 p-2 rounded bg-white/80 border border-sky-200 space-y-1 text-[10px] text-slate-700">
              <p className="font-bold text-slate-800">
                Nhận xét cũ từ tiêu chí đã thay đổi (chỉ để tham khảo, không tự ghép sang tiêu chí mới):
              </p>
              {unmatchedPreservedRationales.map((item) => (
                <p key={item.key}>
                  <b>{item.key}:</b> {item.rationale}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
      <StemErrorNotice error={apiError} phase={phase} onReload={()=>setReload(n=>n+1)} />
      {loadingStem&&<p role="status">Đang tải hồ sơ STEM…</p>}
      {rubricCatalog.length > 0 && (
        <div className="px-4 py-1.5 bg-slate-800 text-white flex items-center justify-between text-[10px]">
          <span>Phiên bản Rubric:</span>
          <select
            aria-label="Chọn Rubric"
            value={assessment?.rubricVersionId ?? ''}
            disabled={!isReviewerActive}
            onChange={e => {
              if (!assessment) return;
              const nextId = e.target.value || null;
              // The questions follow the rubric; what was written for a key both rubrics share is kept.
              const nextDefs = criteriaForRubric(rubricCatalog.find((r) => r.id === nextId));
              onAssessmentChange({
                ...assessment,
                rubricVersionId: nextId,
                criteria: criteriaForSwitch(nextDefs, assessment.criteria),
                idempotencyKey: stemMutationKey(),
              });
            }}
            className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-slate-200"
          >
            <option value="">Chưa chọn rubric</option>
            {rubricCatalog.map(r => (
              <option key={r.id} value={r.id}>
                {typeof r.data?.name === 'string' && r.data.name.trim() ? r.data.name : r.logicalKey} (v{r.version})
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="px-4 py-1 bg-slate-100 text-[10px] text-slate-600 flex items-center justify-between border-b">
        <span>{phase === 'VIDEO' ? 'Composition Fingerprint:' : 'Script Fingerprint:'}</span>
        <code className="font-mono text-[9px] bg-slate-200 px-1 rounded text-slate-800">
          {assessment?.expectedFingerprint ? `${assessment.expectedFingerprint.slice(0, 12)}...` : 'Chờ server cấp'}
        </code>
      </div>
      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50 shrink-0 text-slate-600 font-semibold text-[11px]">
        <button
          onClick={() => setActiveTab('RUBRIC')}
          className={`flex-1 py-2 text-center border-b-2 ${
            activeTab === 'RUBRIC'
              ? 'border-brand-600 text-brand-700 bg-white font-bold'
              : 'border-transparent hover:text-slate-900'
          }`}
        >
          Tiêu Chí Rubric ({criteriaDefs.length})
        </button>
        <button
          onClick={() => setActiveTab('BRIEF_VIEW')}
          className={`flex-1 py-2 text-center border-b-2 ${
            activeTab === 'BRIEF_VIEW'
              ? 'border-brand-600 text-brand-700 bg-white font-bold'
              : 'border-transparent hover:text-slate-900'
          }`}
        >
          Hồ Sơ Tác Giả Đã Khai
        </button>
      </div>

      {/* Main Drawer Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {activeTab === 'RUBRIC' ? (
          <>
            {/* Criteria Evaluation List */}
            <div className="space-y-3.5">
              {criteriaDefs.map((crit, idx) => {
                const current = assessment?.criteria?.find((c) => c.key === crit.key);
                const currentJudgment = current?.judgment || 'NOT_ASSESSED';
                const currentRationale = current?.rationale || '';

                return (
                  <div
                    key={crit.key}
                    className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs space-y-2 hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 font-bold">#{idx + 1}</span>
                        <h4 className="font-bold text-slate-800 text-[11px] leading-snug">{crit.label}</h4>
                      </div>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded border font-semibold shrink-0 whitespace-nowrap ${JUDGMENT_LABELS[currentJudgment].badge}`}
                      >
                        {JUDGMENT_LABELS[currentJudgment].label}
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-500 leading-tight">{crit.description}</p>

                    {/* Radio Options */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {(['ADEQUATE', 'NEEDS_CHANGES', 'NOT_ASSESSED', 'NOT_APPLICABLE'] as StemCriterion['judgment'][]).map(
                        (judgmentOption) => (
                          <label
                            key={judgmentOption}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md border text-[10px] cursor-pointer transition-colors ${
                              currentJudgment === judgmentOption
                                ? 'bg-brand-50 border-brand-300 font-semibold text-brand-900 shadow-2xs'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            } ${!isReviewerActive ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <input
                              type="radio"
                              name={`judgment_${crit.key}`}
                              value={judgmentOption}
                              checked={currentJudgment === judgmentOption}
                              disabled={!isReviewerActive || loadingStem || Boolean(apiError) || !stemData || decisionPending}
                              onChange={() => handleJudgmentChange(crit.key, judgmentOption)}
                              className="text-brand-600 focus:ring-brand-500 w-3 h-3 shrink-0"
                            />
                            <span className="leading-tight">{JUDGMENT_LABELS[judgmentOption].label}</span>
                          </label>
                        )
                      )}
                    </div>

                    {evidenceList.some((e) => e.id) && (
                      <fieldset
                        disabled={!isReviewerActive || !stemData || Boolean(apiError) || decisionPending}
                        className="pt-1.5 space-y-1.5"
                      >
                        <legend className="text-[10px] font-bold text-slate-600 uppercase tracking-wide mb-1">
                          Minh chứng tham chiếu
                        </legend>
                        {evidenceList.filter((e) => e.id).map((e) => {
                          const comp = COMPONENT_LABELS[e.component];
                          const refLabel = formatEvidenceRef(e);
                          const isChecked = current?.evidenceIds.includes(e.id!) ?? false;
                          return (
                            <label
                              key={e.id}
                              className={`flex items-start gap-2 p-2 rounded-lg border text-[10px] leading-relaxed cursor-pointer transition-colors ${
                                isChecked
                                  ? 'bg-indigo-50/70 border-indigo-200 text-slate-800'
                                  : 'bg-slate-50/70 border-slate-200/80 text-slate-600 hover:bg-slate-100/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(event) =>
                                  updateCriterion(crit.key, {
                                    evidenceIds: event.target.checked
                                      ? [...(current?.evidenceIds ?? []), e.id!]
                                      : current?.evidenceIds.filter((id) => id !== e.id) ?? [],
                                  })
                                }
                                className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
                              />
                              <span className="min-w-0">
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold mr-1.5 ${
                                    comp?.badge ?? 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {e.component}{comp ? ` · ${comp.short}` : ''}
                                </span>
                                {refLabel && (
                                  <span className="text-[9px] text-slate-400 font-medium mr-1">({refLabel})</span>
                                )}
                                <span>{e.explanation}</span>
                              </span>
                            </label>
                          );
                        })}
                      </fieldset>
                    )}
                    {/* Rationale input */}
                    <div className="pt-1">
                      <input
                        type="text"
                        maxLength={4000} aria-label={`Lý do ${crit.key}`} placeholder="Nhận xét / lý do đánh giá tiêu chí này..."
                        value={currentRationale}
                        disabled={!isReviewerActive || loadingStem || Boolean(apiError) || !stemData || decisionPending}
                        onChange={(e) => handleRationaleChange(crit.key, e.target.value)}
                        className="w-full text-[10px] px-2 py-1 border border-slate-200 rounded focus:ring-1 focus:ring-brand-500 focus:border-brand-500 disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* Brief View tab: Reference what the writer specified */
          <div className="space-y-3">
            {loadingStem ? (
              <p className="text-slate-500 italic text-center py-4">Đang tải hồ sơ STEM của tác giả...</p>
            ) : stemError ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 inline mr-1" />
                {stemError}
              </div>
            ) : !brief ? (
              <p className="text-slate-400 italic text-center py-4">Chưa có hồ sơ STEM được khai báo cho kịch bản này.</p>
            ) : (
              <div className="space-y-3 text-[11px]">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <span className="font-bold text-slate-800 block mb-1">Mục tiêu & Bối cảnh</span>
                  <p className="text-slate-600">
                    <b>Bối cảnh chính:</b>{' '}
                    {brief.context?.primary?.key
                      ? CONTEXT_LABELS[brief.context.primary.key] ?? brief.context.primary.key
                      : 'Chưa chọn'}
                  </p>
                  <p className="text-slate-600">
                    <b>Kênh triển khai:</b>{' '}
                    {brief.distributionChannels?.length
                      ? brief.distributionChannels.map((ch) => CHANNEL_LABELS[ch] ?? ch).join(', ')
                      : 'Chưa chọn'}
                  </p>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <span className="font-bold text-slate-800 block">Đóng góp S - T - E - M</span>
                  <div className="space-y-1 text-slate-700">
                    {brief.contributions?.map((c) => (
                      <div key={c.component}>
                        <b>{c.component}{COMPONENT_LABELS[c.component] ? ` (${COMPONENT_LABELS[c.component].short})` : ''}:</b> {c.explanation || '—'}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="font-bold text-slate-800 block mb-1.5">
                    Minh chứng phân cảnh ({evidenceList.length})
                  </span>
                  {evidenceList.length > 0 ? (
                    <ul className="space-y-1.5">
                      {evidenceList.map((ev, i) => {
                        const comp = COMPONENT_LABELS[ev.component];
                        const refLabel = formatEvidenceRef(ev);
                        return (
                          <li key={i} className="text-slate-600 border-b border-slate-200/60 pb-1.5 last:border-b-0 last:pb-0">
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-bold mr-1.5 ${
                                comp?.badge ?? 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {ev.component}{comp ? ` · ${comp.short}` : ''}
                            </span>
                            {refLabel && <span className="text-[10px] text-slate-400 mr-1">({refLabel})</span>}
                            <span>{ev.explanation}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <span className="text-slate-400 italic">Chưa liên kết phân cảnh nào.</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer / Actions */}
      <div className="p-3 bg-white border-t border-slate-200 shrink-0 space-y-2 shadow-2xs">
        {onApproveWithAssessment && isReviewerActive && (
          <button
            type="button"
            disabled={approvalBlocked || Boolean(staleFingerprintError) || isReloadingLatest || decisionPending || loadingStem || Boolean(apiError) || !assessment || completed !== criteriaDefs.length || (strictMode && !assessment.rubricVersionId) || (phase === 'VIDEO' && compositionRevision === undefined)}
            onClick={() => void onApproveWithAssessment()}
            className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{decisionPending ? 'Đang gửi quyết định…' : phase === 'VIDEO' ? 'Duyệt video và gửi phiếu chấm' : 'Duyệt kịch bản và gửi phiếu chấm'}</span>
          </button>
        )}
        <p className="text-[10px] text-slate-500 leading-snug">
          Đã hoàn tất {completed}/{criteriaDefs.length} tiêu chí. {strictMode ? 'Chọn mức đánh giá và nhập nhận xét cho từng tiêu chí.' : 'Nhập nhận xét cho từng tiêu chí.'}
        </p>
        {/* Change Target Trigger Button (P4-Q04) */}
        {onRequestChangesWithTarget && isReviewerActive && (
          <button
            onClick={() => setShowTargetModal(true)}
            disabled={decisionPending || !stemData || Boolean(apiError)}
            className="w-full py-1.5 px-3 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>Yêu cầu sửa đổi kèm đích (Change Target)</span>
          </button>
        )}
      </div>

      {/* Modal chọn đích sửa đổi (Change Target Modal) */}
      {showTargetModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div ref={targetDialog} className="bg-white rounded-xl max-w-md w-full p-4 space-y-3 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Chỉ định đích sửa đổi (STEM Change Target)
              </h3>
              <button onClick={() => setShowTargetModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600 leading-snug">
              Xác định phạm vi tác giả cần chỉnh sửa kèm mã idempotencyKey phiên làm việc:
            </p>

            <div>
              <label className="block text-[11px] font-bold text-slate-800 mb-1">
                Lý do yêu cầu sửa đổi (sẽ gửi cho Tác giả):
              </label>
              <textarea
                rows={3}
                maxLength={4000} value={changeTargetNote}
                onChange={(e) => setChangeTargetNote(e.target.value)}
                placeholder="Ghi rõ nội dung tác giả cần chỉnh sửa trong kịch bản hoặc hồ sơ STEM..."
                className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:ring-1 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setShowTargetModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={decisionPending || !stemData || Boolean(apiError)}
                onClick={handleTriggerChangeRequest}
                className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs transition-colors"
              >
                {decisionPending ? 'Đang gửi…' : 'Xác nhận yêu cầu sửa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
