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
import { formatCatalogOptionLabel, stemErrorTitle } from './stemLabels';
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
  /** True when the current review phase (SCRIPT or VIDEO) has already been approved/published. */
  phaseCompleted?: boolean;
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

export const JUDGMENT_LABELS: Record<
  StemCriterion['judgment'],
  { label: string; badge: string; accent: string; activePill: string }
> = {
  ADEQUATE: {
    label: 'Đạt yêu cầu',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accent: 'border-l-emerald-500',
    activePill: 'bg-emerald-50 border-emerald-400 font-bold text-emerald-900',
  },
  NEEDS_CHANGES: {
    label: 'Cần chỉnh sửa',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    accent: 'border-l-amber-500',
    activePill: 'bg-amber-50 border-amber-400 font-bold text-amber-900',
  },
  NOT_ASSESSED: {
    label: 'Chưa đánh giá',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    accent: 'border-l-slate-300',
    activePill: 'bg-slate-100 border-slate-400 font-semibold text-slate-800',
  },
  NOT_APPLICABLE: {
    label: 'Không áp dụng',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
    accent: 'border-l-slate-400',
    activePill: 'bg-slate-100 border-slate-400 font-semibold text-slate-800',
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
  phaseCompleted = false,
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
  const [carriedNotice, setCarriedNotice] = useState<string | null>(null);

  const storageKeyFor = (targetPhase: 'SCRIPT' | 'VIDEO') =>
    `stemotion_rubric_cache:${scriptId}:${versionId}:${targetPhase}`;

  const readCachedCriteria = (targetPhase: 'SCRIPT' | 'VIDEO'): StemCriterion[] | null => {
    try {
      const raw = window.localStorage.getItem(storageKeyFor(targetPhase));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const writeCachedCriteria = (targetPhase: 'SCRIPT' | 'VIDEO', criteria: StemCriterion[]) => {
    try {
      const hasAny = criteria.some((c) => c.rationale?.trim() || c.judgment !== 'NOT_ASSESSED');
      if (hasAny) {
        window.localStorage.setItem(storageKeyFor(targetPhase), JSON.stringify(criteria));
      }
    } catch {
      // Ignore storage quota or private-mode errors
    }
  };

  useEffect(() => {
    if (!assessment?.criteria?.length) return;
    writeCachedCriteria(phase, assessment.criteria);
  }, [assessment?.criteria, phase, scriptId, versionId]);

  const savedScriptCriteria = phase === 'VIDEO' && !phaseCompleted ? readCachedCriteria('SCRIPT') : null;
  const savedCompletedCriteria = phaseCompleted ? readCachedCriteria(phase) : null;
  const isReadOnly = !isReviewerActive || phaseCompleted;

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

  const handleCarryFromScriptReview = () => {
    if (!assessment || !savedScriptCriteria || isReadOnly || decisionPending || loadingStem || Boolean(apiError) || !stemData) return;
    const byKey = new Map(savedScriptCriteria.map((c) => [c.key, c]));
    let copied = 0;
    const nextCriteria = criteriaDefs.map((d) => {
      const prev = byKey.get(d.key);
      if (prev && (prev.rationale?.trim() || prev.judgment !== 'NOT_ASSESSED')) {
        copied += 1;
        return {
          key: d.key,
          judgment: prev.judgment,
          rationale: prev.rationale || '',
          evidenceIds: [],
        };
      }
      const existing = assessment.criteria.find((c) => c.key === d.key);
      return existing ?? { key: d.key, judgment: 'NOT_ASSESSED' as const, rationale: '', evidenceIds: [] };
    });
    onAssessmentChange({
      ...assessment,
      idempotencyKey: stemMutationKey(),
      criteria: nextCriteria,
    });
    setCarriedNotice(`Đã tải lại nhận xét từ vòng duyệt Kịch bản cho ${copied} tiêu chí. Hãy đối chiếu với video thực tế trước khi gửi duyệt.`);
  };

  const handleMarkAllAdequate = () => {
    if (!assessment || isReadOnly || decisionPending || loadingStem || Boolean(apiError) || !stemData) return;
    const byKey = new Map(assessment.criteria.map((c) => [c.key, c]));
    onAssessmentChange({
      ...assessment,
      idempotencyKey: stemMutationKey(),
      criteria: criteriaDefs.map((d) => {
        const existing = byKey.get(d.key);
        return existing
          ? { ...existing, judgment: 'ADEQUATE' }
          : { key: d.key, judgment: 'ADEQUATE', rationale: '', evidenceIds: [] };
      }),
    });
  };

  const progressPct = criteriaDefs.length > 0 ? Math.round((completed / criteriaDefs.length) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
    <aside
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-slate-50 shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-xs"
      aria-label="STEM Rubric QA Drawer"
    >
      {/* Header */}
      <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50/90 via-white to-white border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-sm text-slate-900">Rubric Thẩm Định STEM</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                Bản nháp
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Đề xuất giao diện bản nháp; chưa phải rubric P2 đã khóa/chuyên môn đã thẩm định
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
          title="Đóng bảng thẩm định"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Ranh giới phân quyền / Check ghế REVIEWER active (P4-Q04) */}
      {phaseCompleted && (
        <div role="status" className="bg-emerald-50 border-b border-emerald-200 px-5 py-2.5 text-emerald-900 flex items-center gap-2.5 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="font-bold text-xs">
              Đã hoàn tất thẩm định Rubric cho vòng {phase === 'VIDEO' ? 'Duyệt Video' : 'Duyệt Kịch Bản'}
            </span>
            <p className="text-[11px] text-emerald-800">
              {phase === 'VIDEO' ? 'Video này đã được phê duyệt' : 'Kịch bản này đã được phê duyệt'}. Bảng dưới đây chỉ hiển thị để đối chiếu, không cần chấm lại.
            </p>
          </div>
        </div>
      )}
      {!isReviewerActive && !phaseCompleted && (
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
        <div className="px-5 py-2.5 bg-white border-b border-slate-200 flex items-center gap-2 text-[11px] shrink-0">
          <span className="font-semibold text-slate-600 shrink-0">Bộ tiêu chí:</span>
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
            className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 font-semibold text-xs focus:outline-none focus:border-indigo-500"
          >
            <option value="">Chưa chọn rubric</option>
            {rubricCatalog.map(r => (
              <option key={r.id} value={r.id}>
                {formatCatalogOptionLabel(r)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="px-5 py-1.5 bg-slate-100/80 text-[10px] text-slate-500 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span>{phase === 'VIDEO' ? 'Mã kiểm tra bản dựng:' : 'Mã kiểm tra kịch bản:'}</span>
        <code className="font-mono text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700">
          {assessment?.expectedFingerprint ? `${assessment.expectedFingerprint.slice(0, 12)}…` : 'Chờ máy chủ cấp'}
        </code>
      </div>
      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 bg-white shrink-0 text-slate-600 font-semibold text-xs">
        <button
          onClick={() => setActiveTab('RUBRIC')}
          className={`flex-1 py-2.5 text-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'RUBRIC'
              ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40 font-bold'
              : 'border-transparent hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          Tiêu Chí Rubric ({criteriaDefs.length})
        </button>
        <button
          onClick={() => setActiveTab('BRIEF_VIEW')}
          className={`flex-1 py-2.5 text-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'BRIEF_VIEW'
              ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40 font-bold'
              : 'border-transparent hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          Hồ Sơ Tác Giả Đã Khai
        </button>
      </div>

      {/* Main Drawer Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar">
        {activeTab === 'RUBRIC' ? (
          <>
            {!isReadOnly && stemData && !apiError && criteriaDefs.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2">
                  <span className="text-[11px] text-slate-600 font-medium">
                    Tiến độ chấm: <b className="text-slate-900">{completed}/{criteriaDefs.length}</b> tiêu chí
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {savedScriptCriteria && savedScriptCriteria.length > 0 && (
                      <button
                        type="button"
                        disabled={decisionPending || loadingStem}
                        onClick={handleCarryFromScriptReview}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        ↻ Lấy nhận xét từ vòng Kịch bản
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={decisionPending || loadingStem}
                      onClick={handleMarkAllAdequate}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      ✓ Chọn tất cả "Đạt yêu cầu"
                    </button>
                  </div>
                </div>
                {carriedNotice && (
                  <p role="status" className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900">
                    {carriedNotice}
                  </p>
                )}
              </div>
            )}
            {/* Criteria Evaluation List */}
            <div className="space-y-3">
              {criteriaDefs.map((crit, idx) => {
                const cachedDone = savedCompletedCriteria?.find((c) => c.key === crit.key);
                const current = assessment?.criteria?.find((c) => c.key === crit.key) ?? cachedDone;
                const currentJudgment =
                  current?.judgment && current.judgment !== 'NOT_ASSESSED'
                    ? current.judgment
                    : cachedDone?.judgment || (phaseCompleted ? 'ADEQUATE' : 'NOT_ASSESSED');
                const currentRationale = current?.rationale || cachedDone?.rationale || '';
                const hasRationale = currentRationale.trim().length > 0;
                const judgmentMeta = JUDGMENT_LABELS[currentJudgment];

                return (
                  <div
                    key={crit.key}
                    className={`p-3.5 bg-white border border-slate-200 border-l-4 ${judgmentMeta.accent} rounded-xl shadow-2xs space-y-2.5 hover:border-slate-300 transition-colors`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono text-indigo-600 font-bold">Tiêu chí #{idx + 1}</span>
                        <h4 className="font-bold text-slate-900 text-xs leading-snug mt-0.5">{crit.label}</h4>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold shrink-0 whitespace-nowrap ${judgmentMeta.badge}`}
                      >
                        {judgmentMeta.label}
                      </span>
                    </div>

                    {crit.description && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">{crit.description}</p>
                    )}

                    {/* Radio Options */}
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      {(['ADEQUATE', 'NEEDS_CHANGES', 'NOT_ASSESSED', 'NOT_APPLICABLE'] as StemCriterion['judgment'][]).map(
                        (judgmentOption) => (
                          <label
                            key={judgmentOption}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                              currentJudgment === judgmentOption
                                ? JUDGMENT_LABELS[judgmentOption].activePill
                                : 'bg-slate-50/80 border-slate-200 text-slate-600 hover:bg-slate-100'
                            } ${!isReviewerActive ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <input
                              type="radio"
                              name={`judgment_${crit.key}`}
                              value={judgmentOption}
                              checked={currentJudgment === judgmentOption}
                              disabled={isReadOnly || loadingStem || Boolean(apiError) || !stemData || decisionPending}
                              onChange={() => handleJudgmentChange(crit.key, judgmentOption)}
                              className="text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                            />
                            <span className="truncate">{JUDGMENT_LABELS[judgmentOption].label}</span>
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
                    <div className="pt-0.5">
                      <input
                        type="text"
                        maxLength={4000} aria-label={`Lý do ${crit.key}`} placeholder="Nhận xét / lý do đánh giá tiêu chí này..."
                        value={currentRationale}
                        disabled={isReadOnly || loadingStem || Boolean(apiError) || !stemData || decisionPending}
                        onChange={(e) => handleRationaleChange(crit.key, e.target.value)}
                        className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 disabled:bg-slate-100 transition-colors ${
                          hasRationale ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200 bg-white'
                        }`}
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
      <div className="p-4 bg-white border-t border-slate-200 shrink-0 space-y-2.5 shadow-xs">
        {phaseCompleted ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Đã thẩm định đạt cho vòng {phase === 'VIDEO' ? 'Video' : 'Kịch bản'}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        ) : (
        <>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700">
              Đã hoàn tất {completed}/{criteriaDefs.length} tiêu chí
            </span>
            <span className="font-bold text-emerald-700">{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-500 leading-snug">
            {strictMode ? 'Chọn mức đánh giá và nhập nhận xét cho từng tiêu chí để mở khóa nút duyệt.' : 'Nhập nhận xét cho từng tiêu chí.'}
          </p>
        </div>

        {onApproveWithAssessment && isReviewerActive && (
          <button
            type="button"
            disabled={approvalBlocked || Boolean(staleFingerprintError) || isReloadingLatest || decisionPending || loadingStem || Boolean(apiError) || !assessment || completed !== criteriaDefs.length || (strictMode && !assessment.rubricVersionId) || (phase === 'VIDEO' && compositionRevision === undefined)}
            onClick={() => void onApproveWithAssessment()}
            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{decisionPending ? 'Đang gửi quyết định…' : phase === 'VIDEO' ? 'Duyệt video và gửi phiếu chấm' : 'Duyệt kịch bản và gửi phiếu chấm'}</span>
          </button>
        )}
        {/* Change Target Trigger Button (P4-Q04) */}
        {onRequestChangesWithTarget && isReviewerActive && (
          <button
            onClick={() => setShowTargetModal(true)}
            disabled={decisionPending || !stemData || Boolean(apiError)}
            className="w-full py-2 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
            <span>Yêu cầu chỉnh sửa theo tiêu chí</span>
          </button>
        )}
        </>
        )}
      </div>

      {/* Modal chọn đích sửa đổi (Change Target Modal) */}
      {showTargetModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div ref={targetDialog} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Yêu cầu chỉnh sửa hồ sơ & kịch bản STEM
              </h3>
              <button onClick={() => setShowTargetModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600 leading-relaxed">
              Ghi rõ các điểm chưa đạt theo tiêu chí Rubric để tác giả chỉnh sửa và nộp duyệt lại:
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
    </div>
  );
};
