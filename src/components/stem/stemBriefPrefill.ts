// "Gợi ý điền nhanh từ kịch bản": fills the empty parts of a STEM brief from what
// the project already knows. It never overwrites what the writer entered, never
// picks curriculum outcomes (a teacher's call), and never saves or submits: the
// writer reviews the form and saves it.
import type { LessonStep, StemBrief } from '../../types/stem';
import { STANDARD_STEM_STEPS } from './stemSteps';
import { gradeKeyFromLevel } from './stemBriefNavigation';

export interface PrefillSource {
  gradeLevel?: string | null;
  subject?: string | null;
  sceneIds: string[];
  /** The workspace's default STEM policy, if one is set. */
  defaultPolicyVersionId?: string | null;
  /** Subject keys the catalog knows; a subject outside it is not suggested. */
  catalogSubjects: string[];
}

export interface PrefillResult {
  brief: StemBrief;
  /** Vietnamese names of what was filled, for the confirmation message. */
  filled: string[];
}

const blank = (v?: string | null) => !v || !v.trim();
const freeKey = (base: string, taken: string[]) => {
  for (let n = 1; ; n++) if (!taken.includes(`${base}_${n}`)) return `${base}_${n}`;
};

export function prefillBrief(current: StemBrief, source: PrefillSource): PrefillResult {
  const filled: string[] = [];
  const b: StemBrief = { ...current, context: { ...current.context } };

  if (!b.policyVersionId && source.defaultPolicyVersionId) {
    b.policyVersionId = source.defaultPolicyVersionId;
    filled.push('chính sách STEM mặc định của workspace');
  }
  const grade = gradeKeyFromLevel(source.gradeLevel);
  if (!b.gradeKey && grade) {
    b.gradeKey = grade;
    filled.push(`lớp (${source.gradeLevel})`);
  }
  if (!b.subjectKeys.length && source.subject && source.catalogSubjects.includes(source.subject)) {
    b.subjectKeys = [source.subject];
    filled.push('môn chính');
  }
  if (!b.context.primary) {
    b.context.primary = { key: 'IN_CLASS_SCREEN', condition: '' };
    filled.push('bối cảnh chiếu chung trong lớp');
  }
  if (!b.distributionChannels.includes('DEPARTMENT_LIBRARY')) {
    b.distributionChannels = [...b.distributionChannels, 'DEPARTMENT_LIBRARY'];
    filled.push('kênh kho học liệu tổ chuyên môn');
  }
  if (!b.objectives.length) {
    b.objectives = [{
      key: freeKey('objective', []),
      learnerAction: '',
      observableEvidence: '',
      // Only an unambiguous choice: the one outcome the writer already picked.
      outcomeId: b.outcomeIds.length === 1 ? b.outcomeIds[0] : null,
    }];
    filled.push('khung 1 mục tiêu');
  }
  if (!b.studentTasks.length) {
    b.studentTasks = [{
      key: freeKey('task', []),
      learnerAction: '',
      teacherSupport: '',
      materials: '',
      safety: '',
      assessmentEvidence: '',
      executionContextKey: b.context.primary?.key ?? null,
    }];
    filled.push('khung 1 nhiệm vụ học sinh');
  }

  const existing = new Map((b.steps ?? []).map((s) => [s.stepKey, s]));
  const first = source.sceneIds[0];
  const last = source.sceneIds[source.sceneIds.length - 1];
  const bound = (s?: LessonStep) => Boolean(s && (s.sceneIds.some((id) => !blank(id)) || !blank(s.activityKey)));
  let stepsChanged = false;
  const steps = STANDARD_STEM_STEPS.map((std): LessonStep => {
    const found = existing.get(std.key);
    const step: LessonStep = found ? { ...found } : { stepKey: std.key, sceneIds: [], activityKey: null, objectiveKeys: [] };
    if (!found) stepsChanged = true;
    if (std.key === 'OPENING_PROBLEM' && !bound(found) && first) {
      step.sceneIds = [first];
      stepsChanged = true;
      filled.push('cảnh đầu vào Bước 1');
    }
    if (std.key === 'CLOSING_SHARE_REFLECT' && !bound(found) && last) {
      step.sceneIds = [last];
      stepsChanged = true;
      filled.push('cảnh cuối vào Bước 6');
    }
    return step;
  });
  // Steps the writer added outside the template stay; the server reports their order.
  const extra = (b.steps ?? []).filter((s) => !STANDARD_STEM_STEPS.some((std) => std.key === s.stepKey));
  if (stepsChanged) b.steps = [...steps, ...extra];

  return { brief: filled.length ? b : current, filled };
}
