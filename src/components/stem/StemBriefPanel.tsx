import type { AppToastType } from '../../lib/toast';
import { useState, useEffect, useCallback, useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import { getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import { formatErrorForUser } from '../../lib/errorMessages';
import {
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  ListOrdered,
} from 'lucide-react';
import {
  StemBrief,
  StemEvidence,
  StemValidationFinding,
  StemViewResponse,
  SceneData,
  LegacySuggestion,
  ContextEntry,
  CatalogVersionEntry,
} from '../../types/stem';
import { scriptService } from '../../services/scriptService';
import { sceneSaveQueue } from '../../services/sceneSaveQueue';
import { emptyStemBrief, stemMutationKey, stemError } from '../../services/stemClient';
import { parseGradeNumber } from '../../lib/stemCurriculum';
import { StemErrorNotice } from './StemErrorNotice';
import type { CurriculumOutcome } from '../../services/curriculumService';
import {
  UNKNOWN_LABEL,
  contextLabel,
  fieldLabel,
  findingMessage,
  severityLabel,
  resolveFindingTarget,
  type StemBriefTab,
} from './stemLabels';
import { StemLearningFields, StemCatalogFields } from './StemLearningFields';
import { ReqStar, StemRequired } from './ReqStar';
import { Disclosure } from '../ui/Disclosure';
import { Notice } from '../ui/Notice';
import { Select } from '../ui/Select';
import { Empty, Loading, Spinner } from '../ui/States';

export interface StemProgressSummary {
  effectiveMode: string;
  missingCount: number;
  isLoaded: boolean;
  readiness: string;
}

export interface StemBriefPanelProps {
  projectId: string;
  versionId: string;
  scriptRevision: number;
  scenes: SceneData[];
  isWriter: boolean;
  workspaceId: string;
  effectiveMode?: string;
  scriptGradeLevel?: string;
  scriptSubject?: string;
  /** The requirement the project teaches; the backend then fills policy, grade, main subject and outcome. */
  curriculum?: CurriculumOutcome | null;
  onEvidenceChange?: (evidence: StemEvidence[]) => void;
  onBriefSaved?: (brief: StemBrief) => void;
  onProgressChange?: (summary: StemProgressSummary) => void;
  onSaveAndReturnToSubmit?: () => void;
  showToast: (message: string, type?: AppToastType) => void;
}

const PRIMARY_CONTEXT_OPTIONS: { key: 'IN_CLASS_SCREEN' | 'GROUP_PRACTICE'; label: string; desc: string }[] = [
  { key: 'IN_CLASS_SCREEN', label: 'Chiếu chung trong lớp', desc: 'Chiếu trên màn hình lớp học, có điểm dừng thảo luận' },
  { key: 'GROUP_PRACTICE', label: 'Thực hành nhóm', desc: 'Học sinh thực hành theo nhóm, có đo lường và vật liệu' },
];

export interface StemBriefHandle {
  assertSubmitReady: () => void;
  saveForSubmit: () => Promise<StemViewResponse>;
  /** Saves edits not saved yet; an untouched panel is left as it is. */
  saveChanges: () => Promise<void>;
  focusFinding: (finding: Pick<StemValidationFinding, 'ruleId' | 'field'>) => void;
}

const TAB_ORDER: StemBriefTab[] = ['OVERVIEW', 'CONTEXT', 'OBJECTIVES', 'STEPS', 'EVIDENCE'];

function suggestStemComponentForScene(scene: SceneData): 'S' | 'T' | 'E' | 'M' {
  switch (scene.type) {
    case 'MATH_FORMULA':
    case 'GEOMETRY_SPACE':
    case 'DATA_CHART':
      return 'M';
    case 'ALGORITHM_WALKTHROUGH':
      return 'T';
    case 'PROCESS_TIMELINE':
      return 'E';
    default:
      return 'S';
  }
}

function buildStarterEvidenceFromScenes(scenes: SceneData[]): StemEvidence[] {
  return scenes.slice(0, 8).map((sc, idx) => {
    const comp = suggestStemComponentForScene(sc);
    const snippet = (sc.narration || '').replace(/\s+/g, ' ').trim().slice(0, 110);
    const title = sc.title?.trim() || `Cảnh #${idx + 1}`;
    return {
      sceneId: sc.id,
      taskKey: null,
      objectiveKey: null,
      component: comp,
      explanation: snippet ? `${title}: ${snippet}` : '',
    };
  });
}

/** Before the first save the form already shows what the requirement decides; the backend stores the same. */
function startingBrief(curriculum?: CurriculumOutcome | null): StemBrief {
  if (!curriculum) return emptyStemBrief();
  const subject = curriculum.grade <= 5 && curriculum.subject === 'Physics' ? 'Science' : curriculum.subject;
  return { ...emptyStemBrief(), gradeKey: `GRADE_${curriculum.grade}`, subjectKeys: [subject] };
}

/** Compute live per-tab blocking missing counts mirroring StemValidator.java rules. */
function computeTabMissingCounts(
  brief: StemBrief,
  evidence: StemEvidence[],
  scenes: SceneData[],
  hasCurriculum: boolean
): Record<StemBriefTab, number> {
  const blank = (s?: string | null) => !s || !s.trim();
  const stdKeys: string[] = STANDARD_STEM_STEPS.map((s) => s.key);

  let overview = 0;
  // The policy follows the grade, and a chosen requirement gives grade and outcome: the backend fills them on save.
  if (!hasCurriculum && (!brief.gradeKey || brief.outcomeIds.length === 0)) overview++;
  if (blank(brief.scopeOfClip) || blank(brief.safetyNotes)) overview++;

  let context = 0;
  if (!brief.context.primary) context++;
  const seenCtx = new Set<string>(brief.context.primary ? [brief.context.primary.key] : []);
  let secondaryInvalid = false;
  for (const sec of brief.context.secondary) {
    if (seenCtx.has(sec.key) || blank(sec.condition) || blank(sec.adaptations)) {
      secondaryInvalid = true;
      break;
    }
    seenCtx.add(sec.key);
  }
  if (secondaryInvalid) context++;

  let objectives = 0;
  const objectivesIncomplete =
    brief.objectives.length === 0 ||
    brief.objectives.some((o) => blank(o.learnerAction) || blank(o.observableEvidence) || (!hasCurriculum && !o.outcomeId));
  if (objectivesIncomplete) objectives++;
  const declaredContexts = new Set<string>([
    ...(brief.context.primary ? [brief.context.primary.key] : []),
    ...brief.context.secondary.map((s) => s.key),
  ]);
  const tasksIncomplete =
    brief.studentTasks.length === 0 ||
    brief.studentTasks.some(
      (t) =>
        blank(t.learnerAction) ||
        blank(t.teacherSupport) ||
        blank(t.materials) ||
        blank(t.safety) ||
        blank(t.assessmentEvidence) ||
        blank(t.executionContextKey) ||
        (declaredContexts.size > 0 && !declaredContexts.has(t.executionContextKey!))
    );
  if (tasksIncomplete) objectives++;

  let steps = 0;
  const briefSteps = brief.steps ?? [];
  const opening = briefSteps.find((s) => s.stepKey === 'OPENING_PROBLEM');
  const openingBound = Boolean(
    opening &&
      ((opening.sceneIds && opening.sceneIds.some((id) => !blank(id))) || !blank(opening.activityKey))
  );
  if (!openingBound) steps++;

  const closing = briefSteps.find((s) => s.stepKey === 'CLOSING_SHARE_REFLECT');
  const closingBound = Boolean(
    closing &&
      ((closing.sceneIds && closing.sceneIds.some((id) => !blank(id))) || !blank(closing.activityKey))
  );
  if (!closingBound) steps++;

  const seenSteps = new Set<string>();
  let lastIdx = -1;
  let orderError = false;
  for (const s of briefSteps) {
    const idx = stdKeys.indexOf(s.stepKey);
    if (idx < 0 || seenSteps.has(s.stepKey) || idx < lastIdx) {
      orderError = true;
      break;
    }
    seenSteps.add(s.stepKey);
    lastIdx = idx;
  }
  if (orderError) steps++;

  const hasOrphanEvidence = evidence.some((ev) => ev.sceneId && !scenes.some((sc) => sc.id === ev.sceneId));
  const evidenceCount = hasOrphanEvidence ? 1 : 0;

  return {
    OVERVIEW: overview,
    CONTEXT: context,
    OBJECTIVES: objectives,
    STEPS: steps,
    EVIDENCE: evidenceCount,
  };
}

/**
 * The lesson steps the group checks. `activity` is where each one sits among the five activities of
 * CV 3089/BGDĐT-GDTrH, part III.1.b; CV 909/BGDĐT-GDTH (primary) sets no number of steps.
 */
export const STANDARD_STEM_STEPS = [
  { key: 'OPENING_PROBLEM', label: '1. Mở đầu, xác định vấn đề', description: 'Nêu một tình huống thực tế để học sinh thấy vì sao cần giải quyết.', activity: 1 },
  { key: 'BACKGROUND_KNOWLEDGE', label: '2. Nghiên cứu kiến thức nền', description: 'Học kiến thức cần dùng để giải quyết vấn đề.', activity: 2 },
  { key: 'PROPOSE_SOLUTION', label: '3. Đề xuất giải pháp', description: 'Học sinh nêu các cách làm có thể.', activity: 2 },
  { key: 'SELECT_SOLUTION', label: '4. Lựa chọn giải pháp', description: 'So sánh các cách làm, chọn một và nêu lý do.', activity: 3 },
  { key: 'BUILD_TEST', label: '5. Chế tạo, thử nghiệm, đánh giá', description: 'Làm sản phẩm mẫu, đo và ghi kết quả.', activity: 4 },
  { key: 'CLOSING_SHARE_REFLECT', label: '6. Chia sẻ, thảo luận, điều chỉnh', description: 'Trình bày sản phẩm, nghe góp ý và cải tiến.', activity: 5 },
] as const;

export const PRIMARY_CV909_STEP_LABELS: Record<string, { label: string; description: string; badge: string }> = {
  OPENING_PROBLEM: {
    label: 'Bước 1 (CV 909): Mở đầu, xác định vấn đề',
    description: 'Nêu tình huống thực tế gần gũi để học sinh tiểu học xác định nhiệm vụ bài học.',
    badge: 'Bước 1 · CV 909',
  },
  BACKGROUND_KNOWLEDGE: {
    label: 'Bước 2 (CV 909): Hình thành kiến thức mới',
    description: 'Khám phá kiến thức nền tảng (Toán, TN&XH / Khoa học, Tin học & Công nghệ) phục vụ bài học.',
    badge: 'Bước 2 · CV 909',
  },
  PROPOSE_SOLUTION: {
    label: 'Bước 3a (CV 909): Luyện tập — Đề xuất ý tưởng thực hành',
    description: 'Gợi mở cách làm sản phẩm hoặc phương án giải quyết nhiệm vụ phù hợp lứa tuổi tiểu học.',
    badge: 'Bước 3 · CV 909',
  },
  SELECT_SOLUTION: {
    label: 'Bước 3b (CV 909): Thực hành — Chuẩn bị vật liệu & cách làm (Tùy chọn)',
    description: 'Chọn vật liệu đơn giản, an toàn và phác thảo cách sắp xếp sản phẩm học tập.',
    badge: 'Bước 3 · Tùy chọn',
  },
  BUILD_TEST: {
    label: 'Bước 3c (CV 909): Thực hành — Làm sản phẩm & Quan sát kết quả',
    description: 'Thực hành lắp ghép hoặc tạo sản phẩm đơn giản, quan sát và kiểm tra kết quả.',
    badge: 'Bước 3 · CV 909',
  },
  CLOSING_SHARE_REFLECT: {
    label: 'Bước 4 (CV 909): Vận dụng, giới thiệu sản phẩm & Chia sẻ',
    description: 'Trưng bày, chia sẻ sản phẩm và liên hệ vận dụng vào đời sống hằng ngày.',
    badge: 'Bước 4 · CV 909',
  },
};

export const StemBriefPanel = forwardRef<StemBriefHandle, StemBriefPanelProps>(({projectId,versionId,scriptRevision,scenes,isWriter,workspaceId,effectiveMode='ADVISORY',scriptGradeLevel,scriptSubject,curriculum=null,onBriefSaved,onEvidenceChange,onProgressChange,onSaveAndReturnToSubmit,showToast},ref) => {
  const [activeTab,setActiveTab]=useState<StemBriefTab>('OVERVIEW');
  const [brief,setBrief]=useState<StemBrief>(emptyStemBrief);
  const [evidence,setEvidence]=useState<StemEvidence[]>([]);
  const [findings,setFindings]=useState<StemValidationFinding[]>([]);
  const [revision,setRevision]=useState(0);
  const [readiness,setReadiness]=useState('INCOMPLETE');
  const [currentMode,setCurrentMode]=useState(effectiveMode);
  const [legacySuggestion,setLegacySuggestion]=useState<LegacySuggestion|null>(null);
  const [isLoading,setIsLoading]=useState(true);
  const [isSaving,setIsSaving]=useState(false);
  const [isValidating,setIsValidating]=useState(false);
  const [isPrefilling,setIsPrefilling]=useState(false);
  const [error,setError]=useState<unknown>(null);
  const [rateLimitCountdown,setRateLimitCountdown]=useState<number|null>(null);
  const [fieldErrors,setFieldErrors]=useState<Record<string,string>>({});
  const [dirty,setDirty]=useState(false);
  const [legacyPending,setLegacyPending]=useState(false);
  const [prefillPending,setPrefillPending]=useState(false);
  const [focusRequest,setFocusRequest]=useState<{tab:StemBriefTab;fieldName?:string;testId?:string;nonce:number}|null>(null);
  const [catalogEntries,setCatalogEntries]=useState<CatalogVersionEntry[]>([]);
  const catalogCache=useRef<CatalogVersionEntry[]|null>(null);
  const autoFilledGradeKey=useRef<string|null>(null);
  const highlightCleanup=useRef<(() => void) | null>(null);
  const root=useRef<HTMLDivElement>(null);
  const loaded=useRef(false);
  const unavailable=useRef(false);
  const loadingPromise=useRef<Promise<void>|null>(null);
  const exists=useRef(false);
  const saving=useRef<Promise<StemViewResponse>|null>(null);
  const snapshot=useRef('');
  const generation=useRef(0);
  const alive=useRef(true);
  const epoch=useRef(0);
  const latest=useRef({brief,evidence,revision,scriptRevision});latest.current={brief,evidence,revision,scriptRevision};
  const mutation=useRef<{body:string;key:string}|null>(null);
  const keyFor=(body:unknown)=>{const text=JSON.stringify(body);if(mutation.current?.body!==text)mutation.current={body:text,key:stemMutationKey()};return mutation.current.key;};
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;epoch.current++;};},[]);
  const fail=(err:unknown)=>{
    if(!alive.current)return;
    const parsed=stemError(err);setError(err);
    if(parsed.status===429)setRateLimitCountdown(parsed.retryAfterSeconds);
    if(parsed.status===400)setFieldErrors({[parsed.field??'request']:parsed.message});
  };
  const loadBrief=useCallback(async()=>{
    const request=++epoch.current;loaded.current=false;unavailable.current=false;setIsLoading(true);setError(null);setDirty(false);
    const task=(async()=>{
      try {
        const view=await scriptService.getStemBrief(projectId,versionId);
        if(!alive.current||request!==epoch.current)return;
        const next=view.brief??startingBrief(curriculum);exists.current=Boolean(view.briefId);
        snapshot.current=JSON.stringify([next,view.evidence]);
        setBrief(next);setEvidence(view.evidence);setRevision(view.revision);setReadiness(view.readiness);
        setFindings(view.findings);setCurrentMode(view.effectiveMode);setLegacySuggestion(view.legacySuggestion??null);
        setFieldErrors({});mutation.current=null;setRateLimitCountdown(null);loaded.current=true;
      }catch(err){
        if(request===epoch.current){
          if((err as any)?.status===404){
            unavailable.current=true;exists.current=false;loaded.current=true;setCurrentMode('OFF');setError(null);
          }else{
            fail(err);
          }
        }
      }finally{
        if(request===epoch.current)loadingPromise.current=null;
        if(alive.current&&request===epoch.current)setIsLoading(false);
      }
    })();
    loadingPromise.current=task;
    return task;
  },[projectId,versionId,curriculum?.code]);
  useEffect(()=>{void loadBrief();},[loadBrief]);
  useEffect(()=>{onEvidenceChange?.(evidence);},[evidence,onEvidenceChange]);
  const isBlockingError = Boolean(error && stemError(error).status !== 400);
  useEffect(()=>{
    const text=JSON.stringify([brief,evidence]);
    if(loaded.current&&text!==snapshot.current){
      snapshot.current=text;generation.current++;setDirty(true);
      if(error&&stemError(error).status===400){setError(null);setFieldErrors({});}
    }
  },[brief,evidence]);
  useEffect(()=>{if(rateLimitCountdown===null||rateLimitCountdown<=0)return;const timer=setTimeout(()=>setRateLimitCountdown(n=>n===null?null:Math.max(0,n-1)),1000);return()=>clearTimeout(timer);},[rateLimitCountdown]);

  const persist=async():Promise<StemViewResponse>=>{
    if(saving.current)return saving.current;
    if(!isWriter||!loaded.current||isBlockingError||rateLimitCountdown!==null)throw new Error('Hãy xử lý lỗi/tải lại hoặc tiếp tục sửa trước khi lưu.');
    if(error&&stemError(error).status===400)setError(null);
    const sentGeneration=generation.current;const requestEpoch=epoch.current;
    setIsSaving(true);setFieldErrors({});
    const task=(async()=>{
      await sceneSaveQueue.flush(projectId);
      const state=latest.current;
      const expectedScriptRevision=sceneSaveQueue.getDraftRevision(projectId)??state.scriptRevision;
      let baseRevision=state.revision;
      if(!exists.current){
        const created=await scriptService.createStemBrief(projectId,versionId,{schemaVersion:'stem.v1',expectedScriptRevision,idempotencyKey:keyFor({create:true,expectedScriptRevision})});
        exists.current=true;baseRevision=created.revision;latest.current.revision=baseRevision;
        if(alive.current&&requestEpoch===epoch.current)setRevision(baseRevision);
      }
      const validObjKeys=new Set(state.brief.objectives.map(o=>o.key).filter((k):k is string=>Boolean(k&&k.trim())));
      const validTaskKeys=new Set(state.brief.studentTasks.map(t=>t.key).filter((k):k is string=>Boolean(k&&k.trim())));
      const payload={
        schemaVersion:'stem.v1' as const,
        baseRevision,
        expectedScriptRevision,
        brief:{
          ...state.brief,
          contributions:state.brief.contributions.map(c=>({
            ...c,
            objectiveKeys:c.objectiveKeys.filter(k=>validObjKeys.has(k)),
            taskKeys:c.taskKeys.filter(k=>validTaskKeys.has(k)),
          })),
          steps:(state.brief.steps??[]).map(s=>({
            ...s,
            sceneIds:(s.sceneIds??[]).map(id=>sceneSaveQueue.resolveId(projectId,id)),
            objectiveKeys:(s.objectiveKeys??[]).filter(k=>validObjKeys.has(k)),
            activityKey:s.activityKey&&validTaskKeys.has(s.activityKey)?s.activityKey:null,
          }))
        },
        evidence:state.evidence
          .map(e=>({
            ...e,
            sceneId:e.sceneId?sceneSaveQueue.resolveId(projectId,e.sceneId):null,
            objectiveKey:e.objectiveKey&&validObjKeys.has(e.objectiveKey)?e.objectiveKey:null,
            taskKey:e.taskKey&&validTaskKeys.has(e.taskKey)?e.taskKey:null,
          }))
          .filter(e=>Boolean(e.sceneId||e.taskKey))
      };
      const result=await scriptService.saveStemBrief(projectId,versionId,{...payload,idempotencyKey:keyFor(payload)});
      if(!alive.current||requestEpoch!==epoch.current)return result;
      latest.current.revision=result.revision;setRevision(result.revision);setFindings(result.findings);setReadiness(result.readiness);setCurrentMode(result.effectiveMode);
      if(generation.current===sentGeneration){
        snapshot.current=JSON.stringify([result.brief??state.brief,result.evidence]);
        setBrief(result.brief??state.brief);setEvidence(result.evidence);setDirty(false);
      } else {
        // Evidence editing is locked while saving; response order is not assumed to match request order.
        setEvidence(result.evidence);
      }
      onBriefSaved?.(result.brief??state.brief);return result;
    })();saving.current=task;
    try{return await task;}catch(err){fail(err);throw err;}finally{saving.current=null;if(alive.current)setIsSaving(false);}
  };
  const assertSubmitReady=()=>{
    if(!loaded.current&&!loadingPromise.current)throw new Error('Hồ sơ STEM chưa tải xong.');
    if(legacyPending)throw new Error('Gợi ý từ dữ liệu cũ mới nằm trên form. Hãy bấm Lưu hồ sơ để xác nhận.');
    if(isBlockingError||rateLimitCountdown!==null)throw new Error('Hồ sơ STEM đang có lỗi chưa xử lý.');
  };
  const focusFinding = useCallback((finding: Pick<StemValidationFinding, 'ruleId' | 'field'>) => {
    const target = resolveFindingTarget(finding);
    setActiveTab(target.tab);
    setFocusRequest({ ...target, nonce: Date.now() });
  }, []);

  useEffect(() => {
    if (!focusRequest || activeTab !== focusRequest.tab) return;
    const timer = window.setTimeout(() => {
      const container = root.current;
      if (!container) return;
      highlightCleanup.current?.();
      let el: HTMLElement | null = null;
      if (focusRequest.fieldName) {
        const candidates = Array.from(container.querySelectorAll<HTMLElement>(`[name="${focusRequest.fieldName}"]`));
        el =
          candidates.find((c) => {
            const val = (c as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
            return typeof val === 'string' && !val.trim();
          }) ??
          candidates[0] ??
          null;
      }
      if (!el && focusRequest.testId) {
        el = container.querySelector<HTMLElement>(`[data-testid="${focusRequest.testId}"]`);
      }
      if (!el) return;
      el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      if (typeof el.focus === 'function' && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(el.tagName)) {
        el.focus();
      }
      const highlightClasses = ['ring-2', 'ring-rose-500', 'ring-offset-1', 'bg-rose-50/70'];
      el.classList.add(...highlightClasses);
      const clearTimer = window.setTimeout(() => {
        el?.classList.remove(...highlightClasses);
      }, 4000);
      highlightCleanup.current = () => {
        window.clearTimeout(clearTimer);
        el?.classList.remove(...highlightClasses);
      };
    }, 30);
    return () => window.clearTimeout(timer);
  }, [focusRequest, activeTab]);

  useEffect(() => () => { highlightCleanup.current?.(); }, []);

  const tabMissing = useMemo(
    () => computeTabMissingCounts(brief, evidence, scenes, Boolean(curriculum)),
    [brief, evidence, scenes, curriculum]
  );
  const totalMissingCount =
    tabMissing.OVERVIEW + tabMissing.CONTEXT + tabMissing.OBJECTIVES + tabMissing.STEPS + tabMissing.EVIDENCE;
  /** The group turned the STEM check off: the profile may stay empty, so nothing is marked as missing. */
  const isOptional = currentMode === 'OFF';

  useEffect(() => {
    onProgressChange?.({
      effectiveMode: currentMode,
      missingCount: totalMissingCount,
      isLoaded: !isLoading && loaded.current,
      readiness,
    });
  }, [currentMode, totalMissingCount, isLoading, readiness, onProgressChange]);

  const handleCatalogLoaded = useCallback(
    (catalog: CatalogVersionEntry[]) => {
      catalogCache.current = catalog;
      setCatalogEntries(catalog);
    },
    []
  );

  useEffect(() => {
    const scopeKey = `${projectId}:${versionId}`;
    if (
      isLoading ||
      !loaded.current ||
      !isWriter ||
      !scriptGradeLevel ||
      brief.gradeKey ||
      catalogEntries.length === 0 ||
      autoFilledGradeKey.current === scopeKey
    ) {
      return;
    }
    const gradeNum = parseGradeNumber(scriptGradeLevel);
    if (gradeNum == null) return;
    const catalogGrades = Array.from(
      new Set(
        catalogEntries
          .map((c) => (typeof c.data.gradeKey === 'string' ? c.data.gradeKey : null))
          .filter((s): s is string => Boolean(s))
      )
    );
    const candidates = [`GRADE_${gradeNum}`, String(gradeNum)];
    const resolvedGradeKey =
      catalogGrades.find((g) => candidates.includes(g.toUpperCase())) ??
      catalogGrades.find((g) => parseGradeNumber(g) === gradeNum) ??
      `GRADE_${gradeNum}`;
    autoFilledGradeKey.current = scopeKey;
    const nextBrief = { ...brief, gradeKey: resolvedGradeKey };
    snapshot.current = JSON.stringify([nextBrief, latest.current.evidence]);
    setBrief(nextBrief);
  }, [projectId, versionId, isLoading, isWriter, scriptGradeLevel, brief, catalogEntries]);

  useEffect(() => {
    if (activeTab !== 'OBJECTIVES' || catalogEntries.length > 0 || brief.outcomeIds.length === 0) return;
    let current = true;
    void scriptService
      .getCatalog('OUTCOME', 0, 100)
      .then((rows) => {
        if (current && rows.length > 0) setCatalogEntries(rows);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [activeTab, catalogEntries.length, brief.outcomeIds.length]);

  const handleSmartPrefill = async () => {
    if (!isWriter || isPrefilling || !loaded.current) return;
    setIsPrefilling(true);
    try {
      let catalog = catalogCache.current;
      if (!catalog) {
        const rows: CatalogVersionEntry[] = [];
        for (let page = 0; page < 5; page++) {
          const batch = await scriptService.getCatalog(undefined, page, 100);
          rows.push(...batch);
          if (batch.length < 100) break;
        }
        catalog = rows;
        catalogCache.current = catalog;
        setCatalogEntries(rows);
      }

      const textOf = (entry: CatalogVersionEntry, key: string) =>
        typeof entry.data[key] === 'string' ? String(entry.data[key]) : null;
      const draftOutcomes = catalog.filter((c) => c.kind === 'OUTCOME' && c.status === 'DRAFT');

      // 1. The policy is not guessed here: the backend pins the one for the grade's education level.
      // 2. GradeKey from script.gradeLevel matched against catalog gradeKeys
      const catalogGrades = Array.from(
        new Set(catalog.map((c) => textOf(c, 'gradeKey')).filter((s): s is string => Boolean(s)))
      );
      const gradeNum = parseGradeNumber(scriptGradeLevel);
      let resolvedGradeKey = brief.gradeKey;
      if (!resolvedGradeKey && gradeNum != null) {
        const candidates = [`GRADE_${gradeNum}`, String(gradeNum)];
        resolvedGradeKey =
          catalogGrades.find((g) => candidates.includes(g.toUpperCase())) ??
          catalogGrades.find((g) => parseGradeNumber(g) === gradeNum) ??
          `GRADE_${gradeNum}`;
      } else if (!resolvedGradeKey && catalogGrades.length > 0) {
        resolvedGradeKey = catalogGrades[0];
      }

      // 3. SubjectKeys matched from scriptSubject / catalog
      const catalogSubjects = Array.from(
        new Set(
          catalog
            .filter((c) => !resolvedGradeKey || !textOf(c, 'gradeKey') || textOf(c, 'gradeKey') === resolvedGradeKey)
            .map((c) => textOf(c, 'subjectKey'))
            .filter((s): s is string => Boolean(s))
        )
      );
      let resolvedSubjects = brief.subjectKeys;
      if (resolvedSubjects.length === 0) {
        if (gradeNum != null && gradeNum <= 5 && scriptSubject === 'Physics' && catalogSubjects.includes('Science')) {
          resolvedSubjects = ['Science'];
        } else if (scriptSubject && catalogSubjects.includes(scriptSubject)) {
          resolvedSubjects = [scriptSubject];
        } else if (catalogSubjects.length > 0) {
          resolvedSubjects = [catalogSubjects[0]];
        } else if (scriptSubject) {
          resolvedSubjects = [scriptSubject];
        }
      }

      // 4. First matching OUTCOME for gradeKey + subjectKeys
      let resolvedOutcomeIds = brief.outcomeIds;
      if (!curriculum && resolvedOutcomeIds.length === 0 && draftOutcomes.length > 0) {
        const matchingOutcome = draftOutcomes.find(
          (c) =>
            (!textOf(c, 'gradeKey') || textOf(c, 'gradeKey') === resolvedGradeKey) &&
            (!textOf(c, 'subjectKey') || resolvedSubjects.includes(textOf(c, 'subjectKey')!))
        );
        if (matchingOutcome) resolvedOutcomeIds = [matchingOutcome.id];
      }

      // 5. Primary context + distribution channel
      const resolvedPrimaryContext = brief.context.primary ?? { key: 'IN_CLASS_SCREEN' as const, condition: '' };
      const resolvedChannels = brief.distributionChannels.includes('DEPARTMENT_LIBRARY')
        ? brief.distributionChannels
        : [...brief.distributionChannels, 'DEPARTMENT_LIBRARY'];

      // 6. Steps: bind first scene to Step 1 and last scene to Step 6
      const existingSteps = new Map((brief.steps ?? []).map((s) => [s.stepKey, s]));
      const firstSceneId = scenes[0]?.id;
      const lastSceneId = scenes[scenes.length - 1]?.id;
      const resolvedSteps = STANDARD_STEM_STEPS.map((std, idx) => {
        const cur = existingSteps.get(std.key);
        if (cur) {
          if (idx === 0 && (!cur.sceneIds || cur.sceneIds.length === 0) && !cur.activityKey && firstSceneId) {
            return { ...cur, sceneIds: [firstSceneId] };
          }
          if (
            idx === STANDARD_STEM_STEPS.length - 1 &&
            (!cur.sceneIds || cur.sceneIds.length === 0) &&
            !cur.activityKey &&
            lastSceneId
          ) {
            return { ...cur, sceneIds: [lastSceneId] };
          }
          return cur;
        }
        const defaultScenes =
          idx === 0 && firstSceneId
            ? [firstSceneId]
            : idx === STANDARD_STEM_STEPS.length - 1 && lastSceneId
            ? [lastSceneId]
            : [];
        return {
          stepKey: std.key,
          sceneIds: defaultScenes,
          activityKey: null,
          objectiveKeys: [],
        };
      });

      // 7. Starter Objective & Student Task scaffolds (only if currently empty)
      const resolvedObjectives =
        brief.objectives.length > 0
          ? brief.objectives
          : [
              {
                key: 'OBJ1',
                outcomeId: resolvedOutcomeIds[0] ?? null,
                learnerAction: '',
                observableEvidence: '',
              },
            ];
      const validCtxKeys = new Set<string>([
        resolvedPrimaryContext.key,
        ...brief.context.secondary.map((c) => c.key),
      ]);
      const resolvedTasks =
        brief.studentTasks.length > 0
          ? brief.studentTasks.map((t) =>
              t.executionContextKey && validCtxKeys.has(t.executionContextKey)
                ? t
                : { ...t, executionContextKey: resolvedPrimaryContext.key }
            )
          : [
              {
                key: 'Task 1',
                learnerAction: '',
                teacherSupport: '',
                materials: '',
                safety: '',
                assessmentEvidence: '',
                executionContextKey: resolvedPrimaryContext.key,
              },
            ];

      const starterScope =
        brief.scopeOfClip && brief.scopeOfClip.trim()
          ? brief.scopeOfClip
          : scenes.length > 0
          ? `Minh họa trực quan bài học qua ${scenes.length} phân cảnh: ${scenes
              .map((s, i) => s.title?.trim() || `Cảnh ${i + 1}`)
              .slice(0, 4)
              .join(' • ')}.`
          : '';
      const starterSafety =
        brief.safetyNotes && brief.safetyNotes.trim()
          ? brief.safetyNotes
          : 'Tuân thủ hướng dẫn của giáo viên, giữ khoảng cách an toàn khi quan sát/thực hành thí nghiệm.';

      setPrefillPending(true);
      setBrief({
        ...brief,
        gradeKey: resolvedGradeKey,
        subjectKeys: resolvedSubjects,
        outcomeIds: resolvedOutcomeIds,
        scopeOfClip: starterScope,
        safetyNotes: starterSafety,
        context: {
          ...brief.context,
          primary: resolvedPrimaryContext,
        },
        distributionChannels: resolvedChannels,
        objectives: resolvedObjectives,
        studentTasks: resolvedTasks,
        steps: resolvedSteps,
      });
      if (evidence.length === 0 && scenes.length > 0) {
        setEvidence(buildStarterEvidenceFromScenes(scenes));
      }
      showToast(
        'Đã điền sẵn khung hồ sơ từ kịch bản. Hãy rà soát rồi bấm Lưu hồ sơ.',
        'success'
      );
    } catch (err) {
      fail(err);
    } finally {
      setIsPrefilling(false);
    }
  };

  useImperativeHandle(ref,()=>({assertSubmitReady,focusFinding,saveForSubmit:async()=>{
    if(!loaded.current&&loadingPromise.current)await loadingPromise.current;
    if(!loaded.current)throw new Error('Hồ sơ STEM chưa tải xong.');
    assertSubmitReady();
    if(unavailable.current)return {schemaVersion:'stem.v1',scriptVersionId:versionId,brief:null,revision:0,modeRevision:0,verificationStatus:'UNVERIFIED',readiness:'LEGACY_UNMAPPED',effectiveMode:'OFF',evidence:[],findings:[]};
    // OFF legacy without a brief is never silently converted just by submitting.
    if(!dirty&&!exists.current&&currentMode==='OFF')return scriptService.getStemBrief(projectId,versionId);
    let saved:StemViewResponse;
    for(let attempt=0;attempt<3;attempt++){
      const sent=generation.current;saved=await persist();
      if(generation.current===sent)return saved;
    }
    throw new Error('Còn thay đổi đang lưu; hãy kiểm tra và gửi lại.');
  },saveChanges:async()=>{
    if(!loaded.current&&loadingPromise.current)await loadingPromise.current;
    if(saving.current)await saving.current;
    if(dirty&&!unavailable.current){assertSubmitReady();await persist();}
  }}));
  const handleSaveBrief=()=>{setLegacyPending(false);setPrefillPending(false);void persist().then(()=>showToast('Đã lưu hồ sơ STEM.','success')).catch(()=>{});};
  const handleSaveAndReturn=()=>{
    setLegacyPending(false);
    setPrefillPending(false);
    void persist()
      .then(()=>{
        showToast('Đã lưu hồ sơ STEM.','success');
        onSaveAndReturnToSubmit?.();
      })
      .catch(()=>{});
  };
  useEffect(()=>{
    if(legacyPending||prefillPending||!dirty||!loaded.current||!isWriter||isSaving||error||rateLimitCountdown!==null)return;
    const timer=setTimeout(()=>{void persist().catch(()=>{});},900);return()=>clearTimeout(timer);
  },[brief,evidence,dirty,isSaving,error,rateLimitCountdown,isWriter,legacyPending,prefillPending]);
  const handleValidate=async()=>{
    if(isValidating||error||rateLimitCountdown!==null||!loaded.current)return;
    setIsValidating(true);
    if(dirty){setLegacyPending(false);setPrefillPending(false);}
    try{const saved=dirty?await persist():await scriptService.getStemBrief(projectId,versionId);
      const result=await scriptService.validateStem(projectId,versionId,{expectedBriefRevision:saved.revision,expectedScriptRevision:sceneSaveQueue.getDraftRevision(projectId)??scriptRevision,phase:'SCRIPT'});
      setFindings(result.findings);setReadiness(result.readiness);
      setActiveTab('OVERVIEW');
      if(result.findings.length>0){
        showToast(`Đã kiểm tra hồ sơ STEM: có ${result.findings.length} mục cần xem lại.`,'warn');
      }else if(!isOptional&&totalMissingCount>0){
        showToast(`Đã kiểm tra hồ sơ STEM: còn thiếu ${totalMissingCount} mục.`,'warn');
      }else{
        showToast('Đã kiểm tra hồ sơ STEM: không có mục nào cần sửa.','success');
      }
    }catch(err){fail(err);}finally{setIsValidating(false);}
  };
  const handleAcceptLegacy=()=>{
    if(!legacySuggestion)return;
    setLegacyPending(true);
    const key=legacySuggestion.primaryKey;
    setBrief(b=>({...b,context:{...b.context,primary:key==='IN_CLASS_SCREEN'||key==='GROUP_PRACTICE'?{key,condition:'Xác nhận dữ liệu kế thừa'}:b.context.primary},distributionChannels:Array.from(new Set([...b.distributionChannels,...legacySuggestion.channelKeys.filter(c=>c==='DEPARTMENT_LIBRARY')]))}));
    // Raw legacy is retained. Only a subsequent CAS save persists this explicit choice.
    setLegacySuggestion(null);
  };
  const handleAddEvidence=()=>{if(evidence.length<200)setEvidence([...evidence,{sceneId:scenes[0]?.id??null,taskKey:null,objectiveKey:null,component:'S',explanation:''}]);};
  const handleSuggestEvidenceFromScenes = () => {
    if (scenes.length === 0) return;
    const coveredSceneIds = new Set(evidence.map((e) => e.sceneId).filter(Boolean));
    const missingScenes = scenes.filter((sc) => !coveredSceneIds.has(sc.id));
    if (missingScenes.length === 0) {
      showToast('Cảnh nào cũng đã có minh chứng STEM.', 'info');
      return;
    }
    const suggestions = buildStarterEvidenceFromScenes(missingScenes);
    setEvidence((cur) => [...cur, ...suggestions].slice(0, 200));
    showToast(`Đã thêm ${suggestions.length} minh chứng gợi ý từ các cảnh. Hãy sửa lại cho đúng ý bạn.`, 'success');
  };
  const handleUpdateEvidence=(index:number,patch:Partial<StemEvidence>)=>setEvidence(current=>current.map((e,i)=>i===index?{...e,...patch}:e));
  const handleRemoveEvidence=(index:number)=>setEvidence(current=>current.filter((_,i)=>i!==index));
  useEffect(()=>{
    const normalize=(field:string)=>field.replace(/^brief\./,'').replace(/\[\d+\]/g,'');
    const aliases:Record<string,string>={'catalog.POLICY':'policyVersionId','catalog.TOPIC_VERSION':'topicVersionId','catalog.OUTCOME':'outcomeIds'};
    root.current?.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>('[name]').forEach(control=>{
      const name=normalize(control.name);
      const field=Object.keys(fieldErrors).find(raw=>{
        const f=aliases[raw]??normalize(raw);
        return raw==='brief'||name===f||name.startsWith(f+'.')||f.startsWith(name+'.');
      });
      control.setAttribute('aria-invalid',String(Boolean(field)));
      if(field)control.title=fieldErrors[field];
    });
  },[fieldErrors,activeTab,brief.objectives.length,brief.studentTasks.length,evidence.length]);

  // Context Management
  const handleAddSecondaryContext = () => {
    if (brief.context.secondary.length >= 4) {
      showToast('Chỉ thêm được tối đa 4 bối cảnh phụ.', 'warn');
      return;
    }
    const newEntry: ContextEntry = {
      key: 'GROUP_PRACTICE',
      condition: '',
      adaptations: '',
    };
    setBrief({
      ...brief,
      context: {
        ...brief.context,
        secondary: [...brief.context.secondary, newEntry],
      },
    });
  };

  const handleUpdateSecondaryContext = (index: number, patch: Partial<ContextEntry>) => {
    const nextSecondary = [...brief.context.secondary];
    nextSecondary[index] = { ...nextSecondary[index], ...patch };
    setBrief({
      ...brief,
      context: {
        ...brief.context,
        secondary: nextSecondary,
      },
    });
  };

  const handleRemoveSecondaryContext = (index: number) => {
    setBrief({
      ...brief,
      context: {
        ...brief.context,
        secondary: brief.context.secondary.filter((_, i) => i !== index),
      },
    });
  };

  const handleApplyDefaultSteps = () => {
    const existing = brief.steps ?? [];
    const stepsMap = new Map(existing.map(s => [s.stepKey, s]));
    const newSteps = STANDARD_STEM_STEPS.map((std, idx) => {
      const found = stepsMap.get(std.key);
      if (found) return found;
      const defaultScenes = idx === 0 && scenes[0]?.id ? [scenes[0].id] : (idx === STANDARD_STEM_STEPS.length - 1 && scenes.length > 1 ? [scenes[scenes.length - 1].id] : []);
      return {
        stepKey: std.key,
        sceneIds: defaultScenes,
        activityKey: null,
        objectiveKeys: [],
      };
    });
    setBrief({ ...brief, steps: newSteps });
    setDirty(true);
  };

  const handleUpdateStep = (stepKey: string, patch: Partial<import('../../types/stem').LessonStep>) => {
    const steps = [...(brief.steps ?? [])];
    const idx = steps.findIndex(s => s.stepKey === stepKey);
    if (idx >= 0) {
      steps[idx] = { ...steps[idx], ...patch };
    } else {
      steps.push({
        stepKey,
        sceneIds: [],
        activityKey: null,
        objectiveKeys: [],
        ...patch,
      });
    }
    const stdOrder = STANDARD_STEM_STEPS.map(s => s.key as string);
    steps.sort((a, b) => stdOrder.indexOf(a.stepKey) - stdOrder.indexOf(b.stepKey));
    setBrief({ ...brief, steps });
    setDirty(true);
  };

  return (
    <StemRequired.Provider value={!isOptional}>
    <div ref={root} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-sm text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-3">
        <h2 className="heading-section">Hồ sơ STEM</h2>
        {!isLoading && !isOptional && (
          <span className="text-[13px] text-slate-600">
            {currentMode === 'STRICT' ? 'Phải đủ mục mới gửi duyệt được' : 'Nên điền đủ, thiếu vẫn gửi duyệt được'}
          </span>
        )}
      </div>

      {!isLoading && loaded.current && isOptional && (
        <Notice tone="info" bar>Không gian làm việc của bạn không bắt buộc hồ sơ STEM. Bạn có thể bỏ trống và gửi duyệt, phần đã điền vẫn hiện cho Reviewer.</Notice>
      )}

      {legacySuggestion && (
        <Notice tone="info" bar title="Gợi ý từ dữ liệu cũ của dự án."
          action={isWriter && <button type="button" onClick={handleAcceptLegacy} className="btn btn-secondary btn-sm">Điền theo gợi ý</button>}>
          {legacySuggestion.reason}
          {legacySuggestion.primaryKey && <> Bối cảnh đề xuất: <strong>{contextLabel(legacySuggestion.primaryKey)}</strong>.</>}
        </Notice>
      )}

      {/* Only for the writer, while something is still missing. The tabs say how much is missing in each part. */}
      {isWriter && loaded.current && !isLoading && !isOptional && totalMissingCount > 0 && (() => {
        const nextMissingTab =
          TAB_ORDER.slice(TAB_ORDER.indexOf(activeTab) + 1).find((id) => tabMissing[id] > 0) ?? TAB_ORDER.find((id) => tabMissing[id] > 0);
        return (
          <Notice tone="warn" bar title={`Còn thiếu ${totalMissingCount} mục.`} action={
            <div className="flex flex-wrap items-center gap-2">
              {nextMissingTab && nextMissingTab !== activeTab && (
                <button type="button" onClick={() => setActiveTab(nextMissingTab)} className="btn btn-secondary btn-sm">Tới mục thiếu tiếp theo</button>
              )}
              <button type="button" disabled={isPrefilling || isSaving} onClick={() => void handleSmartPrefill()} className="btn btn-secondary btn-sm">
                {isPrefilling ? <Spinner /> : <ListOrdered aria-hidden="true" className="h-4 w-4" />} {isPrefilling ? 'Đang điền…' : 'Điền nhanh từ kịch bản'}
              </button>
            </div>
          } />
        );
      })()}

      {prefillPending && (
        <Notice tone="warn" bar title="Chưa lưu.">Khung hồ sơ đã được điền sẵn. Hãy rà soát, bổ sung ô còn trống rồi bấm <strong>Lưu hồ sơ</strong>.</Notice>
      )}

      <StemErrorNotice error={error} onReload={()=>void loadBrief()} onRetryReady={()=>{setRateLimitCountdown(null);setError(null);setFieldErrors({});setDirty(false);}} onJumpToFinding={focusFinding} />
      {isLoading && <Loading what="hồ sơ STEM" />}
      {!error && Object.entries(fieldErrors).map(([field,message])=>{
        const label = field === 'request' ? 'Hồ sơ STEM' : fieldLabel(field);
        const friendly = formatErrorForUser(message, 'Dữ liệu chưa hợp lệ.');
        return (
          <Notice key={field} tone="error" bar title={`${label === UNKNOWN_LABEL ? 'Hồ sơ STEM' : label}:`}>{friendly}</Notice>
        );
      })}
      <div className="tabs border-b border-slate-200 px-3 py-2" role="group" aria-label="Các phần của hồ sơ STEM">
        {([
          { id: 'OVERVIEW' as const, label: 'Tổng quan' },
          { id: 'CONTEXT' as const, label: 'Bối cảnh' },
          { id: 'OBJECTIVES' as const, label: 'Mục tiêu và nhiệm vụ' },
          { id: 'STEPS' as const, label: 'Tiến trình bài học' },
          { id: 'EVIDENCE' as const, label: 'Minh chứng STEM' },
        ]).map(({ id, label }) => {
          const missing = isOptional ? 0 : tabMissing[id];
          const isDone = !isOptional && missing === 0 && (id !== 'EVIDENCE' || evidence.length > 0);
          return (
            <button key={id} type="button" aria-label={label} aria-pressed={activeTab === id} data-tab-id={id} data-missing-count={missing}
              title={missing > 0 ? `${label}: thiếu ${missing} mục` : isDone ? `${label}: đã đủ` : label} onClick={() => setActiveTab(id)} className="tab">
              {label}
              {missing > 0 ? <span aria-hidden="true" className="badge badge-warn">thiếu {missing}</span>
                : isDone ? <Check aria-hidden="true" className="h-4 w-4 text-emerald-700" /> : null}
            </button>
          );
        })}
      </div>

      {/* Main Tab Content */}
      <fieldset disabled={!isWriter||isLoading||!loaded.current} className="contents">
      <div className={`space-y-5 p-4 ${!isWriter ? '[&_button:not([role=combobox])]:hidden' : ''}`}>
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-4">
            <StemCatalogFields
              brief={brief}
              onChange={setBrief}
              scriptGradeLevel={scriptGradeLevel}
              curriculum={curriculum}
              onCatalogLoaded={handleCatalogLoaded}
            />
            <div>
              <span className="field-label">Video dạy phần nào của bài<ReqStar /></span>
              <textarea
                name="brief.scopeOfClip" aria-label="Phạm vi video" aria-invalid={Boolean(fieldErrors['brief.scopeOfClip']||fieldErrors['scopeOfClip'])} value={brief.scopeOfClip || ''}
                onChange={(e) => setBrief({ ...brief, scopeOfClip: e.target.value.slice(0, 4000) })}
                disabled={!isWriter}
                rows={3}
                placeholder="Ví dụ: Video dạy cách đo nhiệt độ và so sánh hai cốc nước; phần tính toán học sinh làm trên lớp."
                className="field"
              />
              {fieldErrors['scopeOfClip'] && (
                <p className="field-error">{fieldErrors['scopeOfClip']}</p>
              )}
            </div>

            <div>
              <span className="field-label">Lưu ý an toàn khi thực hành<ReqStar /></span>
              <textarea
                name="brief.safetyNotes" aria-label="Lưu ý an toàn" aria-invalid={Boolean(fieldErrors['brief.safetyNotes']||fieldErrors['safetyNotes'])} value={brief.safetyNotes || ''}
                onChange={(e) => setBrief({ ...brief, safetyNotes: e.target.value.slice(0, 4000) })}
                disabled={!isWriter}
                rows={2}
                placeholder="Ví dụ: Nước nóng dưới 60°C, giáo viên là người rót."
                className="field"
              />
            </div>

            <section className="panel space-y-2" aria-label="Kết quả kiểm tra hồ sơ">
              <h3 className="heading-group">Kết quả kiểm tra hồ sơ</h3>
              {findings.length === 0 ? (
                !isOptional && totalMissingCount > 0
                  ? <p>Còn thiếu {totalMissingCount} mục, xem các phần có chữ "thiếu" ở trên.</p>
                  : <p>Không có điểm nào cần xem lại. Nội dung khoa học do Reviewer thẩm định.</p>
              ) : findings.map((f, i) => (
                <Notice key={i} tone={f.severity === 'ERROR' && currentMode === 'STRICT' ? 'error' : 'warn'} title={`${severityLabel(f.severity)}:`}
                  action={f.severity === 'ERROR' && isWriter && <button type="button" onClick={() => focusFinding(f)} className="btn btn-secondary btn-sm">Tới ô cần điền</button>}>
                  {findingMessage(f)}
                  {fieldLabel(f.field) !== UNKNOWN_LABEL && <span className="block text-[13px] text-slate-600">Ở mục {fieldLabel(f.field)}</span>}
                </Notice>
              ))}
            </section>
          </div>
        )}

        {activeTab === 'CONTEXT' && (
          <div className="space-y-4">
            {/* Primary Learning Context */}
            <div>
              <span className="field-label">Bối cảnh học tập chính<ReqStar /></span>
              <Select
                aria-label="Bối cảnh học tập chính" name="brief.context.primary" value={brief.context.primary?.key || ''}
                onChange={(e) => {
                  const val = e.target.value as ContextEntry['key'] | '';
                  const nextDeclared = new Set<string>([
                    ...(val ? [val] : []),
                    ...brief.context.secondary.map((s) => s.key),
                  ]);
                  const nextTasks = val
                    ? brief.studentTasks.map((t) =>
                        t.executionContextKey && !nextDeclared.has(t.executionContextKey)
                          ? { ...t, executionContextKey: val }
                          : t
                      )
                    : brief.studentTasks;
                  setBrief({
                    ...brief,
                    context: {
                      ...brief.context,
                      primary: val ? { key: val, condition: '' } : null,
                    },
                    studentTasks: nextTasks,
                  });
                }}
                disabled={!isWriter}
               
              >
                <option value="">Chọn bối cảnh</option>
                {PRIMARY_CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            {/* Distribution Channels */}
            <div>
              <span className="field-label">Nơi lưu video sau khi xuất bản</span>
              <label className="check-row">
                <input
                  type="checkbox"
                  id="chan_dept" name="brief.distributionChannels"
                  checked={brief.distributionChannels.includes('DEPARTMENT_LIBRARY')}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? Array.from(new Set([...brief.distributionChannels, 'DEPARTMENT_LIBRARY']))
                      : brief.distributionChannels.filter((c) => c !== 'DEPARTMENT_LIBRARY');
                    setBrief({ ...brief, distributionChannels: next });
                  }}
                  disabled={!isWriter}
                  className="check"
                />
                Thư viện video
              </label>
            </div>

            {/* Secondary Contexts */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="heading-group">Bối cảnh phụ ({brief.context.secondary.length}/4)</h3>
                {isWriter && brief.context.secondary.length < 4 && (
                  <button
                    type="button"
                    onClick={handleAddSecondaryContext}
                    className="btn btn-secondary btn-sm"
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" /> Thêm bối cảnh phụ
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {brief.context.secondary.map((sec, idx) => (
                  <div key={idx} className="panel space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="heading-group">Bối cảnh phụ {idx + 1}</span>
                      {isWriter && (
                        <button
                          type="button"
                          aria-label={`Xóa bối cảnh phụ ${idx + 1}`}
                          title="Xóa bối cảnh phụ"
                          onClick={() => handleRemoveSecondaryContext(idx)}
                          className="btn btn-ghost !text-rose-700 btn-sm btn-icon"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <Select
                      name="brief.context.secondary"
                      aria-label={`Bối cảnh phụ ${idx+1}`}
                      value={sec.key}
                      disabled={!isWriter}
                      onChange={e=>handleUpdateSecondaryContext(idx,{key:e.target.value as ContextEntry['key']})}
                     
                    >
                      {PRIMARY_CONTEXT_OPTIONS.map(option=><option key={option.key} value={option.key}>{option.label}</option>)}
                    </Select>
                    <input
                      type="text"
                      placeholder="Dùng khi nào? Ví dụ: lớp có đủ dụng cụ cho 4 nhóm"
                      name="brief.context.secondary.condition" value={sec.condition || ''}
                      onChange={(e) => handleUpdateSecondaryContext(idx, { condition: e.target.value })}
                      disabled={!isWriter}
                      className="field"
                    />
                    <input
                      type="text"
                      placeholder="Cần đổi gì? Ví dụ: dừng ở phút 0:40 để các nhóm đo"
                      name="brief.context.secondary.adaptations" value={sec.adaptations || ''}
                      onChange={(e) => handleUpdateSecondaryContext(idx, { adaptations: e.target.value })}
                      disabled={!isWriter}
                      className="field"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'OBJECTIVES' && (
          <div className="space-y-4">
            <p className="text-slate-600">Mục tiêu và nhiệm vụ cần bám vào yêu cầu cần đạt của bài.</p>
            <StemLearningFields brief={brief} onChange={setBrief} catalog={catalogEntries} hasCurriculum={Boolean(curriculum)} />
          </div>
        )}

        {activeTab === 'STEPS' && (() => {
          const stepGradeNum = parseGradeNumber(brief.gradeKey || scriptGradeLevel);
          const isPrimarySteps = stepGradeNum !== null && stepGradeNum >= 1 && stepGradeNum <= 5;
          const requiredSteps = 'Bước 1 và bước 6 phải gắn với ít nhất một cảnh hoặc một nhiệm vụ.';
          return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="heading-group">Tiến trình bài học STEM: 6 bước</h3>
                <p className="text-[13px] text-slate-600">
                  {isPrimarySteps
                    ? `Theo quy trình thiết kế kĩ thuật. Công văn 909/BGDĐT-GDTH không quy định số bước cho tiểu học. ${requiredSteps}`
                    : `Mỗi bước ghi rõ thuộc hoạt động nào trong 5 hoạt động của Công văn 3089/BGDĐT-GDTrH, mục III.1.b. ${requiredSteps}`}
                </p>
              </div>
              {isWriter && STANDARD_STEM_STEPS.some((step) => !(brief.steps ?? []).some((added) => added.stepKey === step.key)) && (
                <button
                  type="button"
                  onClick={handleApplyDefaultSteps}
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  Thêm đủ 6 bước
                </button>
              )}
            </div>

            {/* Findings cảnh báo chung */}
            {findings.filter((f) => f.ruleId === 'TECH-LESSON-ORDER' || f.ruleId === 'TECH-LESSON-STEPS').map((f, i) => (
              <Notice key={i} tone={f.ruleId === 'TECH-LESSON-ORDER' ? 'error' : 'warn'}>{findingMessage(f)}</Notice>
            ))}

            {/* Tóm tắt nhanh các phân cảnh để Writer đối chiếu không cần chuyển tab */}
            {scenes.length > 0 && (
              <Disclosure summary={`Xem lại lời thoại của ${scenes.length} cảnh`} className="panel !py-3">
                <div className="mt-2 grid max-h-48 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                  {scenes.map((sc, sIdx) => (
                    <div key={sc.id} className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="truncate font-semibold">
                        {sIdx + 1}. {sc.title || getSceneTypeLabel(sc.type)}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[13px] text-slate-600">
                        {sc.narration?.trim() || 'Chưa có lời thoại.'}
                      </p>
                    </div>
                  ))}
                </div>
              </Disclosure>
            )}

            {/* Danh sách 6 bước */}
            <div className="space-y-3">
              {STANDARD_STEM_STEPS.map((stdStep) => {
                const currentStep = (brief.steps ?? []).find(s => s.stepKey === stdStep.key);
                const isStepPresent = Boolean(currentStep);
                const sceneIds = currentStep?.sceneIds ?? [];
                const activityKey = currentStep?.activityKey ?? '';
                const objectiveKeys = currentStep?.objectiveKeys ?? [];

                const isStepBound =
                  sceneIds.some((id) => Boolean(id && id.trim())) || Boolean(activityKey && activityKey.trim());
                const openingErr = stdStep.key === 'OPENING_PROBLEM' && !isStepBound && findings.find(f => f.ruleId === 'TECH-LESSON-OPENING' || f.field?.includes('OPENING_PROBLEM'));
                const closingErr = stdStep.key === 'CLOSING_SHARE_REFLECT' && !isStepBound && findings.find(f => f.ruleId === 'TECH-LESSON-CLOSING' || f.field?.includes('CLOSING_SHARE_REFLECT'));
                const stepHasError = Boolean(openingErr || closingErr);

                const primaryStep = isPrimarySteps ? PRIMARY_CV909_STEP_LABELS[stdStep.key] : undefined;

                return (
                  <div
                    key={stdStep.key}
                    data-testid={`lesson-step-${stdStep.key}`}
                    className={`rounded-lg border p-4 ${stepHasError ? 'border-rose-300 bg-rose-50' : isStepPresent ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="heading-group">
                          {primaryStep ? primaryStep.label : stdStep.label}
                          {(stdStep.key === 'OPENING_PROBLEM' || stdStep.key === 'CLOSING_SHARE_REFLECT') && <ReqStar />}
                        </span>
                        <p className="text-[13px] text-slate-600">{primaryStep ? primaryStep.description : stdStep.description}</p>
                      </div>
                      <span className="badge badge-neutral shrink-0">
                        {primaryStep ? primaryStep.badge : `Hoạt động ${stdStep.activity}`}
                      </span>
                    </div>

                    {/* Lỗi cụ thể từng ô */}
                    {openingErr && (
                      <p role="alert" className="field-error">
                        {findingMessage(openingErr)}
                      </p>
                    )}
                    {closingErr && (
                      <p role="alert" className="field-error">
                        {findingMessage(closingErr)}
                      </p>
                    )}

                    {/* Phân cảnh liên kết */}
                    <div className="mt-2.5 space-y-1.5">
                      <p className="field-label field-label-sm !mb-0">Cảnh thể hiện bước này</p>
                      <div className="flex flex-wrap gap-1.5">
                        {scenes.map((sc) => {
                          const isBound = sceneIds.includes(sc.id);
                          return (
                            <label
                              key={sc.id}
                              className={`check-row min-h-8 max-w-full rounded-lg border px-2 text-[13px] ${isBound ? 'border-brand-600 bg-brand-50 font-semibold' : 'border-slate-300 bg-white'}`}
                            >
                              <input
                                type="checkbox"
                                name={`step.${stdStep.key}.scene.${sc.id}`}
                                aria-label={`Cảnh ${sc.title || getSceneTypeLabel(sc.type)}`}
                                checked={isBound}
                                disabled={!isWriter}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...sceneIds, sc.id]
                                    : sceneIds.filter(id => id !== sc.id);
                                  handleUpdateStep(stdStep.key, { sceneIds: next });
                                }}
                                className="check"
                              />
                              <span className="max-w-[14rem] truncate">{sc.title || getSceneTypeLabel(sc.type)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Nhiệm vụ học sinh & Mục tiêu */}
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <span className="field-label field-label-sm">Nhiệm vụ của học sinh</span>
                        <Select
                          name={`step.${stdStep.key}.activityKey`}
                          aria-label={`Nhiệm vụ cho bước ${stdStep.label}`}
                          value={activityKey}
                          disabled={!isWriter}
                          onChange={(e) => handleUpdateStep(stdStep.key, { activityKey: e.target.value || null })}
                         
                        >
                          <option value="">Không gắn nhiệm vụ</option>
                          {brief.studentTasks.map((t, tIdx) => (
                            <option key={t.key} value={t.key}>
                              Nhiệm vụ {tIdx + 1}{t.learnerAction?.trim() ? `: ${t.learnerAction.trim()}` : ''}
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div>
                        <span className="field-label field-label-sm">Mục tiêu</span>
                        <Select
                          name={`step.${stdStep.key}.objectiveKeys`}
                          aria-label={`Mục tiêu cho bước ${stdStep.label}`}
                          value={objectiveKeys[0] || ''}
                          disabled={!isWriter}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleUpdateStep(stdStep.key, { objectiveKeys: val ? [val] : [] });
                          }}
                         
                        >
                          <option value="">Không chọn mục tiêu</option>
                          {brief.objectives.map((o, oIdx) => (
                            <option key={o.key} value={o.key}>
                              Mục tiêu {oIdx + 1}{o.learnerAction?.trim() ? `: ${o.learnerAction.trim()}` : ''}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          );
        })()}

        {activeTab === 'EVIDENCE' && (
          <fieldset disabled={isSaving} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="heading-group">Minh chứng S, T, E, M ({evidence.length})</h3>
              {isWriter && (
                <div className="flex items-center gap-2">
                  {scenes.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSuggestEvidenceFromScenes}
                      className="btn btn-secondary btn-sm"
                    >
                      <ListOrdered aria-hidden="true" className="h-4 w-4" /> Gợi ý từ các cảnh
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddEvidence}
                    className="btn btn-secondary btn-sm"
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" /> Thêm minh chứng
                  </button>
                </div>
              )}
            </div>

            {evidence.length === 0 ? (
              <Empty title="Chưa có minh chứng nào." />
            ) : (
              <div className="space-y-2">
                {evidence.map((ev, idx) => (
                  <div key={ev.id || idx} className="panel space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
                        <Select
                          aria-label={`Thành phần của minh chứng ${idx + 1}`}
                          name="evidence.component" value={ev.component}
                          onChange={(e) => handleUpdateEvidence(idx, { component: e.target.value as any })}
                          disabled={!isWriter}
                         
                        >
                          <option value="S">Khoa học (S)</option>
                          <option value="T">Công nghệ (T)</option>
                          <option value="E">Kỹ thuật (E)</option>
                          <option value="M">Toán học (M)</option>
                        </Select>
                        <Select
                          aria-label={`Cảnh của minh chứng ${idx + 1}`}
                          name="evidence.sceneId" value={ev.sceneId || ''}
                          onChange={(e) => handleUpdateEvidence(idx, { sceneId: e.target.value || null })}
                          disabled={!isWriter}
                         
                        >
                          <option value="">Ngoài video (hoạt động trên lớp)</option>{ev.sceneId&&!scenes.some(scene=>scene.id===ev.sceneId)&&<option value={ev.sceneId}>Cảnh đã xóa</option>}
                          {scenes.map((s, sIdx) => (
                            <option key={s.id} value={s.id}>
                              Cảnh {sIdx + 1}: {s.title || getSceneTypeLabel(s.type)}
                            </option>
                          ))}
                        </Select>
                      </div>
                      {isWriter && (
                        <button type="button" aria-label={`Xóa minh chứng ${idx + 1}`} title="Xóa minh chứng" onClick={() => handleRemoveEvidence(idx)} className="btn btn-ghost !text-rose-700 btn-sm btn-icon">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {ev.sceneId&&!scenes.some(scene=>scene.id===ev.sceneId)&&<p role="alert" className="field-error">Cảnh của minh chứng này đã bị xóa. Hãy chọn cảnh khác hoặc xóa minh chứng.</p>}
                    {(() => {
                      const linkedScene = ev.sceneId ? scenes.find((sc) => sc.id === ev.sceneId) : undefined;
                      if (!linkedScene) return null;
                      return (
                        <p className="text-[13px] text-slate-600">Lời thoại của cảnh: {linkedScene.narration?.trim() || 'chưa có'}</p>
                      );
                    })()}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Select
                        name="evidence.taskKey"
                        aria-label={`Nhiệm vụ của minh chứng ${idx+1}`}
                        value={ev.taskKey??''}
                        disabled={!isWriter}
                        onChange={e=>handleUpdateEvidence(idx,{taskKey:e.target.value||null})}
                       
                      >
                        <option value="">Không gắn nhiệm vụ</option>
                        {brief.studentTasks.map((t, tIdx) => (
                          <option key={t.key} value={t.key}>
                            Nhiệm vụ {tIdx + 1}{t.learnerAction?.trim() ? `: ${t.learnerAction.trim()}` : ''}
                          </option>
                        ))}
                      </Select>
                      <Select
                        name="evidence.objectiveKey"
                        aria-label={`Mục tiêu minh chứng ${idx+1}`}
                        value={ev.objectiveKey??''}
                        disabled={!isWriter}
                        onChange={e=>handleUpdateEvidence(idx,{objectiveKey:e.target.value||null})}
                       
                      >
                        <option value="">Không gắn mục tiêu</option>
                        {brief.objectives.map((o, oIdx) => (
                          <option key={o.key} value={o.key}>
                            Mục tiêu {oIdx + 1}{o.learnerAction?.trim() ? `: ${o.learnerAction.trim()}` : ''}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <input
                      type="text"
                      placeholder="Cảnh này cho học sinh thấy điều gì?"
                      name="evidence.explanation" value={ev.explanation || ''}
                      onChange={(e) => handleUpdateEvidence(idx, { explanation: e.target.value.slice(0, 4000) })}
                      disabled={!isWriter}
                      className="field"
                    />
                  </div>
                ))}
              </div>
            )}
          </fieldset>
        )}
      </div>
      </fieldset>

      {(() => {
        const at = TAB_ORDER.indexOf(activeTab);
        const next = TAB_ORDER[at + 1];
        return (
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
            {at > 0 ? <button type="button" onClick={() => setActiveTab(TAB_ORDER[at - 1])} className="btn btn-ghost btn-sm"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Quay lại</button> : <span />}
            {next && <button type="button" onClick={() => setActiveTab(next)} className="btn btn-ghost btn-sm">Tiếp theo <ArrowRight aria-hidden="true" className="h-4 w-4" /></button>}
          </div>
        );
      })()}
      {isWriter && (() => {
        const last = activeTab === TAB_ORDER[TAB_ORDER.length - 1];
        const locked = isSaving || isLoading || isBlockingError || rateLimitCountdown !== null || !loaded.current;
        return (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
            <button type="button" onClick={handleValidate} disabled={isValidating || rateLimitCountdown !== null} className="btn btn-secondary mr-auto">
              {isValidating || rateLimitCountdown !== null ? <Spinner /> : <ClipboardCheck aria-hidden="true" className="h-4 w-4" />} {rateLimitCountdown !== null ? `Đợi ${rateLimitCountdown} giây` : 'Kiểm tra hồ sơ'}
            </button>
            <button type="button" onClick={handleSaveBrief} disabled={locked} className={`btn ${last ? 'btn-secondary' : 'btn-primary'}`}>
              <Save aria-hidden="true" className="h-4 w-4" /> {isSaving ? 'Đang lưu…' : 'Lưu hồ sơ'}
            </button>
            {last && (
              <button type="button" onClick={handleSaveAndReturn} disabled={locked} className="btn btn-primary">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> Lưu và quay lại gửi duyệt
              </button>
            )}
          </div>
        );
      })()}
    </div>
    </StemRequired.Provider>
  );
});
