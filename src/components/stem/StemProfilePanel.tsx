import { useEffect, useState } from 'react';
import { CheckCircle2, MinusCircle } from 'lucide-react';
import { scriptService } from '../../services/scriptService';
import { projectService } from '../../services/projectService';
import type { SceneData, StemViewResponse, STEMScript } from '../../types/stem';
import { getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import { formatSubjectList } from './StemLearningCard';
import { formatGradeKeyVi, modeLabel } from './stemLabels';

/** One trait that sets a STEM clip apart from an ordinary video, with this clip's own figures. */
export interface StemTrait {
  key: 'curriculum' | 'integration' | 'objectives' | 'tasks' | 'visuals' | 'checked';
  label: string;
  met: boolean;
  detail: string;
}

const ORDER = ['S', 'T', 'E', 'M'] as const;
const COMPONENT_NAME: Record<string, string> = { S: 'Khoa học', T: 'Công nghệ', E: 'Kỹ thuật', M: 'Toán học' };
/** Opening, closing and free-form scenes are not STEM visuals in themselves. */
const NOT_STEM_VISUAL = new Set(['TITLE_HERO', 'OUTRO', 'COMPOSED']);

const filled = (text?: string | null) => Boolean(text && text.trim());

export function buildStemProfile(view: StemViewResponse, scenes: SceneData[]): StemTrait[] {
  const brief = view.brief;
  const objectives = brief?.objectives ?? [];
  const tasks = brief?.studentTasks ?? [];

  const outcomes = brief?.outcomeIds.length ?? 0;
  const curriculum: StemTrait = {
    key: 'curriculum',
    label: 'Bám chương trình',
    met: Boolean(brief?.gradeKey) && (brief?.subjectKeys.length ?? 0) > 0 && outcomes > 0,
    detail: outcomes > 0
      ? [brief?.gradeKey ? formatGradeKeyVi(brief.gradeKey) : null,
        brief?.subjectKeys.length ? formatSubjectList(brief.subjectKeys, brief.gradeKey ?? undefined) : null,
        `${outcomes} yêu cầu cần đạt`].filter(Boolean).join(' · ')
      : 'Chưa gắn yêu cầu cần đạt của chương trình',
  };

  const scenesBy = new Map<string, Set<string>>();
  for (const e of view.evidence) {
    if (!e.sceneId) continue;
    if (!scenesBy.has(e.component)) scenesBy.set(e.component, new Set());
    scenesBy.get(e.component)!.add(e.sceneId);
  }
  const tagged = ORDER.filter((c) => scenesBy.has(c));
  const declared = ORDER.filter((c) => (brief?.contributions ?? []).some((x) => x.component === c));
  const components = tagged.length > 0 ? tagged : declared;
  const integration: StemTrait = {
    key: 'integration',
    label: 'Tích hợp liên môn',
    met: components.length >= 2,
    detail: components.length === 0
      ? 'Chưa xác định thành phần S-T-E-M'
      : components.length === 1
        ? `Mới có 1 thành phần: ${COMPONENT_NAME[components[0]]}`
        : tagged.length > 0
          ? tagged.map((c, i) => `${COMPONENT_NAME[c]} ${scenesBy.get(c)!.size}${i === 0 ? ' cảnh' : ''}`).join(' · ')
          : `${declared.map((c) => COMPONENT_NAME[c]).join(', ')} (chưa gắn vào cảnh)`,
  };

  const measurable = objectives.filter((o) => filled(o.learnerAction) && filled(o.observableEvidence));
  const objectivesTrait: StemTrait = {
    key: 'objectives',
    label: 'Mục tiêu đo được',
    met: measurable.length > 0,
    detail: measurable.length === 0
      ? 'Chưa có mục tiêu kèm bằng chứng quan sát được'
      : measurable.length === objectives.length
        ? `${objectives.length} mục tiêu, đều có bằng chứng quan sát được`
        : `${measurable.length}/${objectives.length} mục tiêu có bằng chứng quan sát được`,
  };

  const safety = filled(brief?.safetyNotes) || tasks.some((t) => filled(t.safety));
  const tasksTrait: StemTrait = {
    key: 'tasks',
    label: 'Học sinh hành động',
    met: tasks.length > 0,
    detail: tasks.length === 0
      ? 'Chưa có nhiệm vụ cho học sinh'
      : `${tasks.length} nhiệm vụ cho học sinh${safety ? ', có lưu ý an toàn' : ''}`,
  };

  const visualTypes = Array.from(new Set(scenes.map((s) => s.type).filter((t) => !NOT_STEM_VISUAL.has(t))));
  const visuals: StemTrait = {
    key: 'visuals',
    label: 'Hình ảnh STEM',
    met: visualTypes.length > 0,
    detail: visualTypes.length === 0 ? 'Chưa dùng cảnh minh họa STEM' : visualTypes.map((t) => getSceneTypeLabel(t)).join(', '),
  };

  const errors = view.findings.filter((f) => f.severity === 'ERROR').length;
  const warnings = view.findings.filter((f) => f.severity === 'WARN').length;
  const off = view.effectiveMode === 'OFF';
  const checked: StemTrait = {
    key: 'checked',
    label: 'Được kiểm chứng',
    met: !off && errors === 0,
    detail: off
      ? 'Workspace đang tắt kiểm tra STEM'
      : [`Chế độ ${modeLabel(view.effectiveMode)}`,
        `kiểm tra tự động: ${errors} lỗi, ${warnings} cảnh báo`,
        view.effectiveMode === 'STRICT' ? 'người duyệt chấm rubric STEM' : null].filter(Boolean).join(' · '),
  };

  return [curriculum, integration, objectivesTrait, tasksTrait, visuals, checked];
}

/** "Đặc trưng STEM của video": what makes this clip a STEM lesson rather than an ordinary video. */
export function StemProfilePanel({ script }: { script: STEMScript }) {
  const [view, setView] = useState<StemViewResponse | null>(null);
  const [scenes, setScenes] = useState<SceneData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const given = script.scenes?.length ? script.scenes : null;

  useEffect(() => {
    let current = true;
    setView(null);
    setScenes(null);
    setFailed(false);
    // A row from a list may come without its scenes; the detail has them.
    Promise.all([
      scriptService.getStemTarget(script.id).then((target) => scriptService.getStemBrief(script.id, target.versionId)),
      given ? Promise.resolve(given) : projectService.getProjectById(script.id).then((detail) => detail.scenes ?? []),
    ])
      .then(([result, sceneList]) => { if (current) { setView(result); setScenes(sceneList); } })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
    // given is derived from script; script.id and the scene count identify it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script.id, given?.length]);

  const traits = view?.brief && scenes ? buildStemProfile(view, scenes) : null;
  const headingId = `stem-profile-${script.id}`;

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-xs">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 id={headingId} className="text-sm font-semibold text-slate-100">Đặc trưng STEM của video</h3>
        {traits && <span className="text-slate-400">{traits.filter((t) => t.met).length}/{traits.length} đặc trưng</span>}
      </div>
      {failed && <p role="status" className="text-amber-300">Chưa tải được hồ sơ STEM.</p>}
      {!failed && !view && <p role="status" className="text-slate-400">Đang tải hồ sơ STEM…</p>}
      {view && !view.brief && <p className="text-slate-300">Clip này chưa có hồ sơ STEM, nên chưa khác một video thông thường.</p>}
      {traits && (
        <>
          <ul aria-label="Đặc trưng STEM" className="space-y-1.5">
            {traits.map((t) => (
              <li key={t.key} className="flex gap-2">
                {t.met
                  ? <CheckCircle2 aria-label="Có" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  : <MinusCircle aria-label="Chưa có" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />}
                <span className="w-32 shrink-0 font-semibold text-slate-200">{t.label}</span>
                <span className={t.met ? 'text-slate-100' : 'text-amber-200'}>{t.detail}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-slate-700 pt-2 text-slate-400">
            Video thông thường chỉ có tiêu đề và mô tả: không gắn chương trình, không chia cảnh theo S-T-E-M, không có mục tiêu đo được hay nhiệm vụ cho học sinh, và không qua kiểm tra STEM.
          </p>
        </>
      )}
    </section>
  );
}
