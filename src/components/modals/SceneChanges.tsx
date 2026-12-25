import React from 'react';
import type { SceneChange } from '../../services/projectService';
import { changedFields, type FieldChange, type SceneField } from '../../lib/sceneContent';
import { wordDiff, type DiffPart } from '../../lib/wordDiff';
import { renderLatexToString } from '../../utils/latex';

/** Before and after of scenes, shared by the script history and the Excel import. */

function Marked({ parts, as: Tag }: { parts: DiffPart[]; as: 'del' | 'ins' }) {
  const tone = Tag === 'del' ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900';
  return <>{parts.map((part, i) => (part.changed && part.text.trim()
    ? <Tag key={i} className={`${tone} no-underline rounded-sm`}>{part.text}</Tag>
    : <React.Fragment key={i}>{part.text}</React.Fragment>))}</>;
}

function FieldText({ field, parts, as }: { field?: SceneField; parts: DiffPart[]; as: 'del' | 'ins' }) {
  if (!field) return <p className="text-slate-600">Không có</p>;
  if (field.latex) {
    return <div className={`overflow-x-auto rounded ${as === 'del' ? 'bg-rose-50' : 'bg-emerald-50'}`}
      dangerouslySetInnerHTML={renderLatexToString(field.text)} />;
  }
  return <p className="whitespace-pre-wrap break-words"><Marked parts={parts} as={as} /></p>;
}

export function FieldRow({ change }: { change: FieldChange }) {
  // A field that exists on one side only is new or gone as a whole; there is nothing to mark inside it.
  const parts = change.before && change.after
    ? wordDiff(change.before.text, change.after.text)
    : { before: [{ text: change.before?.text ?? '', changed: false }], after: [{ text: change.after?.text ?? '', changed: false }] };
  return (
    <div className="border-t border-slate-100 py-2">
      <p className="text-[13px] font-semibold text-slate-600">{change.label}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
        <FieldText field={change.before} parts={parts.before} as="del" />
        <FieldText field={change.after} parts={parts.after} as="ins" />
      </div>
    </div>
  );
}

export function SceneCard({ change }: { change: SceneChange }) {
  const { before, after, beforeNo, afterNo, moved } = change;
  const fields = changedFields(before, after);
  const only = before && after ? null : (after ?? before);
  return (
    <li className="rounded-lg border border-slate-200 p-3 text-[15px]">
      <h3 className="font-semibold text-slate-900">
        {only
          ? `Cảnh ${afterNo ?? beforeNo}: ${only.title} (${after ? 'cảnh mới' : 'đã bỏ'})`
          : `Cảnh ${afterNo}: ${after!.title}`}
      </h3>
      {moved && <p className="text-slate-700">Chuyển từ vị trí {beforeNo} sang vị trí {afterNo}.</p>}
      {only
        ? <dl className="mt-1 space-y-1">{fields.filter((f) => f.label !== 'Tiêu đề').map((f) => {
          const field = (f.after ?? f.before)!;
          return <div key={f.label}>
            <dt className="text-[13px] font-semibold text-slate-600">{f.label}</dt>
            <dd className="whitespace-pre-wrap break-words">
              {field.latex ? <div dangerouslySetInnerHTML={renderLatexToString(field.text)} /> : field.text}
            </dd>
          </div>;
        })}</dl>
        : fields.map((f) => <FieldRow key={f.label} change={f} />)}
      {!only && !moved && fields.length === 0 && <p className="text-slate-700">Chỉ thay đổi cách trình bày trên màn hình.</p>}
    </li>
  );
}
