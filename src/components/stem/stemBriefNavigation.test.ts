import { describe, expect, it } from 'vitest';
import { emptyStemBrief } from '../../services/stemClient';
import type { StemValidationFinding } from '../../types/stem';
import { anchorsForFinding, canFixFinding, gradeKeyFromLevel, missingByTab, progressLabel, tabForFinding } from './stemBriefNavigation';
import { prefillBrief } from './stemBriefPrefill';

const F = (ruleId: string, field: string, severity = 'ERROR', message = 'x'): StemValidationFinding =>
  ({ ruleId, field, severity, message }) as StemValidationFinding;

describe('tabForFinding', () => {
  it('sends each rule to the tab where it is fixed', () => {
    expect(tabForFinding(F('TECH-CATALOG', 'brief'))).toBe('OVERVIEW');
    expect(tabForFinding(F('TECH-SCOPE', 'brief'))).toBe('OVERVIEW');
    expect(tabForFinding(F('TECH-CONTEXT', 'brief.context.primary'))).toBe('CONTEXT');
    expect(tabForFinding(F('TECH-OBJECTIVE', 'brief.objectives.OBJ-1'))).toBe('OBJECTIVES');
    expect(tabForFinding(F('TECH-TASK', 'brief.studentTasks'))).toBe('OBJECTIVES');
    expect(tabForFinding(F('TECH-LESSON-OPENING', 'brief.steps.OPENING_PROBLEM'))).toBe('STEPS');
    expect(tabForFinding(F('TECH-LESSON-CLOSING', 'brief.steps.CLOSING_SHARE_REFLECT'))).toBe('STEPS');
    expect(tabForFinding(F('TECH-LESSON-ORDER', 'brief.steps'))).toBe('STEPS');
  });
  it('falls back to the field for a rule it does not know', () => {
    expect(tabForFinding(F('TECH-NEW', 'evidence[2].sceneId'))).toBe('EVIDENCE');
    expect(tabForFinding(F('TECH-NEW', 'brief.context.secondary'))).toBe('CONTEXT');
    expect(tabForFinding(F('TECH-NEW', 'brief.scopeOfClip'))).toBe('OVERVIEW');
  });
  it('offers no fix for "not yet verified"', () => {
    expect(canFixFinding(F('TECH-PROVENANCE', 'brief', 'WARN'))).toBe(false);
    expect(canFixFinding(F('TECH-TASK', 'brief.studentTasks'))).toBe(true);
  });
});

describe('anchorsForFinding', () => {
  it('points a catalog finding at the first empty catalog field', () => {
    const brief = emptyStemBrief();
    expect(anchorsForFinding(F('TECH-CATALOG', 'brief'), brief)[0]).toBe('brief.policyVersionId');
    expect(anchorsForFinding(F('TECH-CATALOG', 'brief'), { ...brief, policyVersionId: 'p' })[0]).toBe('brief.gradeKey');
    expect(anchorsForFinding(F('TECH-CATALOG', 'brief'), { ...brief, policyVersionId: 'p', gradeKey: 'GRADE_8' })[0]).toBe('brief.outcomeIds');
  });
  it('points a scope finding at whichever of scope and safety is empty', () => {
    expect(anchorsForFinding(F('TECH-SCOPE', 'brief'), emptyStemBrief())).toEqual(['brief.scopeOfClip']);
    expect(anchorsForFinding(F('TECH-SCOPE', 'brief'), { ...emptyStemBrief(), scopeOfClip: 'Lực đẩy' })).toEqual(['brief.safetyNotes']);
  });
  it('tries the exact item first, then its list', () => {
    expect(anchorsForFinding(F('TECH-OBJECTIVE', 'brief.objectives.OBJ-1'))).toEqual(['brief.objectives.OBJ-1', 'brief.objectives', 'brief']);
    expect(anchorsForFinding(F('TECH-LESSON-OPENING', 'brief.steps.OPENING_PROBLEM'))[0]).toBe('brief.steps.OPENING_PROBLEM');
  });
});

describe('missingByTab and progressLabel', () => {
  const findings = [
    F('TECH-CATALOG', 'brief'), F('TECH-SCOPE', 'brief'), F('TECH-CONTEXT', 'brief.context.primary'),
    F('TECH-OBJECTIVE', 'brief.objectives.A'), F('TECH-OBJECTIVE', 'brief.objectives.A'),
    F('TECH-LESSON-OPENING', 'brief.steps.OPENING_PROBLEM'), F('TECH-LESSON-STEPS', 'brief.steps', 'WARN'),
  ];
  it('counts blocking findings per tab, once each', () => {
    expect(missingByTab(findings)).toEqual({ OVERVIEW: 2, CONTEXT: 1, OBJECTIVES: 1, STEPS: 1, EVIDENCE: 0 });
  });
  it('says how many items are missing, or that the brief is ready', () => {
    const byTab = missingByTab(findings);
    expect(progressLabel({ loaded: true, mode: 'STRICT', exists: true, missing: 5, byTab })).toEqual({ text: 'Thiếu 5 mục', ready: false });
    expect(progressLabel({ loaded: true, mode: 'ADVISORY', exists: true, missing: 0, byTab })).toEqual({ text: '✓ Sẵn sàng', ready: true });
    expect(progressLabel({ loaded: true, mode: 'STRICT', exists: false, missing: 0, byTab })).toEqual({ text: 'Chưa điền', ready: false });
    expect(progressLabel({ loaded: true, mode: 'OFF', exists: true, missing: 3, byTab })).toBeNull();
    expect(progressLabel({ loaded: false, mode: 'STRICT', exists: true, missing: 3, byTab })).toBeNull();
  });
});

describe('prefillBrief', () => {
  const source = {
    gradeLevel: 'Lớp 8', subject: 'Physics', sceneIds: ['s1', 's2', 's3'],
    defaultPolicyVersionId: 'policy-thcs', catalogSubjects: ['Physics', 'Math'],
  };
  it('maps "Lớp 8" to GRADE_8', () => {
    expect(gradeKeyFromLevel('Lớp 8')).toBe('GRADE_8');
    expect(gradeKeyFromLevel('Lớp 11')).toBe('GRADE_11');
    expect(gradeKeyFromLevel('THCS')).toBeNull();
  });
  it('fills an empty brief from the project without choosing outcomes', () => {
    const { brief, filled } = prefillBrief(emptyStemBrief(), source);
    expect(brief.policyVersionId).toBe('policy-thcs');
    expect(brief.gradeKey).toBe('GRADE_8');
    expect(brief.subjectKeys).toEqual(['Physics']);
    expect(brief.outcomeIds).toEqual([]);
    expect(brief.context.primary).toEqual({ key: 'IN_CLASS_SCREEN', condition: '' });
    expect(brief.distributionChannels).toEqual(['DEPARTMENT_LIBRARY']);
    expect(brief.objectives).toEqual([{ key: 'objective_1', learnerAction: '', observableEvidence: '', outcomeId: null }]);
    expect(brief.studentTasks).toHaveLength(1);
    expect(brief.studentTasks[0]).toMatchObject({ key: 'task_1', executionContextKey: 'IN_CLASS_SCREEN' });
    expect(brief.steps?.map((s) => s.stepKey)).toEqual([
      'OPENING_PROBLEM', 'BACKGROUND_KNOWLEDGE', 'PROPOSE_SOLUTION', 'SELECT_SOLUTION', 'BUILD_TEST', 'CLOSING_SHARE_REFLECT',
    ]);
    expect(brief.steps?.[0].sceneIds).toEqual(['s1']);
    expect(brief.steps?.[5].sceneIds).toEqual(['s3']);
    expect(filled.length).toBeGreaterThan(5);
  });
  it('keeps everything the writer already entered', () => {
    const mine = {
      ...emptyStemBrief(), policyVersionId: 'mine', gradeKey: 'GRADE_9', subjectKeys: ['Math'],
      context: { primary: { key: 'GROUP_PRACTICE' as const, condition: 'Nhóm 4' }, secondary: [] },
      objectives: [{ key: 'o', learnerAction: 'Đo', observableEvidence: 'Bảng', outcomeId: null }],
      steps: [{ stepKey: 'OPENING_PROBLEM', sceneIds: ['s2'], activityKey: null, objectiveKeys: [] }],
    };
    const { brief } = prefillBrief(mine, source);
    expect(brief.policyVersionId).toBe('mine');
    expect(brief.gradeKey).toBe('GRADE_9');
    expect(brief.subjectKeys).toEqual(['Math']);
    expect(brief.context.primary).toEqual({ key: 'GROUP_PRACTICE', condition: 'Nhóm 4' });
    expect(brief.objectives).toEqual(mine.objectives);
    expect(brief.studentTasks[0].executionContextKey).toBe('GROUP_PRACTICE');
    expect(brief.steps?.[0].sceneIds).toEqual(['s2']);
  });
  it('does not suggest a subject the catalog does not know', () => {
    expect(prefillBrief(emptyStemBrief(), { ...source, catalogSubjects: ['Math'] }).brief.subjectKeys).toEqual([]);
  });
  it('returns the same brief when nothing is empty', () => {
    const once = prefillBrief(emptyStemBrief(), source).brief;
    const again = prefillBrief(once, source);
    expect(again.filled).toEqual([]);
    expect(again.brief).toBe(once);
  });
});
