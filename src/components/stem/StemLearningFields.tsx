import React, { useEffect, useState } from 'react';
import type { CatalogVersionEntry, StemBrief, StudentTask } from '../../types/stem';
import { scriptService } from '../../services/scriptService';
import { formatSubjectByGrade } from '../../lib/stemCurriculum';
import { StemErrorNotice } from './StemErrorNotice';

type Props = {brief:StemBrief;onChange:(brief:StemBrief)=>void};
const ReqStar = () => <span aria-hidden="true" className="text-rose-600 font-bold ml-0.5">*</span>;
const OBJECTIVE_FIELD_LABELS: Record<'key' | 'learnerAction' | 'observableEvidence', string> = {
  key: 'Mã mục tiêu',
  learnerAction: 'Hành động học sinh',
  observableEvidence: 'Minh chứng quan sát được',
};
const taskFields: Array<[keyof Omit<StudentTask,'key'>,string]> = [
  ['learnerAction','Hành động học sinh'],['teacherSupport','Hỗ trợ của giáo viên'],['materials','Vật liệu'],
  ['safety','An toàn nhiệm vụ'],['assessmentEvidence','Minh chứng đánh giá'],['executionContextKey','Bối cảnh thực hiện'],
];
export function StemLearningFields({brief:b,onChange}:Props) {
  return <div className="space-y-4">
    <div data-testid="stem-objectives-section" className="space-y-2">
      <h3 className="font-bold text-slate-800 text-xs">Mục tiêu ({b.objectives.length}/20)<ReqStar /></h3>
      {b.objectives.map((o,i)=><fieldset key={i} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-2">
        {(['key','learnerAction','observableEvidence'] as const).map(field=><label key={field} className="block text-[11px] font-semibold text-slate-700">{OBJECTIVE_FIELD_LABELS[field]}<ReqStar /><input className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name={`brief.objectives.${field}`} aria-label={`Mục tiêu ${i+1} ${field}`} maxLength={field==='key'?128:4000} value={o[field]??''} onChange={e=>onChange({...b,objectives:b.objectives.map((x,n)=>n===i?{...x,[field]:e.target.value}:x)})}/></label>)}
        <label className="block text-[11px] font-semibold text-slate-700">Outcome mục tiêu<ReqStar /><select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name="brief.objectives.outcomeId" value={o.outcomeId??''} onChange={e=>onChange({...b,objectives:b.objectives.map((x,n)=>n===i?{...x,outcomeId:e.target.value||null}:x)})}><option value="">Chưa gắn</option>{b.outcomeIds.map(id=><option key={id}>{id}</option>)}</select></label>
        <button type="button" className="text-[11px] text-rose-600 hover:underline font-medium" onClick={()=>onChange({...b,objectives:b.objectives.filter((_,n)=>n!==i)})}>Xóa mục tiêu {i+1}</button>
      </fieldset>)}
      <button type="button" className="px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] disabled:opacity-50" disabled={b.objectives.length>=20} onClick={()=>onChange({...b,objectives:[...b.objectives,{key:`objective_${Date.now()}`,outcomeId:b.outcomeIds[0]??null,learnerAction:'',observableEvidence:''}]})}>Thêm mục tiêu</button>
    </div>

    <div data-testid="stem-tasks-section" className="space-y-2">
      <h3 className="font-bold text-slate-800 text-xs">Nhiệm vụ ({b.studentTasks.length}/20)<ReqStar /></h3>
      {b.studentTasks.map((t,i)=><fieldset key={i} className="border border-slate-200 rounded-lg p-3 bg-slate-50/60 space-y-2">
        <label className="block text-[11px] font-semibold text-slate-700">Mã nhiệm vụ<ReqStar /><input className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name="brief.studentTasks.key" aria-label={`Task ${i+1} key`} maxLength={128} value={t.key} onChange={e=>onChange({...b,studentTasks:b.studentTasks.map((x,n)=>n===i?{...x,key:e.target.value}:x)})}/></label>
        {taskFields.map(([field,label])=><label key={field} className="block text-[11px] font-semibold text-slate-700">{label}<ReqStar />{field==='executionContextKey'?<select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name={`brief.studentTasks.${field}`} value={t[field]??''} onChange={e=>onChange({...b,studentTasks:b.studentTasks.map((x,n)=>n===i?{...x,[field]:e.target.value||null}:x)})}><option value="">Chưa chọn</option><option value="IN_CLASS_SCREEN">Chiếu chung trong lớp (IN_CLASS_SCREEN)</option><option value="GROUP_PRACTICE">Thực hành nhóm (GROUP_PRACTICE)</option></select>:<textarea className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" rows={2} maxLength={4000} name={`brief.studentTasks.${field}`} aria-label={`Task ${i+1} ${field}`} value={t[field]??''} onChange={e=>onChange({...b,studentTasks:b.studentTasks.map((x,n)=>n===i?{...x,[field]:e.target.value}:x)})}/>}</label>)}
        <button type="button" className="text-[11px] text-rose-600 hover:underline font-medium" onClick={()=>onChange({...b,studentTasks:b.studentTasks.filter((_,n)=>n!==i)})}>Xóa nhiệm vụ {i+1}</button>
      </fieldset>)}
      <button type="button" className="px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] disabled:opacity-50" disabled={b.studentTasks.length>=20} onClick={()=>onChange({...b,studentTasks:[...b.studentTasks,{key:`task_${Date.now()}`,learnerAction:'',executionContextKey:b.context.primary?.key??null}]})}>Thêm nhiệm vụ</button>
    </div>

    <div data-testid="stem-contributions-section" className="space-y-2">
      <h3 className="font-bold text-slate-800 text-xs">Đóng góp S/T/E/M — do người dùng giải trình</h3>
      {(['S','T','E','M'] as const).map(component=>{
        const c=b.contributions.find(x=>x.component===component);
        const update=(patch:Partial<NonNullable<typeof c>>)=>onChange({...b,contributions:c?b.contributions.map(x=>x.component===component?{...x,...patch}:x):[...b.contributions,{component,objectiveKeys:[],taskKeys:[],...patch}]});
        return <fieldset key={component} className="border border-slate-200 rounded-lg p-2.5 space-y-1.5"><legend className="px-1 font-bold text-slate-700">{component}</legend>
          <label className="block text-[11px] font-semibold text-slate-700">Giải trình {component}<textarea className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" rows={2} name="brief.contributions.explanation" maxLength={4000} value={c?.explanation??''} onChange={e=>update({explanation:e.target.value})}/></label>
          <fieldset><legend className="text-[11px] text-slate-600">Mục tiêu liên kết {component}</legend>{Array.from(new Set([...b.objectives.map(o=>o.key),...(c?.objectiveKeys??[])])).map(key=><label key={key} className="block"><input name="brief.contributions.objectiveKeys" type="checkbox" checked={c?.objectiveKeys.includes(key)??false} onChange={e=>update({objectiveKeys:e.target.checked?[...(c?.objectiveKeys??[]),key]:(c?.objectiveKeys??[]).filter(k=>k!==key)})}/> {key}</label>)}</fieldset>
          <fieldset><legend className="text-[11px] text-slate-600">Nhiệm vụ liên kết {component}</legend>{Array.from(new Set([...b.studentTasks.map(t=>t.key),...(c?.taskKeys??[])])).map(key=><label key={key} className="block"><input name="brief.contributions.taskKeys" type="checkbox" checked={c?.taskKeys.includes(key)??false} onChange={e=>update({taskKeys:e.target.checked?[...(c?.taskKeys??[]),key]:(c?.taskKeys??[]).filter(k=>k!==key)})}/> {key}</label>)}</fieldset>
          {c&&<button type="button" className="text-[11px] text-rose-600 hover:underline" onClick={()=>onChange({...b,contributions:b.contributions.filter(x=>x.component!==component)})}>Bỏ đóng góp {component}</button>}
        </fieldset>;
      })}
    </div>
  </div>;
}

/** Derive grade/subject choices only from declared catalog data, never from titles. */
export function StemCatalogFields({brief:b,onChange,workspaceId,onCatalogLoaded}:{workspaceId:string;onCatalogLoaded?:(catalog:CatalogVersionEntry[],settings:Awaited<ReturnType<typeof scriptService.getWorkspaceStemSettings>>|null)=>void}&Props) {
  const [catalog,setCatalog]=useState<CatalogVersionEntry[]>([]);
  const [error,setError]=useState<unknown>(null);
  const [settings,setSettings]=useState<Awaited<ReturnType<typeof scriptService.getWorkspaceStemSettings>>|null>(null);
  const [reload,setReload]=useState(0);
  const [level,setLevel]=useState('');
  useEffect(()=>{
    let current=true;
    const load=async()=>{
      const rows:CatalogVersionEntry[]=[];
      for(let page=0;;page++){const batch=await scriptService.getCatalog(undefined,page,100);rows.push(...batch);if(batch.length<100)break;if(page>=99)throw new Error('Catalog vượt giới hạn tải; chưa có đủ lựa chọn.');}
      const mode=await scriptService.getWorkspaceStemSettings(workspaceId);
      if(current){setCatalog(rows);setSettings(mode);setError(null);onCatalogLoaded?.(rows,mode);}
    };
    void load().catch(err=>{if(current)setError(err);});return()=>{current=false;};
  },[workspaceId,reload]);
  const text=(entry:CatalogVersionEntry,key:string)=>typeof entry.data[key]==='string'?String(entry.data[key]):null;
  const levels=Array.from(new Set(catalog.map(c=>text(c,'educationLevel')).filter((s):s is string=>Boolean(s))));
  const grades=Array.from(new Set(catalog.filter(c=>!level||text(c,'educationLevel')===level).map(c=>text(c,'gradeKey')).filter((s):s is string=>Boolean(s))));
  const subjects=Array.from(new Set(catalog.map(c=>text(c,'subjectKey')).filter((s):s is string=>Boolean(s))));
  const options=(kind:string)=>catalog.filter(c=>c.kind===kind&&c.status==='DRAFT');
  const select=(label:string,kind:string,value:string|null|undefined,change:(value:string|null)=>void,required=false)=><label className="block text-[11px] font-semibold text-slate-700">{label} — DRAFT/UNVERIFIED{required&&<ReqStar />}<select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name={kind==='POLICY'?'brief.policyVersionId':'brief.topicVersionId'} value={value??''} onChange={e=>change(e.target.value||null)}><option value="">Chưa chọn</option>{value&&!catalog.some(c=>c.id===value)&&<option value={value}>Đã pin, không khả dụng: {value}</option>}{options(kind).map(c=><option key={c.id} value={c.id}>{c.logicalKey} v{c.version} — DRAFT/UNVERIFIED</option>)}</select></label>;
  return <div data-testid="stem-catalog-section" className="border border-slate-200 rounded-lg p-3 space-y-2.5 bg-slate-50/40">
    <p className="text-[11px] text-slate-600">Catalog DRAFT/UNVERIFIED — chưa thẩm định chuyên môn.</p>
    <StemErrorNotice error={error} onReload={()=>setReload(n=>n+1)}/>
    <p className="text-[11px] text-slate-600">Workspace: {settings?.mode??'Chưa đọc được'} · modeRevision: {settings?.modeRevision??'—'} · policy đã pin: {settings?.policyVersionIds.join(', ')||'Chưa gán'}</p>
    {select('Chủ đề','TOPIC_VERSION',b.topicVersionId,value=>onChange({...b,topicVersionId:value}))}
    {select('Policy cho brief','POLICY',b.policyVersionId,value=>onChange({...b,policyVersionId:value}),true)}
    <label className="block text-[11px] font-semibold text-slate-700">Cấp học (lọc theo metadata catalog)<select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" value={level} onChange={e=>setLevel(e.target.value)}><option value="">Tất cả / chưa có metadata cấp học</option>{levels.map(l=><option key={l}>{l}</option>)}</select></label>
    <label className="block text-[11px] font-semibold text-slate-700">Cấp/lớp từ catalog<ReqStar /><select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name="brief.gradeKey" value={b.gradeKey??''} onChange={e=>onChange({...b,gradeKey:e.target.value||null})}><option value="">Chưa chọn</option>{b.gradeKey&&!grades.includes(b.gradeKey)&&<option>{b.gradeKey}</option>}{grades.map(g=><option key={g}>{g}</option>)}</select></label>
    <label className="block text-[11px] font-semibold text-slate-700">Môn chính<ReqStar /><select className="mt-1 block w-full p-1.5 text-xs border border-slate-300 rounded bg-white font-normal" name="brief.subjectKeys" value={b.subjectKeys[0]??''} onChange={e=>onChange({...b,subjectKeys:e.target.value?[e.target.value,...b.subjectKeys.slice(1).filter(s=>s!==e.target.value)]:[]})}><option value="">Chưa chọn</option>{Array.from(new Set([...subjects,...b.subjectKeys])).map(s=><option key={s} value={s}>{formatSubjectByGrade(s, b.gradeKey)}</option>)}</select></label>
    <fieldset><legend className="text-[11px] font-semibold text-slate-700">Môn phối hợp</legend>{subjects.filter(s=>s!==b.subjectKeys[0]).map(s=><label key={s} className="block"><input type="checkbox" name="brief.subjectKeys" checked={b.subjectKeys.slice(1).includes(s)} disabled={!b.subjectKeys.length} onChange={e=>onChange({...b,subjectKeys:e.target.checked?[...b.subjectKeys,s]:b.subjectKeys.filter(x=>x!==s)})}/> {formatSubjectByGrade(s, b.gradeKey)}</label>)}</fieldset>
    <fieldset><legend className="text-[11px] font-semibold text-slate-700">Yêu cầu cần đạt — DRAFT/UNVERIFIED<ReqStar /></legend>{options('OUTCOME').filter(c=>(!text(c,'gradeKey')||text(c,'gradeKey')===b.gradeKey)&&(!text(c,'subjectKey')||b.subjectKeys.includes(text(c,'subjectKey')!))).map(c=>{const statement=text(c,'statement')||text(c,'title')||text(c,'summary');return <label key={c.id} className="block py-1"><input type="checkbox" name="brief.outcomeIds" checked={b.outcomeIds.includes(c.id)} onChange={e=>onChange({...b,outcomeIds:e.target.checked?[...b.outcomeIds,c.id]:b.outcomeIds.filter(id=>id!==c.id)})}/> {c.logicalKey} v{c.version} · nguồn: {catalog.find(source=>source.id===c.sourceId)?.logicalKey??c.sourceId??'Chưa có nguồn'}{statement&&<span className="block pl-5 text-slate-700">{statement}</span>}</label>;})}{b.outcomeIds.filter(id=>!catalog.some(c=>c.id===id)).map(id=><p key={id}>Outcome đã pin, không khả dụng: {id}</p>)}</fieldset>
    {!catalog.length&&!error&&<p className="text-[11px] text-slate-500">Catalog chưa có dữ liệu; giữ nháp, không tạo lựa chọn chính thức giả.</p>}
  </div>;
}
