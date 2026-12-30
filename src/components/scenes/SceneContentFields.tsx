import React from 'react';
import type { SceneData } from '../../types/stem';
import { renderLatexToString } from '../../utils/latex';

type Update = (updater: (scene: any) => any) => void;

const Field: React.FC<{ label: string; value?: string; onChange: (value: string) => void; rows?: number; placeholder?: string; code?: boolean }> = ({ label, value = '', onChange, rows, placeholder, code }) => {
  const shared = { value, placeholder, className: `field ${code ? 'font-mono' : ''}`, onChange: (event: { target: { value: string } }) => onChange(event.target.value) };
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {rows ? <textarea rows={rows} {...shared} /> : <input type="text" {...shared} />}
    </label>
  );
};

const Formula: React.FC<{ label: string; latex?: string }> = ({ label, latex = '' }) => (
  <div>
    <p className="field-label">{label}</p>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-3 text-center text-lg" dangerouslySetInnerHTML={renderLatexToString(latex)} />
  </div>
);

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section aria-label={title} className="panel space-y-3">
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    {children}
  </section>
);

/** What the scene shows besides its narration, for the writer to fill in. One group per kind of scene. */
export const SceneContentFields: React.FC<{ scene: SceneData; update: Update }> = ({ scene, update }) => {
  const s = scene as any;
  const set = (patch: Record<string, unknown>) => update((before) => ({ ...before, ...patch }));
  const setTopic = (topic: 'topicA' | 'topicB', patch: Record<string, unknown>) => update((before) => ({ ...before, [topic]: { ...before[topic], ...patch } }));
  const setIn = (list: 'stages' | 'icons', index: number, patch: Record<string, unknown>) =>
    update((before) => ({ ...before, [list]: before[list].map((item: any, i: number) => (i === index ? { ...item, ...patch } : item)) }));

  switch (scene.type) {
    case 'MATH_FORMULA':
      return (
        <Group title="Công thức">
          <Field label="Mã công thức (LaTeX)" code rows={2} value={s.latex} onChange={(latex) => set({ latex })} placeholder="f(x) = ax^2 + bx + c" />
          <Formula label="Công thức trên video" latex={s.latex} />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="field-label mb-0">Các bước giải thích công thức ({(s.steps ?? []).length})</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  set({
                    steps: [
                      ...(s.steps ?? []),
                      { label: `Bước ${(s.steps ?? []).length + 1}`, latexSnippet: '', explanation: '' },
                    ],
                  })
                }
              >
                Thêm bước giải thích
              </button>
            </div>
            {(s.steps ?? []).map((step: any, index: number) => (
              <div key={index} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-800">Bước {index + 1}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm !text-rose-700"
                    onClick={() => set({ steps: (s.steps ?? []).filter((_: any, i: number) => i !== index) })}
                  >
                    Xóa bước {index + 1}
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Nhãn bước"
                    value={step.label}
                    onChange={(label) =>
                      set({ steps: (s.steps ?? []).map((item: any, i: number) => (i === index ? { ...item, label } : item)) })
                    }
                  />
                  <Field
                    label="Biểu thức phụ (LaTeX)"
                    code
                    value={step.latexSnippet}
                    onChange={(latexSnippet) =>
                      set({ steps: (s.steps ?? []).map((item: any, i: number) => (i === index ? { ...item, latexSnippet } : item)) })
                    }
                  />
                </div>
                <Field
                  label="Giải thích"
                  value={step.explanation}
                  onChange={(explanation) =>
                    set({ steps: (s.steps ?? []).map((item: any, i: number) => (i === index ? { ...item, explanation } : item)) })
                  }
                />
              </div>
            ))}
          </div>
        </Group>
      );
    case 'STEM_QUIZ':
      return (
        <Group title="Câu hỏi trắc nghiệm">
          <Field label="Câu hỏi" value={s.question} onChange={(question) => set({ question })} />
          <fieldset className="space-y-2">
            <legend className="field-label">Phương án trả lời, chọn ô tròn ở đáp án đúng</legend>
            {(s.options ?? []).map((option: string, index: number) => (
              <div key={index} className="flex items-center gap-2">
                <input type="radio" name="correctQuiz" aria-label={`Phương án ${index + 1} là đáp án đúng`} className="check" checked={index === s.correctIndex} onChange={() => set({ correctIndex: index })} />
                <input type="text" aria-label={`Phương án ${index + 1}`} className="field" value={option}
                  onChange={(event) => set({ options: s.options.map((old: string, i: number) => (i === index ? event.target.value : old)) })} />
              </div>
            ))}
          </fieldset>
          <Field label="Giải thích đáp án" rows={2} value={s.explanation} onChange={(explanation) => set({ explanation })} />
        </Group>
      );
    case 'DATA_CHART':
      return (
        <Group title="Biểu đồ số liệu">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nhãn trục X" value={s.xAxisLabel} onChange={(xAxisLabel) => set({ xAxisLabel })} />
            <Field label="Nhãn trục Y" value={s.yAxisLabel} onChange={(yAxisLabel) => set({ yAxisLabel })} />
          </div>
        </Group>
      );
    case 'CHEMICAL_REACTION':
      return (
        <Group title="Phản ứng hóa học">
          <Field label="Phương trình" code value={s.equation} onChange={(equation) => set({ equation })} />
          <Formula label="Phương trình trên video" latex={s.equation} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Chất tham gia" value={s.reactants} onChange={(reactants) => set({ reactants })} />
            <Field label="Sản phẩm" value={s.products} onChange={(products) => set({ products })} />
          </div>
          <Field label="Hiện tượng quan sát được" rows={2} value={s.observation} onChange={(observation) => set({ observation })} />
        </Group>
      );
    case 'COMPARISON_SPLIT':
      return (
        <Group title="So sánh đối chiếu">
          <div className="grid gap-3 sm:grid-cols-2">
            {([['topicA', 'bên trái'], ['topicB', 'bên phải']] as const).map(([topic, side]) => (
              <div key={topic} className="space-y-3">
                <Field label={`Chủ đề ${side}`} value={s[topic]?.title} onChange={(title) => setTopic(topic, { title })} />
                <Field label="Các ý, mỗi dòng một ý" rows={3} value={(s[topic]?.points ?? []).join('\n')} onChange={(text) => setTopic(topic, { points: text.split('\n') })} />
              </div>
            ))}
          </div>
          <Field label="Kết luận" rows={2} value={s.conclusion} onChange={(conclusion) => set({ conclusion })} />
        </Group>
      );
    case 'PROCESS_TIMELINE':
      return (
        <Group title="Các giai đoạn">
          <Field label="Tên quá trình" value={s.processTitle} onChange={(processTitle) => set({ processTitle })} />
          {(s.stages ?? []).map((stage: any, index: number) => (
            <div key={index} className="grid gap-3 sm:grid-cols-2">
              <Field label={`Giai đoạn ${index + 1}`} value={stage.title} onChange={(title) => setIn('stages', index, { title })} />
              <Field label="Mô tả" value={stage.description} onChange={(description) => setIn('stages', index, { description })} />
            </div>
          ))}
        </Group>
      );
    case 'ILLUSTRATED_EXPLAINER':
      return (
        <Group title="Minh họa bằng biểu tượng">
          <Field label="Tiêu đề lớn trên hình" value={s.headline} onChange={(headline) => set({ headline })} />
          <Field label="Dòng phụ" rows={2} value={s.caption} onChange={(caption) => set({ caption })} />
          {(s.icons ?? []).map((icon: any, index: number) => (
            <Field key={index} label={`Nhãn biểu tượng ${index + 1} (Producer chọn hình)`} value={icon.label} placeholder={icon.name} onChange={(label) => setIn('icons', index, { label })} />
          ))}
        </Group>
      );
    case 'GEOMETRY_SPACE':
      return (
        <Group title="Hình học và định lý">
          <Field label="Tên định lý" value={s.theoremName} onChange={(theoremName) => set({ theoremName })} />
          <Field label="Công thức (LaTeX)" code value={s.formulaLatex} onChange={(formulaLatex) => set({ formulaLatex })} />
          <Formula label="Công thức trên video" latex={s.formulaLatex} />
          <Field label="Ý nghĩa" rows={2} value={s.explanation} onChange={(explanation) => set({ explanation })} />
        </Group>
      );
    default:
      return null;
  }
};

const Fact: React.FC<{ label: string; children?: React.ReactNode }> = ({ label, children }) => (
  <div>
    <dt className="text-[13px] text-slate-600">{label}</dt>
    <dd className="whitespace-pre-line text-slate-900">{children || 'Chưa ghi'}</dd>
  </div>
);

const Points: React.FC<{ topic?: { title?: string; points?: string[] } }> = ({ topic }) => (
  <div className="rounded-lg border border-slate-200 bg-white p-3">
    <p className="font-semibold text-slate-900">{topic?.title}</p>
    <ul className="mt-1 list-disc space-y-0.5 pl-4">{(topic?.points ?? []).map((point, i) => <li key={i}>{point}</li>)}</ul>
  </div>
);

/** The same content for the reviewer: read only, with what has to be checked. */
export const SceneContentView: React.FC<{ scene: SceneData }> = ({ scene }) => {
  const s = scene as any;
  switch (scene.type) {
    case 'MATH_FORMULA':
      return (
        <Group title="Công thức">
          <Formula label="Kiểm tra công thức có đúng không" latex={s.latex} />
          {(s.steps ?? []).map((step: any, i: number) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
              <p><b>{step.label}:</b> {step.explanation}</p>
              {step.latexSnippet && (
                <span
                  className="shrink-0 overflow-x-auto text-sm"
                  dangerouslySetInnerHTML={renderLatexToString(step.latexSnippet)}
                />
              )}
            </div>
          ))}
        </Group>
      );
    case 'STEM_QUIZ':
      return (
        <Group title="Câu hỏi trắc nghiệm">
          <p className="font-semibold text-slate-900">{s.question}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(s.options ?? []).map((option: string, i: number) => (
              <li key={i} className={`rounded-lg border p-3 ${i === s.correctIndex ? 'border-emerald-600 bg-emerald-50 font-semibold' : 'border-slate-200 bg-white'}`}>
                {option}{i === s.correctIndex && ' (đáp án đúng)'}
              </li>
            ))}
          </ul>
          <dl><Fact label="Giải thích">{s.explanation}</Fact></dl>
        </Group>
      );
    case 'DATA_CHART':
      return (
        <Group title="Biểu đồ số liệu">
          <table className="data-table rounded-lg bg-white">
            <thead><tr><th>{s.xAxisLabel || 'Trục X'}</th><th>{s.yAxisLabel || 'Trục Y'}</th></tr></thead>
            <tbody>{(s.dataPoints ?? []).map((point: any, i: number) => <tr key={i}><td>{point.label}</td><td className="tabular-nums">{point.value}</td></tr>)}</tbody>
          </table>
        </Group>
      );
    case 'CHEMICAL_REACTION':
      return (
        <Group title="Phản ứng hóa học">
          <Formula label="Kiểm tra phương trình đã cân bằng chưa" latex={s.equation} />
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Chất tham gia">{s.reactants}</Fact>
            <Fact label="Sản phẩm">{s.products}</Fact>
            <Fact label="Hiện tượng quan sát được">{s.observation}</Fact>
          </dl>
        </Group>
      );
    case 'COMPARISON_SPLIT':
      return (
        <Group title="So sánh đối chiếu">
          <div className="grid gap-3 sm:grid-cols-2"><Points topic={s.topicA} /><Points topic={s.topicB} /></div>
          <dl><Fact label="Kết luận">{s.conclusion}</Fact></dl>
        </Group>
      );
    case 'PROCESS_TIMELINE':
      return (
        <Group title="Các giai đoạn">
          <p className="font-semibold text-slate-900">{s.processTitle}</p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {(s.stages ?? []).map((stage: any, i: number) => (
              <li key={i} className="rounded-lg border border-slate-200 bg-white p-3"><b>{i + 1}. {stage.title}</b><br />{stage.description}</li>
            ))}
          </ol>
        </Group>
      );
    case 'ILLUSTRATED_EXPLAINER':
      return (
        <Group title="Minh họa bằng biểu tượng">
          <p className="font-semibold text-slate-900">{s.headline}</p>
          {s.caption && <p>{s.caption}</p>}
          <div className="flex flex-wrap gap-1.5">{(s.icons ?? []).map((icon: any, i: number) => <span key={i} className="badge badge-neutral">{icon.label || icon.name}</span>)}</div>
        </Group>
      );
    case 'GEOMETRY_SPACE':
      return (
        <Group title="Hình học và định lý">
          <p className="font-semibold text-slate-900">{s.theoremName}</p>
          <Formula label="Kiểm tra công thức có đúng không" latex={s.formulaLatex} />
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Kích thước">a = {s.dimensions?.a}, b = {s.dimensions?.b}, c = {s.dimensions?.c}</Fact>
            <Fact label="Ý nghĩa">{s.explanation}</Fact>
          </dl>
        </Group>
      );
    default:
      return null;
  }
};
