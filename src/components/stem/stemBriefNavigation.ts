// Where each STEM finding is fixed in the "Hồ sơ STEM" panel, and how complete
// each tab is. Counts come from the server's findings, so the badges follow the
// same rules the server applies when the script is submitted.
import type { StemBrief, StemValidationFinding } from '../../types/stem';
import { fieldLabel, findingMessage } from './stemLabels';

export type StemBriefTab = 'OVERVIEW' | 'CONTEXT' | 'OBJECTIVES' | 'STEPS' | 'EVIDENCE';

export const STEM_BRIEF_TABS: { key: StemBriefTab; label: string }[] = [
  { key: 'OVERVIEW', label: 'Tổng quan' },
  { key: 'CONTEXT', label: 'Bối cảnh' },
  { key: 'OBJECTIVES', label: 'Mục tiêu & Nhiệm vụ' },
  { key: 'STEPS', label: 'Tiến trình 6 bước' },
  { key: 'EVIDENCE', label: 'Minh chứng STEM' },
];

const TAB_FOR_RULE: Record<string, StemBriefTab> = {
  'TECH-BRIEF': 'OVERVIEW',
  'TECH-CATALOG': 'OVERVIEW',
  'TECH-SCOPE': 'OVERVIEW',
  'TECH-POLICY': 'OVERVIEW',
  'TECH-PROVENANCE': 'OVERVIEW',
  'TECH-CONTEXT': 'CONTEXT',
  'TECH-OBJECTIVE': 'OBJECTIVES',
  'TECH-TASK': 'OBJECTIVES',
  'TECH-CONTRIBUTION': 'OBJECTIVES',
  'TECH-LESSON-OPENING': 'STEPS',
  'TECH-LESSON-CLOSING': 'STEPS',
  'TECH-LESSON-ORDER': 'STEPS',
  'TECH-LESSON-STEPS': 'STEPS',
  'TECH-EVIDENCE': 'EVIDENCE',
};

/** Rules a writer cannot fix by filling the form (e.g. "not yet scientifically verified"). */
const NOT_FIXABLE = new Set(['TECH-PROVENANCE']);

type FindingRef = Pick<StemValidationFinding, 'ruleId' | 'field'>;

const plainField = (field?: string | null) => (field ?? '').replace(/\[[^\]]*\]/g, '');

export function tabForFinding(finding: FindingRef): StemBriefTab {
  const byRule = TAB_FOR_RULE[finding.ruleId];
  if (byRule) return byRule;
  const field = plainField(finding.field);
  if (field.startsWith('brief.context')) return 'CONTEXT';
  if (/^brief\.(objectives|studentTasks|contributions)/.test(field)) return 'OBJECTIVES';
  if (field.startsWith('brief.steps')) return 'STEPS';
  if (field.startsWith('evidence')) return 'EVIDENCE';
  return 'OVERVIEW';
}

export const canFixFinding = (finding: FindingRef) => !NOT_FIXABLE.has(finding.ruleId);

/**
 * The form control or section to scroll to, as `data-stem-field` / `name` values
 * tried in order. The brief tells which of several empty fields a rule means.
 */
export function anchorsForFinding(finding: FindingRef, brief?: StemBrief | null): string[] {
  const field = plainField(finding.field);
  const blank = (v?: string | null) => !v || !v.trim();
  switch (finding.ruleId) {
    case 'TECH-CATALOG':
      if (!brief || !brief.policyVersionId) return ['brief.policyVersionId', 'brief.catalog'];
      if (!brief.gradeKey) return ['brief.gradeKey', 'brief.catalog'];
      return ['brief.outcomeIds', 'brief.catalog'];
    case 'TECH-SCOPE':
      return brief && !blank(brief.scopeOfClip) ? ['brief.safetyNotes'] : ['brief.scopeOfClip'];
    case 'TECH-LESSON-OPENING':
      return ['brief.steps.OPENING_PROBLEM', 'brief.steps'];
    case 'TECH-LESSON-CLOSING':
      return ['brief.steps.CLOSING_SHARE_REFLECT', 'brief.steps'];
    default:
      break;
  }
  const anchors: string[] = [];
  // "brief.objectives.OBJ-1" → that objective, then the list.
  for (let f = field; f; f = f.includes('.') ? f.slice(0, f.lastIndexOf('.')) : '') anchors.push(f);
  return anchors.length ? anchors : ['brief'];
}

/** Blocking findings per tab, counting each distinct sentence and place once. */
export function missingByTab(findings: StemValidationFinding[]): Record<StemBriefTab, number> {
  const counts: Record<StemBriefTab, number> = { OVERVIEW: 0, CONTEXT: 0, OBJECTIVES: 0, STEPS: 0, EVIDENCE: 0 };
  const seen = new Set<string>();
  for (const f of findings) {
    if (f.severity !== 'ERROR') continue;
    const key = `${findingMessage(f)}|${fieldLabel(f.field)}|${plainField(f.field)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts[tabForFinding(f)]++;
  }
  return counts;
}

export interface StemBriefProgress {
  /** False until the brief has loaded once. */
  loaded: boolean;
  /** STEM mode in force for the workspace (OFF, ADVISORY, STRICT). */
  mode: string;
  /** A brief has been saved for this version. */
  exists: boolean;
  /** Distinct blocking findings left. */
  missing: number;
  byTab: Record<StemBriefTab, number>;
}

/** "Thiếu 7 mục" / "Sẵn sàng" for the Writer's toolbar; null when there is nothing to say. */
export function progressLabel(p: StemBriefProgress | null): { text: string; ready: boolean } | null {
  if (!p || !p.loaded || p.mode === 'OFF') return null;
  if (p.missing > 0) return { text: `Thiếu ${p.missing} mục`, ready: false };
  if (!p.exists) return { text: 'Chưa điền', ready: false };
  return { text: '✓ Sẵn sàng', ready: true };
}

/** GRADE_8 from "Lớp 8"; null when the grade has no number. */
export function gradeKeyFromLevel(level?: string | null): string | null {
  const n = level?.match(/(\d{1,2})/)?.[1];
  return n ? `GRADE_${Number(n)}` : null;
}
