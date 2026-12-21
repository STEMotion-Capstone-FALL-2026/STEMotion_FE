import { useEffect, useState, useRef } from 'react';
import { authService } from '../../services/authService';
import { scriptService } from '../../services/scriptService';
import { stemMutationKey } from '../../services/stemClient';
import { StemErrorNotice } from './StemErrorNotice';
import { formatCatalogKeyVi, formatCatalogOptionLabel } from './stemLabels';
import { notifySuccess } from '../../lib/toast';
import type { WorkspaceStemSettings, CatalogVersionEntry } from '../../types/stem';

/** Read/Assign MVP only. Backend remains authoritative for Admin access and CAS. */
export function StemWorkspaceSettings({
  workspaceId,
  defaultOpen = false,
  refreshKey = 0,
}: {
  workspaceId: string;
  defaultOpen?: boolean;
  refreshKey?: number;
}) {
  const [settings,setSettings]=useState<WorkspaceStemSettings|null>(null);
  const [policies,setPolicies]=useState<CatalogVersionEntry[]>([]);
  const [error,setError]=useState<unknown>(null);
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const retry=useRef<{payload:string;key:string}|null>(null);
  const detailsRef=useRef<HTMLDetailsElement>(null);
  const admin=authService.getCurrentUser()?.systemRole==='ADMIN';
  useEffect(()=>{
    if(defaultOpen&&detailsRef.current)detailsRef.current.open=true;
  },[defaultOpen]);
  useEffect(()=>{
    let current=true;setSettings(null);setError(null);
    const load=async()=>{
      const mode=await scriptService.getWorkspaceStemSettings(workspaceId);
      const rows:CatalogVersionEntry[]=[];
      for(let page=0;;page++){const batch=await scriptService.getCatalog('POLICY',page,100);rows.push(...batch);if(batch.length<100)break;if(page>=99)throw new Error('Danh sách policy chưa đầy đủ.');}
      if(current){setSettings(mode);setPolicies(rows);}
    };
    void load().catch(err=>{if(current)setError(err);});return()=>{current=false;};
  },[workspaceId,reload,refreshKey]);
  const save=async()=>{
    if(!settings||!admin||busy||error)return;
    const payload=JSON.stringify(settings);
    if(retry.current?.payload!==payload)retry.current={payload,key:stemMutationKey()};
    setBusy(true);
    try{
      const updated=await scriptService.saveWorkspaceStemSettings(workspaceId,{...settings,baseRevision:settings.modeRevision,idempotencyKey:retry.current.key});
      setSettings(updated);
      retry.current=null;
      notifySuccess(`Đã lưu cấu hình STEM của nhóm (phiên bản ${updated.modeRevision}).`);
    }
    catch(err){setError(err);}finally{setBusy(false);}
  };
  const MODE_LABELS: Record<'OFF' | 'ADVISORY' | 'STRICT', string> = {
    OFF: 'Tắt (OFF)',
    ADVISORY: 'Khuyến nghị (ADVISORY)',
    STRICT: 'Bắt buộc (STRICT)',
  };
  return <details ref={detailsRef} className="border-b border-slate-200 px-4 py-2.5 bg-slate-50/40 text-[13px]"><summary className="cursor-pointer font-semibold text-slate-700 select-none">Cấu hình chính sách STEM của nhóm</summary>
    <StemErrorNotice error={error} onReload={()=>setReload(n=>n+1)} onRetryReady={()=>setError(null)}/>
    <p className="text-[13px] text-slate-500 mt-2">Phiên bản cấu hình: {settings?.modeRevision??'—'}</p>
    {!admin && (
      <div className="mt-1.5 space-y-1">
        {settings && (
          <p className="text-[13px] text-slate-700">
            Chế độ kiểm định hiện tại: <strong className="text-slate-900">{MODE_LABELS[settings.mode] ?? settings.mode}</strong>
          </p>
        )}
        <p role="note" className="text-amber-800 text-[13px]">Chỉ Quản trị viên hệ thống được thay đổi cấu hình này.</p>
      </div>
    )}
    {admin && settings && <fieldset disabled={busy||Boolean(error)} className="mt-2 space-y-2">
      <label className="inline-flex items-center gap-2 font-semibold text-slate-700">Chế độ kiểm định<select aria-label="Mode" className="px-2 py-1 border border-slate-300 rounded bg-white font-normal" value={settings.mode} onChange={e=>{setSettings({...settings,mode:e.target.value as 'OFF'|'ADVISORY'|'STRICT'});}}><option value="OFF">Tắt (OFF)</option><option value="ADVISORY">Khuyến nghị (ADVISORY)</option><option value="STRICT">Bắt buộc (STRICT)</option></select></label>
      <div className="space-y-1">{policies.map(p=><label className="flex items-center gap-1.5" key={p.id}><input type="checkbox" checked={settings.policyVersionIds.includes(p.id)} onChange={e=>{setSettings({...settings,policyVersionIds:e.target.checked?[...settings.policyVersionIds,p.id]:settings.policyVersionIds.filter(id=>id!==p.id),defaultPolicyVersionId:!e.target.checked&&settings.defaultPolicyVersionId===p.id?null:settings.defaultPolicyVersionId});}}/><span>{formatCatalogOptionLabel(p)}</span></label>)}</div>
      {settings.policyVersionIds.filter(id=>!policies.some(p=>p.id===id)).map(id=><p key={id} className="text-rose-700">Chính sách đã gắn không khả dụng: {id}.</p>)}
      <label className="inline-flex items-center gap-2 font-semibold text-slate-700">Chính sách mặc định<select className="px-2 py-1 border border-slate-300 rounded bg-white font-normal" value={settings.defaultPolicyVersionId??''} onChange={e=>{setSettings({...settings,defaultPolicyVersionId:e.target.value||null});}}><option value="">Không chọn</option>{settings.policyVersionIds.map(id=>{const found=policies.find(p=>p.id===id);return <option key={id} value={id}>{found?formatCatalogKeyVi(found.logicalKey,found.data):id}</option>;})}</select></label>
      <div><button type="button" onClick={()=>void save()} className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white font-semibold text-[13px] disabled:opacity-50 cursor-pointer">Lưu cấu hình nhóm</button></div>
    </fieldset>}
  </details>;
}
