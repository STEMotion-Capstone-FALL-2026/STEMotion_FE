import { inferEducationLevelFromGrade } from '../../lib/stemCurriculum';
import React, { useState, useEffect, useRef } from 'react';
import { Layers } from 'lucide-react';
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
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { Select } from '../ui/Select';
import { Empty, Loading } from '../ui/States';

const COMPONENT_LABELS: Record<string, string> = { S: 'Khoa học', T: 'Công nghệ', E: 'Kỹ thuật', M: 'Toán học' };

const CONTEXT_LABELS: Record<string, string> = {
  IN_CLASS_SCREEN: 'Chiếu chung trong lớp',
  GROUP_PRACTICE: 'Thực hành nhóm',
};

const CHANNEL_LABELS: Record<string, string> = {
  DEPARTMENT_LIBRARY: 'Thư viện video',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Which task or scene a piece of evidence points at, by its number in the brief and never by its key. */
const formatEvidenceRef = (e: StemEvidence, tasks: { key: string }[] = []): string | null => {
  const task = e.taskKey ? tasks.findIndex((t) => t.key === e.taskKey) : -1;
  if (task >= 0) return `Nhiệm vụ ${task + 1}`;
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
  /** The project's grade; the rubric of that education level is chosen first. */
  gradeLevel?: string;
  assessment: StemAssessment | null;
  onAssessmentChange: (assessment: StemAssessment) => void;
  onRequestChangesWithTarget?: (changeTarget: StemChangeTarget, note: string) => Promise<void | boolean>;
  onApproveWithAssessment?: () => Promise<void | boolean>;
  strictMode?: boolean;
  approvalBlocked?: boolean;
  /** True when the current review phase (SCRIPT or VIDEO) has already been approved/published. */
  phaseCompleted?: boolean;
  /** True when the current review phase is actively awaiting Reviewer decision (IN_REVIEW or IN_QA). */
  phaseReviewable?: boolean;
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
    label: 'Khoa học (S): khám phá, bản chất hiện tượng',
    description: 'Nội dung có làm rõ câu hỏi khoa học, dữ kiện thực nghiệm hoặc hiện tượng tự nhiên không?',
  },
  {
    key: 'CRIT_TECH_APPLICATION',
    label: 'Công nghệ (T): ứng dụng, công cụ số',
    description: 'Có sử dụng công cụ mô phỏng số, đo đạc hoặc thiết bị công nghệ hỗ trợ bài học không?',
  },
  {
    key: 'CRIT_ENG_DESIGN',
    label: 'Kỹ thuật (E): quy trình thiết kế, giải pháp',
    description: 'Học sinh có được tiếp cận bước thiết kế, thử nghiệm, tối ưu hóa giải pháp kỹ thuật không?',
  },
  {
    key: 'CRIT_MATH_REASONING',
    label: 'Toán học (M): mô hình hóa, tính toán định lượng',
    description: 'Có áp dụng công thức, đồ thị, ước lượng dữ liệu hoặc phân tích định lượng không?',
  },
  {
    key: 'CRIT_INTERDISCIPLINARY',
    label: 'Tích hợp liên môn và bối cảnh thực tiễn',
    description: 'Sự kết hợp giữa các lĩnh vực có tự nhiên, gắn với bối cảnh lớp học/thực tiễn đã khai báo không?',
  },
  {
    key: 'CRIT_PEDAGOGY',
    label: 'Tính sư phạm, chuẩn đầu ra và nhiệm vụ học sinh',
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

export const JUDGMENT_LABELS: Record<StemCriterion['judgment'], { label: string; tone: 'success' | 'danger' | 'neutral'; accent: string }> = {
  ADEQUATE: { label: 'Đạt yêu cầu', tone: 'success', accent: 'border-l-emerald-500' },
  NEEDS_CHANGES: { label: 'Cần sửa', tone: 'danger', accent: 'border-l-rose-500' },
  NOT_ASSESSED: { label: 'Chưa chấm', tone: 'neutral', accent: 'border-l-slate-300' },
  NOT_APPLICABLE: { label: 'Không áp dụng', tone: 'neutral', accent: 'border-l-slate-400' },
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
  gradeLevel,
  assessment,
  onAssessmentChange,
  onRequestChangesWithTarget,
  onApproveWithAssessment,
  strictMode = false,
  approvalBlocked = false,
  phaseCompleted = false,
  phaseReviewable = true,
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
  const isReadOnly = !isReviewerActive || !phaseReviewable || phaseCompleted;

  const [apiError,setApiError]=useState<unknown>(null);
  const [reload,setReload]=useState(0);
  const callback=useRef(onAssessmentChange);callback.current=onAssessmentChange;
  const assessmentRef=useRef(assessment);assessmentRef.current=assessment;
  const preservedRef=useRef(preservedRationales);preservedRef.current=preservedRationales;
  const requestKey=useRef<{payload:string;key:string}|null>(null);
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
      const level = inferEducationLevelFromGrade(gradeLevel) ?? inferEducationLevelFromGrade(data.brief?.gradeKey);
      const levelRubricId = (rubrics.find((r) => level && r.data?.levelCode === level) ?? rubrics[0])?.id ?? null;
      const defaultRubricId = data.brief?.policyVersionId ?
        (policyRubricId ?? rubrics.find(r => r.id === data.brief?.policyVersionId || r.parentId === data.brief?.policyVersionId)?.id ?? levelRubricId)
        : levelRubricId;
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
  },[isOpen,scriptId,versionId,scriptRevision,phase,compositionRevision,isReviewerActive,gradeLevel,reload,refreshKey]);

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

  const locked = isReadOnly || loadingStem || Boolean(apiError) || !stemData || decisionPending;
  const what = phase === 'VIDEO' ? 'video' : 'kịch bản';
  const evidenceLine = (e: StemEvidence) => {
    const ref = formatEvidenceRef(e, stemData?.brief?.studentTasks);
    return <><b>{COMPONENT_LABELS[e.component] ?? e.component}</b>{ref ? ` (${ref})` : ''}: {e.explanation}</>;
  };
  /** Why "Duyệt" cannot be pressed yet. */
  const waiting = approvalBlocked || Boolean(staleFingerprintError) || isReloadingLatest || loadingStem || Boolean(apiError) || !assessment
    || completed !== criteriaDefs.length || (strictMode && !assessment.rubricVersionId) || (phase === 'VIDEO' && compositionRevision === undefined);
  const openLatest = () => (onReloadLatest ? onReloadLatest() : setReload((n) => n + 1));

  return (
    <>
      <Dialog title="Bảng chấm STEM" icon={Layers} size="lg" onClose={onClose} closeLabel="Đóng bảng chấm" bodyClassName="space-y-3"
        description="Chọn mức cho từng tiêu chí và ghi lý do. Writer và Producer đọc được phần này."
        toolbar={
          <div className="space-y-2">
            {rubricCatalog.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-semibold text-slate-800">Bộ tiêu chí</span>
                <Select aria-label="Bộ tiêu chí" className="min-w-0 flex-1" placeholder="Chưa chọn" value={assessment?.rubricVersionId ?? ''} disabled={locked}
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
                  }}>
                  <option value="">Chưa chọn</option>
                  {rubricCatalog.map(r => <option key={r.id} value={r.id}>{formatCatalogOptionLabel(r)}</option>)}
                </Select>
              </div>
            )}
            <div className="tabs" role="tablist">
              <button type="button" role="tab" aria-selected={activeTab === 'RUBRIC'} onClick={() => setActiveTab('RUBRIC')} className="tab">Tiêu chí ({criteriaDefs.length})</button>
              <button type="button" role="tab" aria-selected={activeTab === 'BRIEF_VIEW'} onClick={() => setActiveTab('BRIEF_VIEW')} className="tab">Hồ sơ STEM của người viết</button>
            </div>
          </div>
        }
        footer={phaseCompleted ? <button type="button" onClick={onClose} className="btn btn-secondary">Đóng</button> : <>
          <p role="status" className="mr-auto min-w-0 flex-1 basis-40 text-[13px] text-slate-600">
            Đã chấm {completed}/{criteriaDefs.length} tiêu chí{completed < criteriaDefs.length ? (strictMode ? '. Chấm đủ và ghi nhận xét thì mới duyệt được.' : '.') : '.'}
          </p>
          {onRequestChangesWithTarget && isReviewerActive && (
            <button type="button" onClick={() => setShowTargetModal(true)} disabled={decisionPending || !stemData || Boolean(apiError)} className="btn btn-warn">Yêu cầu sửa</button>
          )}
          {onApproveWithAssessment && isReviewerActive && (
            <button type="button" disabled={waiting || decisionPending} onClick={() => void onApproveWithAssessment()} className="btn btn-primary">
              {decisionPending ? 'Đang gửi quyết định…' : `Duyệt ${what} và gửi phiếu chấm`}
            </button>
          )}
        </>}>
        <div data-fingerprint={assessment?.expectedFingerprint ?? ''} className="space-y-3">
          {phaseCompleted && (
            savedCompletedCriteria?.length
              ? <Notice tone="success" title={`Đã chấm xong vòng duyệt ${what}.`}>Bảng này chỉ để đối chiếu, không cần chấm lại.</Notice>
              : <Notice tone="info" title={`Vòng duyệt ${what} đã kết thúc.`}>Không có phiếu chấm STEM nào lưu trên trình duyệt này, nên các tiêu chí để “Chưa chấm”.</Notice>
          )}
          {/* Only an active Reviewer seat may score (P4-Q04). */}
          {!isReviewerActive && !phaseCompleted && (
            <Notice tone="info">Chỉ Reviewer của không gian làm việc này mới chấm được. Bạn chỉ xem được bảng chấm.</Notice>
          )}
          {isReviewerActive && !phaseReviewable && !phaseCompleted && (
            <Notice tone="info">Giai đoạn này hiện chưa ở trạng thái chờ duyệt nên bảng chấm đang khóa chỉnh sửa.</Notice>
          )}
          {Boolean(staleFingerprintError) && !staleNoticeDismissed && (
            <StemErrorNotice inline error={staleFingerprintError} phase={phase} reloading={isReloadingLatest} reloadError={staleReloadError} onReload={openLatest} onDismiss={onDismissStaleNotice} />
          )}
          {Boolean(staleFingerprintError) && staleNoticeDismissed && (
            <Notice tone="warn" action={<>
              {onReopenStaleNotice && <button type="button" onClick={onReopenStaleNotice} className="btn btn-ghost btn-sm">Xem chi tiết</button>}
              <button type="button" disabled={isReloadingLatest} onClick={openLatest} className="btn btn-primary btn-sm">{isReloadingLatest ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}</button>
            </>}>{phase === 'VIDEO' ? 'Bản dựng' : 'Kịch bản'} đã thay đổi. Cần mở bản mới nhất.</Notice>
          )}
          {recheckAfterReloadNotice && !staleFingerprintError && (
            <Notice tone="info" title="Đã mở bản mới nhất. Hãy kiểm tra lại nội dung và chọn mức đánh giá trước khi gửi duyệt."
              action={onClearRecheckNotice && <button type="button" onClick={onClearRecheckNotice} className="btn btn-secondary btn-sm">Đã hiểu</button>}>
              {preservedMatchedCount > 0 && <p>Đã giữ lại nhận xét bạn đã gõ cho <b>{preservedMatchedCount} tiêu chí</b> để tham khảo.</p>}
              {unmatchedPreservedRationales.length > 0 && (
                <div className="mt-1 space-y-1">
                  <p className="font-semibold">Nhận xét cũ của tiêu chí đã đổi, chỉ để tham khảo:</p>
                  {unmatchedPreservedRationales.map((item) => <p key={item.key}>{item.rationale}</p>)}
                </div>
              )}
            </Notice>
          )}
          <StemErrorNotice error={apiError} phase={phase} onReload={() => setReload(n => n + 1)} />
          {loadingStem && <Loading what="hồ sơ STEM" />}
        </div>

        {activeTab === 'RUBRIC' ? (
          <>
            {!isReadOnly && stemData && !apiError && savedScriptCriteria && savedScriptCriteria.length > 0 && (
              <button type="button" disabled={decisionPending || loadingStem} onClick={handleCarryFromScriptReview} className="btn btn-secondary btn-sm">Lấy nhận xét từ vòng kịch bản</button>
            )}
            {carriedNotice && <Notice tone="info">{carriedNotice}</Notice>}
            {criteriaDefs.map((crit, idx) => {
              const cachedDone = savedCompletedCriteria?.find((c) => c.key === crit.key);
              const current = assessment?.criteria?.find((c) => c.key === crit.key) ?? cachedDone;
              const currentJudgment =
                current?.judgment && current.judgment !== 'NOT_ASSESSED'
                  ? current.judgment
                  : cachedDone?.judgment || 'NOT_ASSESSED';
              const currentRationale = current?.rationale || cachedDone?.rationale || '';
              return (
                <section key={crit.key} aria-label={`Tiêu chí ${idx + 1}`} className={`space-y-2.5 rounded-lg border border-l-4 border-slate-200 bg-white p-3.5 ${JUDGMENT_LABELS[currentJudgment].accent}`}>
                  <h3 className="font-semibold text-slate-900">{idx + 1}. {crit.label}</h3>
                  {crit.description && <p className="text-slate-700">{crit.description}</p>}
                  <div role="radiogroup" aria-label={`Mức đánh giá: ${crit.label}`} className="flex flex-wrap gap-2">
                    {(['ADEQUATE', 'NEEDS_CHANGES', 'NOT_APPLICABLE', 'NOT_ASSESSED'] as StemCriterion['judgment'][]).map((option) => (
                      <label key={option} className={`check-row rounded-lg border px-2.5 py-1.5 ${currentJudgment === option ? 'border-brand-500 bg-brand-50 font-semibold' : 'border-slate-200 hover:border-slate-300'} ${locked ? 'cursor-not-allowed text-slate-600' : ''}`}>
                        <input type="radio" name={`judgment_${crit.key}`} value={option} checked={currentJudgment === option} disabled={locked}
                          onChange={() => handleJudgmentChange(crit.key, option)} className="check" />
                        {JUDGMENT_LABELS[option].label}
                      </label>
                    ))}
                  </div>
                  <input type="text" maxLength={4000} name={`rationale_${crit.key}`} aria-label={`Lý do: ${crit.label}`} placeholder="Nhận xét, lý do đánh giá tiêu chí này"
                    value={currentRationale} disabled={locked} onChange={(e) => handleRationaleChange(crit.key, e.target.value)} className="field" />
                  {evidenceList.some((e) => e.id) && (
                    <fieldset disabled={locked} className="space-y-1.5">
                      <legend className="field-label">Minh chứng tham chiếu</legend>
                      {evidenceList.filter((e) => e.id).map((e) => (
                        <label key={e.id} className="flex cursor-pointer items-start gap-2 text-slate-800">
                          <input type="checkbox" className="check mt-0.5" checked={current?.evidenceIds.includes(e.id!) ?? false}
                            onChange={(event) => updateCriterion(crit.key, {
                              evidenceIds: event.target.checked
                                ? [...(current?.evidenceIds ?? []), e.id!]
                                : current?.evidenceIds.filter((id) => id !== e.id) ?? [],
                            })} />
                          <span className="min-w-0">{evidenceLine(e)}</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                </section>
              );
            })}
          </>
        ) : loadingStem ? null
          : stemError ? <Notice tone="error">{stemError}</Notice>
          : !brief ? <Empty title="Kịch bản này chưa có hồ sơ STEM." />
          : (
            <div className="space-y-4">
              <section>
                <h3 className="heading-section">Bối cảnh</h3>
                <p>Bối cảnh chính: {brief.context?.primary?.key ? CONTEXT_LABELS[brief.context.primary.key] ?? brief.context.primary.key : 'Chưa chọn'}</p>
                <p>Kênh triển khai: {brief.distributionChannels?.length ? brief.distributionChannels.map((ch) => CHANNEL_LABELS[ch] ?? ch).join(', ') : 'Chưa chọn'}</p>
              </section>
              <section>
                <h3 className="heading-section">Đóng góp S, T, E, M</h3>
                {brief.contributions?.map((c) => <p key={c.component}><b>{COMPONENT_LABELS[c.component] ?? c.component}:</b> {c.explanation || 'Chưa ghi'}</p>)}
              </section>
              <section>
                <h3 className="heading-section">Minh chứng phân cảnh ({evidenceList.length})</h3>
                {evidenceList.length > 0
                  ? <ul className="space-y-1">{evidenceList.map((ev, i) => <li key={i}>{evidenceLine(ev)}</li>)}</ul>
                  : <p className="text-slate-600">Chưa liên kết phân cảnh nào.</p>}
              </section>
            </div>
          )}
      </Dialog>

      {/* Where the changes are wanted (P4-Q04). */}
      {showTargetModal && (
        <Dialog title="Yêu cầu sửa hồ sơ và kịch bản STEM" label="Yêu cầu chỉnh sửa STEM" onClose={() => setShowTargetModal(false)} busy={decisionPending}
          footer={<>
            <button type="button" onClick={() => setShowTargetModal(false)} className="btn btn-secondary">Hủy</button>
            <button type="button" disabled={!stemData || Boolean(apiError) || !changeTargetNote.trim()} onClick={handleTriggerChangeRequest} className="btn btn-primary">{decisionPending ? 'Đang gửi…' : 'Gửi yêu cầu sửa'}</button>
          </>}>
          <label className="block">
            <span className="field-label field-required">Các điểm chưa đạt</span>
            <textarea rows={4} maxLength={4000} value={changeTargetNote} onChange={(e) => setChangeTargetNote(e.target.value)}
              placeholder="Ghi rõ nội dung Writer cần sửa trong kịch bản hoặc hồ sơ STEM" className="field" />
          </label>
        </Dialog>
      )}
    </>
  );
};
