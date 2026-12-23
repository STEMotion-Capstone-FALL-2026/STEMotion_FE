import { useState, useEffect, useCallback, useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import { getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import { formatErrorForUser } from '../../lib/errorMessages';
import {
  BookOpen,
  Compass,
  Target,
  FileCheck2,
  AlertTriangle,
  Info,
  Save,
  Plus,
  Trash2,
  Clock,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  ListOrdered,
  ArrowLeft,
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
  fieldLabel,
  findingMessage,
  severityLabel,
  resolveFindingTarget,
  type StemBriefTab,
} from './stemLabels';
import { StemLearningFields, StemCatalogFields } from './StemLearningFields';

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
  showToast: (message: string, type?: 'success' | 'info' | 'warn') => void;
}

const PRIMARY_CONTEXT_OPTIONS: { key: 'IN_CLASS_SCREEN' | 'GROUP_PRACTICE'; label: string; desc: string }[] = [
  { key: 'IN_CLASS_SCREEN', label: 'Chiếu chung trong lớp (IN_CLASS_SCREEN)', desc: 'Chiếu trên màn hình lớp học, có điểm dừng thảo luận' },
  { key: 'GROUP_PRACTICE', label: 'Thực hành nhóm (GROUP_PRACTICE)', desc: 'Học sinh thực hành theo nhóm, có đo lường và vật liệu' },
];

export interface StemBriefHandle {
  assertSubmitReady: () => void;
  saveForSubmit: () => Promise<StemViewResponse>;
  /** Saves edits not saved yet; an untouched panel is left as it is. */
  saveChanges: () => Promise<void>;
  focusFinding: (finding: Pick<StemValidationFinding, 'ruleId' | 'field'>) => void;
}

const TAB_ORDER: StemBriefTab[] = ['OVERVIEW', 'CONTEXT', 'OBJECTIVES', 'STEPS', 'EVIDENCE'];
const TAB_LABELS: Record<StemBriefTab, string> = {
  OVERVIEW: 'Tổng quan',
  CONTEXT: 'Bối cảnh',
  OBJECTIVES: 'Mục tiêu & Nhiệm vụ',
  STEPS: 'Tiến trình bài học',
  EVIDENCE: 'Minh chứng STEM',
};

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
      explanation: snippet ? `${title}: ${snippet}` : `Thể hiện thành tố ${comp} qua phân cảnh "${title}".`,
    };
  });
}

/** Before the first save the form already shows what the requirement decides; the backend stores the same. */
function startingBrief(curriculum?: CurriculumOutcome | null): StemBrief {
  if (!curriculum) return emptyStemBrief();
  const subject = curriculum.grade <= 5 && curriculum.subject === 'Physics' ? 'Science' : curriculum.subject;
  return { ...emptyStemBrief(), gradeKey: `GRADE_${curriculum.grade}`, subjectKeys: [subject] };
}

const ReqStar = () => <span aria-hidden="true" className="text-rose-600 font-bold ml-0.5">*</span>;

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

export const STANDARD_STEM_STEPS = [
  { key: 'OPENING_PROBLEM', label: '1. Mở đầu / Xác định vấn đề', description: 'Đặt vấn đề thực tiễn, tình huống kích thích tìm tòi (Bắt buộc)' },
  { key: 'BACKGROUND_KNOWLEDGE', label: '2. Nghiên cứu kiến thức nền', description: 'Tiếp cận lý thuyết, bản chất khoa học' },
  { key: 'PROPOSE_SOLUTION', label: '3. Đề xuất giải pháp', description: 'Đề xuất ý tưởng, giải pháp giải quyết vấn đề' },
  { key: 'SELECT_SOLUTION', label: '4. Lựa chọn giải pháp / Thiết kế', description: 'Thiết kế mô hình, quy trình giải pháp tối ưu' },
  { key: 'BUILD_TEST', label: '5. Chế tạo / Thử nghiệm / Đánh giá', description: 'Chế tạo sản phẩm mẫu, thử nghiệm và đánh giá số liệu' },
  { key: 'CLOSING_SHARE_REFLECT', label: '6. Chia sẻ / Thảo luận / Vận dụng', description: 'Báo cáo, thảo luận và mở rộng vận dụng thực tế (Bắt buộc)' },
] as const;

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
      const payload={
        schemaVersion:'stem.v1' as const,
        baseRevision,
        expectedScriptRevision,
        brief:{
          ...state.brief,
          steps:(state.brief.steps??[]).map(s=>({
            ...s,
            sceneIds:(s.sceneIds??[]).map(id=>sceneSaveQueue.resolveId(projectId,id))
          }))
        },
        evidence:state.evidence.map(e=>({...e,sceneId:e.sceneId?sceneSaveQueue.resolveId(projectId,e.sceneId):null}))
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
    if(legacyPending)throw new Error('Gợi ý legacy mới ở form; hãy bấm Lưu hồ sơ để xác nhận.');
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
        '✨ Đã điền sẵn khung Hồ sơ STEM & gợi ý minh chứng từ kịch bản. Hãy rà soát và bấm Lưu hồ sơ.',
        'info'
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
  const handleSaveBrief=()=>{setLegacyPending(false);setPrefillPending(false);void persist().then(()=>showToast('Đã lưu dự thảo STEM.','success')).catch(()=>{});};
  const handleSaveAndReturn=()=>{
    setLegacyPending(false);
    setPrefillPending(false);
    void persist()
      .then(()=>{
        showToast('Đã lưu hồ sơ STEM. Bạn có thể gửi duyệt kịch bản ngay bây giờ.','success');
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
    try{const saved=dirty?await persist():await scriptService.getStemBrief(projectId,versionId);
      const result=await scriptService.validateStem(projectId,versionId,{expectedBriefRevision:saved.revision,expectedScriptRevision:sceneSaveQueue.getDraftRevision(projectId)??scriptRevision,phase:'SCRIPT'});
      setFindings(result.findings);setReadiness(result.readiness);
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
      showToast('Tất cả các phân cảnh hiện tại đều đã có minh chứng STEM.', 'info');
      return;
    }
    const suggestions = buildStarterEvidenceFromScenes(missingScenes);
    setEvidence((cur) => [...cur, ...suggestions].slice(0, 200));
    showToast(`✨ Đã đề xuất thêm ${suggestions.length} minh chứng STEM từ các phân cảnh.`, 'success');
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
      control.classList.toggle('ring-2',Boolean(field));control.classList.toggle('ring-rose-400',Boolean(field));
      if(field)control.title=fieldErrors[field];
    });
  },[fieldErrors,activeTab,brief.objectives.length,brief.studentTasks.length,evidence.length]);

  // Context Management
  const handleAddSecondaryContext = () => {
    if (brief.context.secondary.length >= 4) {
      showToast('Tối đa 4 bối cảnh phụ', 'warn');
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
    <div ref={root} className="flex flex-col bg-white rounded-xl border border-slate-200 text-[13px] text-slate-800 overflow-hidden">
      {/* Top Header Bar */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-[18px] h-[18px] text-brand-600" />
          <h2 className="font-bold text-slate-900 text-[15px]">Hồ sơ STEM (DRAFT / UNVERIFIED)</h2>
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            DRAFT
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-slate-500">
            Chế độ: <strong className="text-slate-700">{currentMode}</strong>
          </span>
          <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
            readiness === 'INCOMPLETE' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
            readiness === 'READY_FOR_REVIEW' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
            'bg-slate-100 text-slate-600'
          }`}>
            {readiness}
          </span>
        </div>
      </div>

      {/* Legacy Suggestion Banner */}
      {legacySuggestion && (
        <div className="p-3 bg-brand-50 border-b border-brand-100 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Info className="w-[18px] h-[18px] text-brand-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[13px] font-semibold text-brand-900">Gợi ý chuyển đổi dữ liệu kế thừa</p>
              <p className="text-xs text-brand-700">{legacySuggestion.reason}</p>
              {legacySuggestion.primaryKey && (
                <p className="text-xs text-brand-800 mt-1">
                  Bối cảnh đề xuất: <strong>{legacySuggestion.primaryKey}</strong>
                </p>
              )}
            </div>
          </div>
          {isWriter && (
            <button
              onClick={handleAcceptLegacy}
              className="px-2.5 py-1 bg-brand-600 hover:bg-brand-700 text-white rounded font-medium text-xs shrink-0"
            >
              Áp dụng gợi ý vào form (chưa lưu)
            </button>
          )}
        </div>
      )}

      {/* Smart Prefill & Missing Checklist Helper Bar (Writer only, when fields are still missing) */}
      {isWriter && loaded.current && !isLoading && totalMissingCount > 0 && (() => {
        const missingTabs = TAB_ORDER.filter((id) => tabMissing[id] > 0);
        const curPos = TAB_ORDER.indexOf(activeTab);
        const nextMissingTab =
          TAB_ORDER.slice(curPos + 1).find((id) => tabMissing[id] > 0) ?? missingTabs[0];
        return (
          <div className="px-4 py-2.5 bg-brand-50/75 border-b border-brand-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] text-brand-900">
                <span className="font-semibold">Còn thiếu {totalMissingCount} mục bắt buộc</span> để đạt kiểm định STEM. Bấm từng mục bên dưới hoặc dùng gợi ý tự động:
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {nextMissingTab && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(nextMissingTab)}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-bold text-[13px] cursor-pointer transition-colors"
                  >
                    Tới mục thiếu tiếp theo →
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPrefilling || isSaving}
                  onClick={() => void handleSmartPrefill()}
                  className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold text-[13px] flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                >
                  <ListOrdered className="w-4 h-4" />
                  <span>{isPrefilling ? 'Đang khởi tạo...' : 'Gợi ý điền nhanh từ kịch bản'}</span>
                </button>
              </div>
            </div>
            {missingTabs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-brand-700">Checklist cần hoàn tất:</span>
                {missingTabs.map((tabId) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setActiveTab(tabId)}
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                      activeTab === tabId
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    {TAB_LABELS[tabId]} ({tabMissing[tabId]})
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {prefillPending && (
        <div role="status" className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-[13px] text-amber-900 flex items-center justify-between gap-2">
          <span>Đã điền sẵn khung Hồ sơ STEM (chưa lưu). Hãy rà soát, bổ sung nội dung chữ còn trống và bấm <strong>Lưu hồ sơ (CAS)</strong>.</span>
        </div>
      )}

      <StemErrorNotice error={error} onReload={()=>void loadBrief()} onRetryReady={()=>{setRateLimitCountdown(null);setError(null);setFieldErrors({});setDirty(false);}} onJumpToFinding={focusFinding} />
      {isLoading&&<p role="status">Đang tải hồ sơ STEM…</p>}
      {!error && Object.entries(fieldErrors).map(([field,message])=>{
        const label = field === 'request' ? 'Hồ sơ STEM' : fieldLabel(field);
        const friendly = formatErrorForUser(message, 'Dữ liệu chưa hợp lệ.');
        return (
          <p role="alert" key={field} className="px-4 py-2 text-[13px] text-rose-800 bg-rose-50 border-b border-rose-200">
            <span className="font-semibold">{label === UNKNOWN_LABEL ? 'Hồ sơ STEM' : label}:</span> {friendly}
          </p>
        );
      })}
      {/* Navigation Tabs with live progress badges */}
      <div className="flex flex-wrap border-b border-slate-200 bg-slate-100/60 px-2 pt-2 gap-1">
        {([
          { id: 'OVERVIEW' as const, label: 'Tổng quan', Icon: BookOpen },
          { id: 'CONTEXT' as const, label: 'Bối cảnh', Icon: Compass },
          { id: 'OBJECTIVES' as const, label: 'Mục tiêu & Nhiệm vụ', Icon: Target },
          { id: 'STEPS' as const, label: 'Tiến trình bài học', Icon: ListOrdered },
          { id: 'EVIDENCE' as const, label: 'Minh chứng STEM', Icon: FileCheck2 },
        ]).map(({ id, label, Icon }) => {
          const missing = tabMissing[id];
          const isDone = id === 'EVIDENCE' ? missing === 0 && evidence.length > 0 : missing === 0;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              data-tab-id={id}
              data-missing-count={missing}
              title={missing > 0 ? `${label} — thiếu ${missing} mục` : `${label} — đã đủ`}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-t border-t border-x text-[13px] cursor-pointer ${
                activeTab === id
                  ? 'bg-white border-slate-200 text-brand-600 border-b-transparent'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
              {missing > 0 ? (
                <span
                  aria-hidden="true"
                  className="ml-0.5 px-1.5 py-0.2 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200"
                >
                  thiếu {missing}
                </span>
              ) : isDone ? (
                <span
                  aria-hidden="true"
                  className="ml-0.5 px-1.5 py-0.2 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200"
                >
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Tab Content */}
      <fieldset disabled={!isWriter||isLoading||!loaded.current} className="contents">
      <div className={`p-5 space-y-5 ${!isWriter ? '[&_button]:hidden' : ''}`}>
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-4">
            <StemCatalogFields
              brief={brief}
              onChange={setBrief}
              workspaceId={workspaceId}
              scriptGradeLevel={scriptGradeLevel}
              curriculum={curriculum}
              onCatalogLoaded={handleCatalogLoaded}
            />
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                Phạm vi bài giảng trong clip<ReqStar />
              </label>
              <textarea
                name="brief.scopeOfClip" aria-label="Phạm vi clip" aria-invalid={Boolean(fieldErrors['brief.scopeOfClip']||fieldErrors['scopeOfClip'])} value={brief.scopeOfClip || ''}
                onChange={(e) => setBrief({ ...brief, scopeOfClip: e.target.value.slice(0, 4000) })}
                disabled={!isWriter}
                rows={3}
                placeholder="Mô tả phạm vi nội dung clip bao phủ (tối đa 4000 ký tự)..."
                className={`w-full p-2 text-[13px] border rounded focus:ring-1 focus:ring-brand-500 ${
                  fieldErrors['scopeOfClip'] ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
                }`}
              />
              {fieldErrors['scopeOfClip'] && (
                <p className="text-xs text-rose-600 mt-0.5">{fieldErrors['scopeOfClip']}</p>
              )}
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                Lưu ý an toàn thực hành (Safety Notes)<ReqStar />
              </label>
              <textarea
                name="brief.safetyNotes" aria-label="Lưu ý an toàn" aria-invalid={Boolean(fieldErrors['brief.safetyNotes']||fieldErrors['safetyNotes'])} value={brief.safetyNotes || ''}
                onChange={(e) => setBrief({ ...brief, safetyNotes: e.target.value.slice(0, 4000) })}
                disabled={!isWriter}
                rows={2}
                placeholder="Lưu ý an toàn khi học sinh thực hành hoặc cảnh báo rủi ro..."
                className="w-full p-2 text-[13px] border border-slate-300 rounded focus:ring-1 focus:ring-brand-500"
              />
            </div>

            {/* Validation Findings Box */}
            <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <h3 className="text-[13px] font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-brand-600" /> Kết quả kiểm tra hồ sơ
              </h3>
              {findings.length === 0 ? (
                <p className="text-[13px] text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Chưa phát hiện thiếu sót; điều này chưa có nghĩa là đã được thẩm định.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {findings.map((f, i) => (
                    <li
                      key={i}
                      className={`p-2 rounded text-[13px] flex items-start justify-between gap-2 ${
                        f.severity === 'ERROR' && currentMode === 'STRICT'
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">{severityLabel(f.severity)}:</span> {findingMessage(f)}
                          {fieldLabel(f.field) !== UNKNOWN_LABEL && (
                            <span className="text-xs text-slate-500 block">Ở mục: {fieldLabel(f.field)}</span>
                          )}
                        </div>
                      </div>
                      {f.severity === 'ERROR' && isWriter && (
                        <button
                          type="button"
                          onClick={() => focusFinding(f)}
                          className="px-2 py-0.5 rounded bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 font-semibold text-xs shrink-0 cursor-pointer"
                        >
                          Điền ngay →
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === 'CONTEXT' && (
          <div className="space-y-4">
            {/* Primary Learning Context */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                Bối cảnh học tập chính (Primary Context)<ReqStar />
              </label>
              <select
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
                className="w-full p-2 text-[13px] border border-slate-300 rounded focus:ring-1 focus:ring-brand-500 bg-white"
              >
                <option value="">-- Chưa chọn (Draft Null) --</option>
                {PRIMARY_CONTEXT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                * Ở trạng thái Draft, bối cảnh chính có thể để trống. OFF/ADVISORY hiển thị cảnh báo khi nộp duyệt; BE quyết định cuối cùng.
              </p>
            </div>

            {/* Distribution Channels */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                Kênh phân phối / Lưu trữ (Distribution Channels)
              </label>
              <div className="flex items-center gap-2">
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
                  className="rounded text-brand-600 focus:ring-brand-500"
                />
                <label htmlFor="chan_dept" className="text-[13px] text-slate-700">
                  Kho học liệu tổ chuyên môn (DEPARTMENT_LIBRARY)
                </label>
              </div>
            </div>

            {/* Secondary Contexts */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[13px] font-semibold text-slate-700">
                  Bối cảnh phụ (Secondary Contexts: {brief.context.secondary.length}/4)
                </label>
                {isWriter && brief.context.secondary.length < 4 && (
                  <button
                    onClick={handleAddSecondaryContext}
                    className="flex items-center gap-1 text-[13px] text-brand-600 hover:text-brand-800 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm bối cảnh phụ
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {brief.context.secondary.map((sec, idx) => (
                  <div key={idx} className="p-2.5 rounded border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[13px] text-slate-700">#{idx + 1}</span>
                      {isWriter && (
                        <button
                          onClick={() => handleRemoveSecondaryContext(idx)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <select
                      name="brief.context.secondary"
                      aria-label={`Bối cảnh phụ ${idx+1}`}
                      value={sec.key}
                      disabled={!isWriter}
                      onChange={e=>handleUpdateSecondaryContext(idx,{key:e.target.value as ContextEntry['key']})}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-700 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {PRIMARY_CONTEXT_OPTIONS.map(option=><option key={option.key} value={option.key}>{option.label}</option>)}
                    </select>
                    <input
                      type="text"
                      placeholder="Điều kiện sử dụng (condition)..."
                      name="brief.context.secondary.condition" value={sec.condition || ''}
                      onChange={(e) => handleUpdateSecondaryContext(idx, { condition: e.target.value })}
                      disabled={!isWriter}
                      className="w-full p-1.5 text-[13px] border border-slate-300 rounded bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Biến thể điều chỉnh (adaptations)..."
                      name="brief.context.secondary.adaptations" value={sec.adaptations || ''}
                      onChange={(e) => handleUpdateSecondaryContext(idx, { adaptations: e.target.value })}
                      disabled={!isWriter}
                      className="w-full p-1.5 text-[13px] border border-slate-300 rounded bg-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'OBJECTIVES' && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 rounded border border-amber-200 text-amber-800 text-[13px]">
              Mục tiêu học tập và nhiệm vụ của học sinh cần liên kết trực tiếp với yêu cầu cần đạt của bài học.
            </div>
            <StemLearningFields brief={brief} onChange={setBrief} catalog={catalogEntries} hasCurriculum={Boolean(curriculum)} />
            <p>Biến thể, nhiệm vụ hoặc yêu cầu an toàn mâu thuẫn: đề nghị tách brief/version để người có chuyên môn quyết định.</p>
          </div>
        )}

        {activeTab === 'STEPS' && (() => {
          const stepGradeNum = parseGradeNumber(brief.gradeKey || scriptGradeLevel);
          const isPrimarySteps = stepGradeNum !== null && stepGradeNum >= 1 && stepGradeNum <= 5;
          return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 pb-2 border-b">
              <div>
                <h3 className="font-bold text-slate-800 text-[13px]">
                  {isPrimarySteps
                    ? 'Tiến trình bài học STEM Tiểu học (CV 909/BGDĐT-GDTH — 4 bước)'
                    : 'Tiến trình hoạt động STEM Trung học (CV 3089/BGDĐT-GDTrH — 5 hoạt động)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isPrimarySteps
                    ? 'Ánh xạ 4 bước CV 909 & TT 86/2026/TT-BGDĐT trên khung kiểm định hệ thống: Mở đầu và Kết thúc/Vận dụng bắt buộc gắn với phân cảnh hoặc nhiệm vụ.'
                    : 'Ánh xạ 5 hoạt động CV 3089 & TT 86/2026/TT-BGDĐT trên khung kiểm định hệ thống: Mở đầu và Chia sẻ/Thảo luận bắt buộc gắn với phân cảnh hoặc nhiệm vụ.'}
                </p>
              </div>
              {isWriter && (
                <button
                  type="button"
                  onClick={handleApplyDefaultSteps}
                  className="px-2.5 py-1 bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 rounded font-semibold text-xs shrink-0 cursor-pointer"
                >
                  Áp dụng khung tiến trình chuẩn
                </button>
              )}
            </div>

            {/* Findings cảnh báo chung */}
            {findings.filter(f => f.ruleId === 'TECH-LESSON-ORDER').map((f, i) => (
              <div key={i} role="alert" className="p-2 bg-rose-50 border border-rose-300 text-rose-800 rounded font-semibold text-[13px]">
                Lỗi thứ tự: {findingMessage(f)}
              </div>
            ))}
            {findings.filter(f => f.ruleId === 'TECH-LESSON-STEPS').map((f, i) => (
              <div key={i} role="status" className="p-2 bg-amber-50 border border-amber-300 text-amber-800 rounded text-[13px]">
                Cảnh báo tiến trình: {findingMessage(f)}
              </div>
            ))}

            {/* Tóm tắt nhanh các phân cảnh để Writer đối chiếu không cần chuyển tab */}
            {scenes.length > 0 && (
              <details className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-[13px]">
                <summary className="font-semibold text-slate-700 cursor-pointer select-none">
                  Xem nhanh nội dung {scenes.length} phân cảnh trong kịch bản (đối chiếu khi gắn bước)
                </summary>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                  {scenes.map((sc, sIdx) => (
                    <div key={sc.id} className="p-2 rounded bg-white border border-slate-200">
                      <div className="font-bold text-slate-800 truncate">
                        #{sIdx + 1}. {sc.title || sc.id} <span className="text-[11px] font-mono text-brand-600">({sc.type})</span>
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                        {sc.narration?.trim() || 'Chưa có lời thoại.'}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
            )}

            {/* Danh sách 6 bước */}
            <div className="space-y-3">
              {STANDARD_STEM_STEPS.map((stdStep) => {
                const currentStep = (brief.steps ?? []).find(s => s.stepKey === stdStep.key);
                const isStepPresent = Boolean(currentStep);
                const sceneIds = currentStep?.sceneIds ?? [];
                const activityKey = currentStep?.activityKey ?? '';
                const objectiveKeys = currentStep?.objectiveKeys ?? [];

                const openingErr = stdStep.key === 'OPENING_PROBLEM' && findings.find(f => f.ruleId === 'TECH-LESSON-OPENING' || f.field?.includes('OPENING_PROBLEM'));
                const closingErr = stdStep.key === 'CLOSING_SHARE_REFLECT' && findings.find(f => f.ruleId === 'TECH-LESSON-CLOSING' || f.field?.includes('CLOSING_SHARE_REFLECT'));
                const stepHasError = Boolean(openingErr || closingErr);

                return (
                  <div
                    key={stdStep.key}
                    data-testid={`lesson-step-${stdStep.key}`}
                    className={`p-3 rounded-lg border transition-colors ${
                      stepHasError
                        ? 'bg-rose-50/50 border-rose-300'
                        : isStepPresent
                        ? 'bg-white border-slate-200 shadow-2xs'
                        : 'bg-slate-50 border-dashed border-slate-300 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900 text-[13px]">
                          {stdStep.label}
                          {(stdStep.key === 'OPENING_PROBLEM' || stdStep.key === 'CLOSING_SHARE_REFLECT') && <ReqStar />}
                        </span>
                        <p className="text-xs text-slate-500">{stdStep.description}</p>
                      </div>
                      <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                        isStepPresent ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {stdStep.key}
                      </span>
                    </div>

                    {/* Lỗi cụ thể từng ô */}
                    {openingErr && (
                      <p role="alert" className="text-rose-600 font-bold text-xs mt-1">
                        {findingMessage(openingErr)}
                      </p>
                    )}
                    {closingErr && (
                      <p role="alert" className="text-rose-600 font-bold text-xs mt-1">
                        {findingMessage(closingErr)}
                      </p>
                    )}

                    {/* Phân cảnh liên kết */}
                    <div className="mt-2.5 space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Phân cảnh trong kịch bản liên kết (Scene IDs):
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {scenes.map((sc) => {
                          const isBound = sceneIds.includes(sc.id);
                          return (
                            <label
                              key={sc.id}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs cursor-pointer ${
                                isBound
                                  ? 'bg-brand-50 border-brand-300 text-brand-900 font-medium'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <input
                                type="checkbox"
                                name={`step.${stdStep.key}.scene.${sc.id}`}
                                aria-label={`Cảnh ${sc.title || sc.id}`}
                                checked={isBound}
                                disabled={!isWriter}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...sceneIds, sc.id]
                                    : sceneIds.filter(id => id !== sc.id);
                                  handleUpdateStep(stdStep.key, { sceneIds: next });
                                }}
                                className="w-3 h-3 text-brand-600 rounded"
                              />
                              <span className="truncate max-w-[140px]">{sc.title || getSceneTypeLabel(sc.type)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Nhiệm vụ học sinh & Mục tiêu */}
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-0.5">
                          Gắn nhiệm vụ học sinh (Activity):
                        </label>
                        <select
                          name={`step.${stdStep.key}.activityKey`}
                          aria-label={`Nhiệm vụ cho ${stdStep.key}`}
                          value={activityKey}
                          disabled={!isWriter}
                          onChange={(e) => handleUpdateStep(stdStep.key, { activityKey: e.target.value || null })}
                          className="w-full text-xs px-2 py-1 border border-slate-300 rounded bg-white"
                        >
                          <option value="">Không gắn nhiệm vụ</option>
                          {brief.studentTasks.map((t, tIdx) => (
                            <option key={t.key} value={t.key}>
                              Nhiệm vụ #{tIdx + 1}: {t.learnerAction?.trim() ? t.learnerAction.slice(0, 45) : t.key}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-0.5">
                          Mục tiêu cần đạt liên kết:
                        </label>
                        <select
                          name={`step.${stdStep.key}.objectiveKeys`}
                          aria-label={`Mục tiêu cho ${stdStep.key}`}
                          value={objectiveKeys[0] || ''}
                          disabled={!isWriter}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleUpdateStep(stdStep.key, { objectiveKeys: val ? [val] : [] });
                          }}
                          className="w-full text-xs px-2 py-1 border border-slate-300 rounded bg-white"
                        >
                          <option value="">Không chọn mục tiêu</option>
                          {brief.objectives.map((o, oIdx) => (
                            <option key={o.key} value={o.key}>
                              Mục tiêu #{oIdx + 1}: {o.learnerAction?.trim() ? o.learnerAction.slice(0, 45) : o.key}
                            </option>
                          ))}
                        </select>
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
              <label className="text-[13px] font-semibold text-slate-700">
                Minh chứng thành tố STEM ({evidence.length}/200)
              </label>
              {isWriter && (
                <div className="flex items-center gap-2">
                  {scenes.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSuggestEvidenceFromScenes}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 text-[13px] font-semibold cursor-pointer"
                    >
                      <ListOrdered className="w-3.5 h-3.5" /> Tự đề xuất từ các cảnh
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddEvidence}
                    className="flex items-center gap-1 text-[13px] text-brand-600 hover:text-brand-800 font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Gán minh chứng
                  </button>
                </div>
              )}
            </div>

            {evidence.length === 0 ? (
              <p className="text-[13px] text-slate-400 italic">Chưa có minh chứng thành tố S/T/E/M nào được gán.</p>
            ) : (
              <div className="space-y-2">
                {evidence.map((ev, idx) => (
                  <div key={ev.id || idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          name="evidence.component" value={ev.component}
                          onChange={(e) => handleUpdateEvidence(idx, { component: e.target.value as any })}
                          disabled={!isWriter}
                          className="px-2.5 py-1 text-[13px] font-bold rounded-lg bg-brand-100 text-brand-900 border border-brand-200 focus:outline-none focus:border-brand-500 cursor-pointer"
                        >
                          <option value="S">S - Science</option>
                          <option value="T">T - Technology</option>
                          <option value="E">E - Engineering</option>
                          <option value="M">M - Mathematics</option>
                        </select>
                        <select
                          name="evidence.sceneId" value={ev.sceneId || ''}
                          onChange={(e) => handleUpdateEvidence(idx, { sceneId: e.target.value || null })}
                          disabled={!isWriter}
                          className="px-2.5 py-1 text-[13px] font-medium text-slate-700 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 cursor-pointer"
                        >
                          <option value="">-- Ngoài clip (Task) --</option>{ev.sceneId&&!scenes.some(scene=>scene.id===ev.sceneId)&&<option value={ev.sceneId}>Orphan: {ev.sceneId}</option>}
                          {scenes.map((s, sIdx) => (
                            <option key={s.id} value={s.id}>
                              Cảnh #{sIdx + 1}: {s.title || s.id}
                            </option>
                          ))}
                        </select>
                      </div>
                      {isWriter && (
                        <button onClick={() => handleRemoveEvidence(idx)} className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {ev.sceneId&&!scenes.some(scene=>scene.id===ev.sceneId)&&<p role="alert" className="text-[13px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">Minh chứng orphan: cảnh {ev.sceneId} không còn; cần xác nhận, không xóa ngầm.</p>}
                    {(() => {
                      const linkedScene = ev.sceneId ? scenes.find((sc) => sc.id === ev.sceneId) : undefined;
                      if (!linkedScene) return null;
                      return (
                        <div className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[13px] text-slate-600">
                          <span className="font-semibold text-slate-700">Nội dung cảnh:</span>{' '}
                          {linkedScene.narration?.trim() || linkedScene.title || 'Chưa có lời thoại.'}
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        name="evidence.taskKey"
                        aria-label={`Task minh chứng ${idx+1}`}
                        value={ev.taskKey??''}
                        disabled={!isWriter}
                        onChange={e=>handleUpdateEvidence(idx,{taskKey:e.target.value||null})}
                        className="w-full px-2.5 py-1.5 text-[13px] font-medium text-slate-700 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                      >
                        <option value="">Không gắn nhiệm vụ</option>
                        {brief.studentTasks.map((t, tIdx) => (
                          <option key={t.key} value={t.key}>
                            Nhiệm vụ #{tIdx + 1}: {t.learnerAction?.trim() ? t.learnerAction.slice(0, 45) : t.key}
                          </option>
                        ))}
                      </select>
                      <select
                        name="evidence.objectiveKey"
                        aria-label={`Mục tiêu minh chứng ${idx+1}`}
                        value={ev.objectiveKey??''}
                        disabled={!isWriter}
                        onChange={e=>handleUpdateEvidence(idx,{objectiveKey:e.target.value||null})}
                        className="w-full px-2.5 py-1.5 text-[13px] font-medium text-slate-700 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                      >
                        <option value="">Không gắn mục tiêu</option>
                        {brief.objectives.map((o, oIdx) => (
                          <option key={o.key} value={o.key}>
                            Mục tiêu #{oIdx + 1}: {o.learnerAction?.trim() ? o.learnerAction.slice(0, 45) : o.key}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="Giải trình minh chứng (Explanation)..."
                      name="evidence.explanation" value={ev.explanation || ''}
                      onChange={(e) => handleUpdateEvidence(idx, { explanation: e.target.value.slice(0, 4000) })}
                      disabled={!isWriter}
                      className="w-full px-2.5 py-1.5 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                    />
                  </div>
                ))}
              </div>
            )}
          </fieldset>
        )}

        {/* Step Navigation Footer inside Tab Content */}
        {(() => {
          const curIdx = TAB_ORDER.indexOf(activeTab);
          const prevTab = curIdx > 0 ? TAB_ORDER[curIdx - 1] : null;
          const nextTab = curIdx < TAB_ORDER.length - 1 ? TAB_ORDER[curIdx + 1] : null;
          return (
            <div className="pt-3 mt-4 border-t border-slate-200 flex items-center justify-between gap-2">
              {prevTab ? (
                <button
                  type="button"
                  onClick={() => setActiveTab(prevTab)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[13px] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại</span>
                </button>
              ) : (
                <span />
              )}
              {nextTab ? (
                <button
                  type="button"
                  onClick={() => setActiveTab(nextTab)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-[13px] cursor-pointer shadow-2xs"
                >
                  <span>Tiếp theo →</span>
                </button>
              ) : (
                isWriter && (
                  <button
                    type="button"
                    onClick={handleSaveAndReturn}
                    disabled={isSaving || isLoading || isBlockingError || rateLimitCountdown !== null || !loaded.current}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[13px] cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSaving ? 'Đang lưu...' : 'Lưu & Quay lại gửi duyệt'}</span>
                  </button>
                )
              )}
            </div>
          );
        })()}
      </div>

      </fieldset>
      {/* Bottom Action Footer */}
      {isWriter && (
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <button
            onClick={handleValidate}
            disabled={isValidating || rateLimitCountdown !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-[13px] disabled:opacity-50"
          >
            {rateLimitCountdown !== null ? (
              <>
                <Clock className="w-4 h-4 text-amber-600 animate-spin" /> Đợi {rateLimitCountdown}s
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4 text-brand-600" /> Kiểm tra quy tắc
              </>
            )}
          </button>

          <button
            onClick={handleSaveBrief}
            disabled={isSaving || isLoading || isBlockingError || rateLimitCountdown !== null || !loaded.current}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-bold text-[13px] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" /> {isSaving ? 'Đang lưu...' : 'Lưu hồ sơ (CAS)'}
          </button>
        </div>
      )}
    </div>
  );
});
