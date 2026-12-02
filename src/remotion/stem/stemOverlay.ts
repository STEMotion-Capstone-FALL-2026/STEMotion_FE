import type { STEMSubject, StemComponent, StemVideoOverlay, StemVideoPart, StemViewResponse } from '@/types/stem';

/**
 * The STEM layer's data side: one look per S-T-E-M component, the same overlay the BE builds for
 * renders (StemVideoOverlay.java, keep the two in step), and the scene-level selectors the layer
 * draws from.
 */

export const STEM_ORDER: StemComponent[] = ['S', 'T', 'E', 'M'];

export interface StemComponentLook {
  letter: StemComponent;
  label: string;
  /** Strong fill for tiles and accents. */
  color: string;
  /** Soft tint for row backgrounds. */
  tint: string;
  /** Darker shade for text on light paper (notebook theme), where the strong fill reads too pale. */
  ink: string;
}

export const STEM_LOOK: Record<StemComponent, StemComponentLook> = {
  S: { letter: 'S', label: 'Khoa học', color: '#22c55e', tint: 'rgba(34,197,94,0.16)', ink: '#15803d' },
  T: { letter: 'T', label: 'Công nghệ', color: '#38bdf8', tint: 'rgba(56,189,248,0.16)', ink: '#0369a1' },
  E: { letter: 'E', label: 'Kỹ thuật', color: '#fb923c', tint: 'rgba(251,146,60,0.16)', ink: '#c2410c' },
  M: { letter: 'M', label: 'Toán học', color: '#c084fc', tint: 'rgba(192,132,252,0.16)', ink: '#7e22ce' },
};

const SUBJECT_LABEL: Record<STEMSubject, string> = {
  Math: 'Toán học',
  Physics: 'Vật lý',
  Chemistry: 'Hóa học',
  Biology: 'Sinh học',
  ComputerScience: 'Tin học',
};

export const subjectLabel = (subject?: string | null): string | null =>
  subject ? SUBJECT_LABEL[subject as STEMSubject] ?? subject : null;

/** "8", "Lớp 8", "GRADE_8" all read "Lớp 8". */
export const gradeLabel = (grade?: string | null): string | null => {
  if (!grade) return null;
  const n = /(\d{1,2})/.exec(grade);
  return n ? `Lớp ${Number(n[1])}` : grade;
};

export const contextLabel = (key?: string | null): string | null =>
  key === 'IN_CLASS_SCREEN' ? 'Chiếu chung trong lớp' : key === 'GROUP_PRACTICE' ? 'Thực hành nhóm' : null;

export const MAX_TEXT = 140;
const MAX_OBJECTIVES = 3;
const MAX_PER_SCENE = 4;

/** Trimmed single-line text of at most MAX_TEXT characters, or null when blank (StemVideoOverlay.clip). */
export const clipText = (text?: string | null): string | null => {
  if (text == null) return null;
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return null;
  const chars = Array.from(flat);
  return chars.length <= MAX_TEXT ? flat : `${chars.slice(0, MAX_TEXT - 1).join('').trim()}…`;
};

const isComponent = (c: unknown): c is StemComponent => STEM_ORDER.includes(c as StemComponent);
const part = (component: StemComponent, explanation?: string | null): StemVideoPart => ({
  component,
  explanation: clipText(explanation),
});

/** The overlay of a STEM view, or null when the brief gives the video nothing to show. */
export function toStemOverlay(view: StemViewResponse | null | undefined): StemVideoOverlay | null {
  const brief = view?.brief;
  if (!brief || view?.effectiveMode === 'OFF') return null;
  const objectives = (brief.objectives ?? [])
    .map((o) => clipText(o?.learnerAction))
    .filter((t): t is string => t != null)
    .slice(0, MAX_OBJECTIVES);
  const contributions = STEM_ORDER.flatMap((c) => {
    const found = (brief.contributions ?? []).find((x) => x?.component === c);
    return found ? [part(c, found.explanation)] : [];
  });
  const firstTask = (brief.studentTasks ?? []).find((t) => clipText(t?.learnerAction) != null);
  const scenes: Record<string, StemVideoPart[]> = {};
  for (const e of view?.evidence ?? []) {
    if (!e?.sceneId || !isComponent(e.component)) continue;
    const list = (scenes[e.sceneId] ??= []);
    if (!list.some((p) => p.component === e.component) && list.length < MAX_PER_SCENE) list.push(part(e.component, e.explanation));
  }
  Object.values(scenes).forEach((list) => list.sort((a, b) => STEM_ORDER.indexOf(a.component) - STEM_ORDER.indexOf(b.component)));
  const scope = clipText(brief.scopeOfClip);
  if (!objectives.length && !contributions.length && !Object.keys(scenes).length && !scope && !firstTask) return null;
  return {
    v: 1,
    context: brief.context?.primary?.key ?? null,
    scope,
    objectives,
    contributions,
    task: firstTask
      ? { action: clipText(firstTask.learnerAction), materials: clipText(firstTask.materials), safety: clipText(firstTask.safety) }
      : null,
    safety: clipText(brief.safetyNotes),
    scenes,
  };
}

/** The overlay as it arrives in render props: anything malformed is dropped rather than drawn. */
export function readStemOverlay(raw: unknown): StemVideoOverlay | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<StemVideoOverlay>;
  if (o.v !== 1) return null;
  const text = (v: unknown) => (typeof v === 'string' ? clipText(v) : null);
  const parts = (v: unknown): StemVideoPart[] =>
    Array.isArray(v) ? v.filter((p) => p && isComponent(p.component)).map((p) => part(p.component, text(p.explanation))) : [];
  const scenes: Record<string, StemVideoPart[]> = {};
  if (o.scenes && typeof o.scenes === 'object') {
    for (const [id, list] of Object.entries(o.scenes)) {
      const ok = parts(list);
      if (ok.length) scenes[id] = ok;
    }
  }
  const task = o.task && typeof o.task === 'object'
    ? { action: text(o.task.action), materials: text(o.task.materials), safety: text(o.task.safety) }
    : null;
  return {
    v: 1,
    context: typeof o.context === 'string' ? o.context : null,
    scope: text(o.scope),
    objectives: Array.isArray(o.objectives) ? o.objectives.map(text).filter((t): t is string => t != null).slice(0, MAX_OBJECTIVES) : [],
    contributions: parts(o.contributions),
    task: task?.action ? task : null,
    safety: text(o.safety),
    scenes,
  };
}

/** The components a scene shows on its chip. */
export const sceneParts = (overlay: StemVideoOverlay, sceneId: string | undefined): StemVideoPart[] =>
  (sceneId && overlay.scenes[sceneId]) || [];

export interface StemWindow {
  from: number;
  to: number;
}

/** Frame windows of the opening card (first scene) and the summary card (last scene) inside one scene. */
export function stemWindows(duration: number, isFirst: boolean, isLast: boolean): { opening: StemWindow | null; summary: StemWindow | null } {
  // About six seconds to read a card, less when the scene is shorter; never under two seconds.
  const opening = isFirst ? { from: 8, to: Math.min(8 + 170, duration - 20) } : null;
  const usableOpening = opening && opening.to - opening.from >= 60 ? opening : null;
  let summary: StemWindow | null = null;
  if (isLast) {
    const to = duration - 6;
    const from = Math.max(usableOpening ? usableOpening.to + 12 : 10, to - 170);
    summary = to - from >= 75 ? { from, to } : null;
  }
  return { opening: usableOpening, summary };
}
