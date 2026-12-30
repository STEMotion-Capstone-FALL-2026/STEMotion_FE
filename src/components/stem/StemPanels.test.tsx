import {createRef,useState} from 'react';
import { act,cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { beforeEach,afterEach,describe,it,expect,vi } from 'vitest';
import { scriptService } from '../../services/scriptService';
import { sceneSaveQueue } from '../../services/sceneSaveQueue';
import { ApiError } from '../../services/apiClient';
import { emptyStemBrief } from '../../services/stemClient';
import { StemBriefPanel,type StemBriefHandle } from './StemBriefPanel';
import { StemRubricPanel } from './StemRubricPanel';
import { HEAT_OUTCOME } from '../curriculum/curriculumTestKit';
import { StemWorkspaceSettings } from './StemWorkspaceSettings';
import { StemCatalogFields } from './StemLearningFields';
import { choose,optionsOf } from '../../test/select';
import { StemErrorNotice } from './StemErrorNotice';
import type { StemAssessment,StemViewResponse } from '../../types/stem';

const view=(patch:Partial<StemViewResponse>={}):StemViewResponse=>({schemaVersion:'stem.v1',scriptVersionId:'real-version',briefId:'b',revision:0,modeRevision:0,verificationStatus:'UNVERIFIED',readiness:'INCOMPLETE',effectiveMode:'ADVISORY',brief:emptyStemBrief(),evidence:[],findings:[],...patch});
const props=()=>({projectId:'TEST_ONLY_project',versionId:'real-version',scriptRevision:0,scenes:[{id:'s1',type:'TITLE_HERO',title:'TEST_ONLY'}] as any,isWriter:true,workspaceId:'w',showToast:vi.fn()});
beforeEach(()=>{
  vi.spyOn(scriptService,'getStemBrief').mockResolvedValue(view());
  vi.spyOn(scriptService,'getCatalog').mockResolvedValue([]);
  vi.spyOn(scriptService,'getWorkspaceStemSettings').mockResolvedValue({workspaceId:'w',modeRevision:0,mode:'OFF',policyVersionIds:[],defaultPolicyVersionId:null});
  vi.spyOn(scriptService,'saveStemBrief').mockImplementation(async(_p,_v,r)=>view({brief:r.brief,evidence:r.evidence,revision:r.baseRevision+1}));
  vi.spyOn(sceneSaveQueue,'flush').mockResolvedValue();vi.spyOn(sceneSaveQueue,'getDraftRevision').mockReturnValue(0);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.useRealTimers();});
describe('P4 Writer panel',()=>{
 it('saves nullable drafts with POST before PUT and retains channel separate from the two primary enums',async()=>{
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({brief:null,briefId:null}));
   const create=vi.spyOn(scriptService,'createStemBrief').mockResolvedValue(view());
   const ref=createRef<StemBriefHandle>();render(<StemBriefPanel {...props()} ref={ref}/>);
   await waitFor(()=>expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
   fireEvent.click(screen.getByRole('button',{name:'Bối cảnh'}));
   const primary=screen.getByRole('combobox',{name:/Bối cảnh học tập chính/});
   expect(optionsOf(primary)).toEqual(['','IN_CLASS_SCREEN','GROUP_PRACTICE']);
   fireEvent.click(screen.getByLabelText(/Thư viện video/));
   await act(async()=>{await ref.current!.saveForSubmit();});
   expect(create).toHaveBeenCalledWith('TEST_ONLY_project','real-version',expect.objectContaining({expectedScriptRevision:0}));
   expect(scriptService.saveStemBrief).toHaveBeenCalledWith('TEST_ONLY_project','real-version',expect.objectContaining({brief:expect.objectContaining({context:{primary:null,secondary:[]},distributionChannels:['DEPARTMENT_LIBRARY']})}));
 });
 it.each([400,409,429])('preserves edited input after %s and never loops autosave',async(status)=>{
   const fail=new ApiError('TEST_ONLY failure',`TEST_ONLY_${status}`,status,{field:'brief.scopeOfClip'},status===429?2:undefined);
   vi.mocked(scriptService.saveStemBrief).mockRejectedValue(fail);
   render(<StemBriefPanel {...props()}/>);
   const input=await screen.findByLabelText('Phạm vi video');await waitFor(()=>expect(input.closest('fieldset')?.disabled).toBe(false));
   fireEvent.change(input,{target:{value:'Giữ nguyên nội dung đang nhập'}});
   fireEvent.click(screen.getByRole('button',{name:/Lưu hồ sơ/}));
   await waitFor(()=>expect(scriptService.saveStemBrief).toHaveBeenCalledTimes(1));
   await waitFor(()=>expect(screen.getByDisplayValue('Giữ nguyên nội dung đang nhập')).toBeTruthy());
   if(status===409)expect(await screen.findByRole('dialog',{name:'Xung đột phiên bản STEM'})).toBeTruthy();
   if(status===400)expect(input.getAttribute('aria-invalid')).toBe('true');
   if(status===429)expect(screen.getByText(/Tự động lưu đang tạm dừng/)).toBeTruthy();
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,1100));});
   expect(scriptService.saveStemBrief).toHaveBeenCalledTimes(1);
 });
 it('requires manual Save after accepting a legacy suggestion, preserves opaque rawLegacy',async()=>{
   const b={...emptyStemBrief(),rawLegacy:'TEST_ONLY opaque legacy'};
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({brief:b,legacySuggestion:{channelKeys:['DEPARTMENT_LIBRARY'],primaryKey:null,reason:'TEST_ONLY',requiresConfirmation:true}}));
   render(<StemBriefPanel {...props()}/>);
   fireEvent.click(await screen.findByRole('button',{name:'Điền theo gợi ý'}));
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,1100));});
   expect(scriptService.saveStemBrief).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:/Lưu hồ sơ/}));
   await waitFor(()=>expect(scriptService.saveStemBrief).toHaveBeenCalledWith(expect.anything(),expect.anything(),expect.objectContaining({brief:expect.objectContaining({rawLegacy:'TEST_ONLY opaque legacy',context:{primary:null,secondary:[]}})})));
 });
 it('renders orphan evidence without silently deleting or remapping its scene',async()=>{
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({evidence:[{id:'e1',sceneId:'deleted',component:'E',explanation:'TEST_ONLY'}]}));
   render(<StemBriefPanel {...props()}/>);await screen.findByLabelText('Phạm vi video');
   fireEvent.click(screen.getByRole('button',{name:'Minh chứng STEM'}));
   expect(await screen.findByText(/Cảnh đã xóa/)).toBeTruthy();
   expect(scriptService.saveStemBrief).not.toHaveBeenCalled();
 });
 it('Smart Prefill populates defaults from project & catalog without auto-saving or submitting, and Click-to-Fix jumps to exact tab',async()=>{
   const catalogRows=[
     {id:'pol-1',kind:'POLICY',logicalKey:'STEM-POL',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{}},
     {id:'prof-8',kind:'PROFILE',logicalKey:'PROF-8',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{educationLevel:'LOWER_SECONDARY',gradeKey:'GRADE_8',subjectKey:'Physics'}},
     {id:'out-8',kind:'OUTCOME',logicalKey:'OUT-8',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{gradeKey:'GRADE_8',subjectKey:'Physics',statement:'Giải thích định luật Ôm'}},
   ];
   vi.mocked(scriptService.getCatalog).mockResolvedValue(catalogRows as any);
   vi.mocked(scriptService.getWorkspaceStemSettings).mockResolvedValue({workspaceId:'w',modeRevision:1,mode:'STRICT',policyVersionIds:['pol-1'],defaultPolicyVersionId:'pol-1'});
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({effectiveMode:'STRICT'}));
   const onProgress=vi.fn();
   const onReturn=vi.fn();
   const ref=createRef<StemBriefHandle>();
   render(
     <StemBriefPanel
       {...props()}
       ref={ref}
       scenes={[{id:'s1',type:'TITLE_HERO',title:'Mở bài'},{id:'s2',type:'SUMMARY',title:'Kết bài'}] as any}
       scriptGradeLevel="Lớp 8"
       scriptSubject="Physics"
       onProgressChange={onProgress}
       onSaveAndReturnToSubmit={onReturn}
     />
   );
   await waitFor(()=>expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
   const levelSelect = screen.getByRole('combobox',{name:/Cấp học/}) as HTMLButtonElement;
   const gradeSelect = screen.getByRole('combobox',{name:/^Lớp/}) as HTMLButtonElement;
   await waitFor(()=>expect(levelSelect.textContent).toContain('THCS'));
   await waitFor(()=>expect(gradeSelect.textContent).toContain('Lớp 8'));
   expect(levelSelect.disabled).toBe(true);
   expect(gradeSelect.disabled).toBe(true);
   await waitFor(()=>expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({effectiveMode:'STRICT',missingCount:7,isLoaded:true})));

   fireEvent.click(screen.getByRole('button',{name:/Điền nhanh từ kịch bản/}));
   await screen.findByText(/Khung hồ sơ đã được điền sẵn/);
   await act(async()=>{await new Promise(resolve=>setTimeout(resolve,1000));});
   expect(scriptService.saveStemBrief).not.toHaveBeenCalled();

   expect(screen.getByRole('button',{name:'Bối cảnh'}).getAttribute('data-missing-count')).toBe('0');
   expect(screen.getByRole('button',{name:'Tiến trình bài học'}).getAttribute('data-missing-count')).toBe('0');

   act(()=>{ref.current!.focusFinding({ruleId:'TECH-OBJECTIVE',field:'brief.objectives'});});
   expect(await screen.findByTestId('stem-objectives-section')).toBeTruthy();
   expect(screen.getByLabelText('Mục tiêu 1: Học sinh làm được gì')).toBeTruthy();
   const outcomeSelect = screen.getByRole('combobox', { name: /Yêu cầu cần đạt/ });
   expect(outcomeSelect.textContent).toContain('Giải thích định luật Ôm');
   expect(optionsOf(outcomeSelect)).toContain('out-8');
   expect(screen.getByLabelText('Nhiệm vụ 1: Học sinh làm gì')).toBeTruthy();

   fireEvent.click(screen.getByRole('button', { name: 'Thêm mục tiêu' }));
   expect(screen.getByLabelText('Mục tiêu 2: Học sinh làm được gì')).toBeTruthy();
   fireEvent.click(screen.getByRole('button', { name: 'Thêm nhiệm vụ' }));
   expect(screen.getByLabelText('Nhiệm vụ 2: Học sinh làm gì')).toBeTruthy();
   fireEvent.click(screen.getByRole('button', { name: 'Xóa mục tiêu 2' }));
   fireEvent.click(screen.getByRole('button', { name: 'Xóa nhiệm vụ 2' }));

   act(()=>{ref.current!.focusFinding({ruleId:'TECH-LESSON-CLOSING',field:'brief.steps.CLOSING_SHARE_REFLECT'});});
   expect(await screen.findByTestId('lesson-step-CLOSING_SHARE_REFLECT')).toBeTruthy();

   fireEvent.click(screen.getByRole('button',{name:'Tiếp theo'}));
   fireEvent.click(screen.getByRole('button',{name:'Lưu và quay lại gửi duyệt'}));
   await waitFor(()=>expect(scriptService.saveStemBrief).toHaveBeenCalledWith(
     'TEST_ONLY_project',
     'real-version',
     expect.objectContaining({
       brief:expect.objectContaining({
         policyVersionId:null, // the backend pins it by grade
         gradeKey:'GRADE_8',
         subjectKeys:['Physics'],
         outcomeIds:['out-8'],
         context:expect.objectContaining({primary:expect.objectContaining({key:'IN_CLASS_SCREEN'})}),
         distributionChannels:['DEPARTMENT_LIBRARY'],
       }),
     })
   ));
   await waitFor(()=>expect(onReturn).toHaveBeenCalledTimes(1));
 });
 it('jumps to OVERVIEW and shows toast feedback when clicking Kiểm tra hồ sơ from another tab, and syncs primary context from task executionContextKey',async()=>{
   vi.spyOn(scriptService,'validateStem').mockResolvedValue({
     findings:[{ruleId:'TECH-SCOPE',severity:'ERROR',field:'brief.scopeOfClip',message:'Thiếu phạm vi video'}],
     readiness:'INCOMPLETE',
   } as any);
   const p=props();
   render(<StemBriefPanel {...p}/>);
   await waitFor(()=>expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
   fireEvent.click(screen.getByRole('button',{name:'Mục tiêu và nhiệm vụ'}));
   fireEvent.click(screen.getByRole('button',{name:'Thêm nhiệm vụ'}));
   choose(screen.getByRole('combobox',{name:/Bối cảnh thực hiện/}),'IN_CLASS_SCREEN');
   fireEvent.click(screen.getByRole('button',{name:'Bối cảnh'}));
   expect(screen.getByRole('combobox',{name:/Bối cảnh học tập chính/}).textContent).toContain('Chiếu chung trong lớp');
   fireEvent.click(screen.getByRole('button',{name:/Kiểm tra hồ sơ/}));
   expect(await screen.findByRole('region',{name:'Kết quả kiểm tra hồ sơ'})).toBeTruthy();
   expect(p.showToast).toHaveBeenCalledWith(expect.stringContaining('Đã kiểm tra hồ sơ STEM'), 'warn');
 });
});
describe('P4 Reviewer Drawer',()=>{
 function Drawer({active=true}:{active?:boolean}){
   const [assessment,setAssessment]=useState<StemAssessment|null>(null);
   return <><StemRubricPanel isOpen onClose={()=>{}} scriptId="p" versionId="real-version" scriptRevision={0} isReviewerActive={active} assessment={assessment} onAssessmentChange={setAssessment}/><output data-testid="assessment">{JSON.stringify(assessment)}</output></>;
 }
 it('initializes only from loaded revisions, does not invent rubric IDs and preserves zero',async()=>{
   render(<Drawer/>);
   await waitFor(()=>expect(screen.getByTestId('assessment').textContent).toContain('expectedModeRevision'));
   const assessment=JSON.parse(screen.getByTestId('assessment').textContent!);
   expect(assessment).toMatchObject({expectedBriefRevision:0,expectedScriptRevision:0,expectedModeRevision:0,rubricVersionId:null});
   const key=assessment.idempotencyKey;
   fireEvent.change(screen.getAllByPlaceholderText(/Nhận xét/)[0],{target:{value:'TEST_ONLY rationale'}});
   expect(JSON.parse(screen.getByTestId('assessment').textContent!).idempotencyKey).not.toBe(key);
   expect(screen.queryByText(/rubric P2|DRAFT|UUID/)).toBeNull();
 });
 it('does not initialize or allow assessment without an active Reviewer seat',async()=>{
   render(<Drawer active={false}/>);await waitFor(()=>expect(scriptService.getStemBrief).toHaveBeenCalled());
   expect(screen.getByTestId('assessment').textContent).toBe('null');
   expect(screen.getAllByRole('radio').every(r=>(r as HTMLInputElement).disabled)).toBe(true);
 });
});
describe('P4 conflict/settings UX',()=>{
 it('uses independent TEST_ONLY/DRAFT catalog metadata for grade, subject, outcome and source labels',async()=>{
   const rows=[
     {id:'TEST_ONLY_profile',kind:'PROFILE',logicalKey:'TEST_ONLY_PRIMARY',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{educationLevel:'PRIMARY',gradeKey:'4',subjectKey:'TEST_ONLY_SCIENCE'}},
     {id:'TEST_ONLY_source',kind:'SOURCE_EDITION',logicalKey:'TEST_ONLY_SOURCE_NOT_OFFICIAL',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{}},
     {id:'TEST_ONLY_outcome',kind:'OUTCOME',logicalKey:'TEST_ONLY_OUTCOME_NOT_CURRICULUM',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,sourceId:'TEST_ONLY_source',data:{gradeKey:'4',subjectKey:'TEST_ONLY_SCIENCE'}},
   ];
   vi.mocked(scriptService.getCatalog).mockResolvedValue(rows);
   function Catalog(){const [brief,setBrief]=useState(emptyStemBrief());return <StemCatalogFields brief={brief} onChange={setBrief}/>;}
   render(<Catalog/>);
   await waitFor(()=>expect(optionsOf(screen.getByRole('combobox',{name:/Cấp học/}))).toContain('PRIMARY'));
   choose(screen.getByRole('combobox',{name:/Cấp học/}),'PRIMARY');
   choose(screen.getByRole('combobox',{name:/^Lớp/}),'4');
   choose(screen.getByRole('combobox',{name:/Môn chính/}),'TEST_ONLY_SCIENCE');
   expect(screen.getByRole('checkbox',{name:/TEST_ONLY_OUTCOME_NOT_CURRICULUM.*Nguồn: TEST_ONLY_SOURCE_NOT_OFFICIAL/})).toBeTruthy();
   expect(screen.queryByRole('combobox',{name:/Chủ đề STEM/})).toBeNull();
 });
 it('matches CreateProjectModal subject options across all 3 CT GDPT 2018 education levels without duplicates',async()=>{
   const rows=[
     {id:'p4',kind:'PROFILE',logicalKey:'P4',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{levelCode:'PRIMARY',gradeKey:'GRADE_4'}},
     {id:'p8',kind:'PROFILE',logicalKey:'P8',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{levelCode:'LOWER_SECONDARY',gradeKey:'GRADE_8'}},
     {id:'p11',kind:'PROFILE',logicalKey:'P11',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{levelCode:'UPPER_SECONDARY',gradeKey:'GRADE_11'}},
     {id:'o4s',kind:'OUTCOME',logicalKey:'SCI4',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{gradeKey:'GRADE_4',subjectKey:'Science'}},
     {id:'o8p',kind:'OUTCOME',logicalKey:'KHTN8',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{gradeKey:'GRADE_8',subjectKey:'Physics'}},
     {id:'o11p',kind:'OUTCOME',logicalKey:'PHY11',version:1,status:'DRAFT',verificationStatus:'UNVERIFIED',revision:0,data:{gradeKey:'GRADE_11',subjectKey:'Physics'}},
   ];
   vi.mocked(scriptService.getCatalog).mockResolvedValue(rows);
   function CatalogFor({grade}:{grade:string}){return <StemCatalogFields brief={{...emptyStemBrief(),gradeKey:grade}} onChange={()=>{}} scriptGradeLevel={grade}/>;}

   const subjects=()=>{const trigger=screen.getByRole('combobox',{name:/Môn chính/});fireEvent.click(trigger);const names=screen.getAllByRole('option').slice(1).map(o=>o.textContent);fireEvent.click(trigger);return names;};
   const {rerender}=render(<CatalogFor key="GRADE_4" grade="GRADE_4"/>);
   await waitFor(()=>expect(subjects()).toEqual([
     'Khoa học','Toán','Tin học và Công nghệ',
   ]));

   rerender(<CatalogFor key="GRADE_8" grade="GRADE_8"/>);
   await waitFor(()=>expect(subjects()).toEqual([
     'Khoa học tự nhiên','Toán học','Tin học','Công nghệ',
   ]));

   rerender(<CatalogFor key="GRADE_11" grade="GRADE_11"/>);
   await waitFor(()=>expect(subjects()).toEqual([
     'Vật lí','Hóa học','Sinh học','Toán học','Tin học','Công nghệ',
   ]));
 });
 it('409 reload requires an explicit user action',()=>{
   const reload=vi.fn();render(<StemErrorNotice error={new ApiError('stale','STEM_STALE_TARGET',409)} onReload={reload}/>);
   expect(screen.getByRole('dialog',{name:'Xung đột phiên bản STEM'})).toBeTruthy();expect(reload).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Tải lại dữ liệu mới nhất'}));expect(reload).toHaveBeenCalledOnce();
 });
 it('a Leader sets the mode with baseRevision and idempotencyKey, and is asked nothing about policies',async()=>{
   const save=vi.spyOn(scriptService,'saveWorkspaceStemSettings').mockResolvedValue({workspaceId:'w',modeRevision:1,mode:'STRICT',policyVersionIds:[],defaultPolicyVersionId:null});
   render(<StemWorkspaceSettings workspaceId="w" canChange/>);
   const mode=await screen.findByRole('combobox',{name:/Mức kiểm tra hồ sơ STEM/});
   expect(screen.queryByRole('checkbox')).toBeNull();
   expect(screen.queryByRole('button',{name:'Lưu'})).toBeNull();
   choose(mode,'STRICT');
   expect(screen.getByText('Hồ sơ STEM phải đủ thì kịch bản mới gửi duyệt được.')).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Lưu'}));
   await waitFor(()=>expect(save).toHaveBeenCalledWith('w',expect.objectContaining({modeRevision:0,baseRevision:0,mode:'STRICT',idempotencyKey:expect.any(String)})));
 });
 it('other members only see the mode',async()=>{
   render(<StemWorkspaceSettings workspaceId="w"/>);
   expect((await screen.findByRole('combobox',{name:/Mức kiểm tra hồ sơ STEM/})).hasAttribute('disabled')).toBe(true);
 });
 it('Admin handling 409 stale revision during workspace mode update',async()=>{
   vi.spyOn(scriptService,'saveWorkspaceStemSettings').mockRejectedValue(new ApiError('stale','STEM_STALE_REVISION',409));
   render(<StemWorkspaceSettings workspaceId="w" canChange/>);
   const mode=await screen.findByRole('combobox',{name:/Mức kiểm tra hồ sơ STEM/});
   choose(mode,'STRICT');
   fireEvent.click(screen.getByRole('button',{name:'Lưu'}));
   expect(await screen.findByRole('dialog',{name:'Xung đột phiên bản STEM'})).toBeTruthy();
 });
 it('a project with a requirement shows it and asks for no policy, grade, main subject or outcome',async()=>{
   vi.mocked(scriptService.getCatalog).mockResolvedValue([
     {id:'pol-8',kind:'POLICY',logicalKey:'stem-policy-lower-secondary',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{levelCode:'LOWER_SECONDARY'}},
     {id:'out-8',kind:'OUTCOME',logicalKey:'gdpt2018-khtn8.49.8',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{gradeKey:'GRADE_8',subjectKey:'Physics',text:HEAT_OUTCOME.text}},
   ]);
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({effectiveMode:'STRICT',brief:{...emptyStemBrief(),policyVersionId:'pol-8',gradeKey:'GRADE_8',subjectKeys:['Physics'],outcomeIds:['out-8']}}));
   render(<StemBriefPanel {...props()} scriptGradeLevel="Lớp 8" scriptSubject="Physics" curriculum={HEAT_OUTCOME}/>);
   expect(await screen.findByText(/Hướng dẫn STEM THCS/)).toBeTruthy();
   expect(screen.getByRole('region',{name:'Yêu cầu cần đạt'}).textContent).toContain('trang 49');
   for(const name of [/Hướng dẫn STEM/,/Lớp/,/Cấp học/,/Môn chính/])expect(screen.queryByRole('combobox',{name})).toBeNull();
   expect(screen.queryByRole('checkbox',{name:/gdpt2018/})).toBeNull();
   // Only the scope and safety notes are left to write on this tab.
   expect(screen.getByRole('button',{name:'Tổng quan'}).getAttribute('data-missing-count')).toBe('1');
   fireEvent.click(screen.getAllByRole('button',{name:/Mục tiêu và nhiệm vụ/}).pop()!);
   fireEvent.click(await screen.findByRole('button',{name:'Thêm mục tiêu'}));
   expect(screen.queryByRole('combobox',{name:/YCCĐ/})).toBeNull();
 });
 it('StemCatalogFields reads levelCode for education levels and data.text for outcome descriptions',async()=>{
   vi.mocked(scriptService.getCatalog).mockResolvedValue([
     {id:'prof-1',kind:'PROFILE',logicalKey:'stem-profile-primary',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{levelCode:'PRIMARY',gradeKey:'GRADE_4'}},
     {id:'prof-2',kind:'PROFILE',logicalKey:'stem-profile-lower-secondary',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{levelCode:'LOWER_SECONDARY',gradeKey:'GRADE_8'}},
     {id:'prof-3',kind:'PROFILE',logicalKey:'stem-profile-upper-secondary',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{levelCode:'UPPER_SECONDARY',gradeKey:'GRADE_11'}},
     {id:'out-khtn8',kind:'OUTCOME',logicalKey:'stem-outcome-lower-sec-khtn-01',version:1,revision:0,status:'DRAFT',verificationStatus:'UNVERIFIED',data:{gradeKey:'GRADE_8',subjectKey:'Physics',text:'Lấy được ví dụ về hiện tượng dẫn nhiệt, đối lưu, bức xạ nhiệt.'}},
   ]);
   render(<StemCatalogFields brief={{...emptyStemBrief(),gradeKey:'GRADE_8',subjectKeys:['Physics']}} onChange={vi.fn()}/>);
   expect(await screen.findByText('Lấy được ví dụ về hiện tượng dẫn nhiệt, đối lưu, bức xạ nhiệt.')).toBeTruthy();
   const levelSelect=screen.getByRole('combobox',{name:/Cấp học/});
   expect(optionsOf(levelSelect)).toEqual(['','PRIMARY','LOWER_SECONDARY','UPPER_SECONDARY']);
   choose(levelSelect,'LOWER_SECONDARY');
   expect(optionsOf(screen.getByRole('combobox',{name:/^Lớp/}))).toEqual(['','GRADE_8']);
 });
});

describe('the lesson steps of a primary class',()=>{
 it('keep their usual names: letter 909 lists no steps, so none is put in its mouth',async()=>{
   render(<StemBriefPanel {...props()} scriptGradeLevel="Lớp 4"/>);
   fireEvent.click(await screen.findByRole('button',{name:/Tiến trình bài học/}));
   const steps=(await screen.findAllByTestId(/^lesson-step-/)).map(s=>s.textContent??'');
   expect(steps).toHaveLength(6);
   steps.forEach((text,i)=>{expect(text).toMatch(new RegExp(`^${i+1}\\. `));expect(text).not.toMatch(/CV 909|Hoạt động \d/);});
   expect(steps[0]).toContain('học sinh tiểu học');
 });
});
describe('checking a STEM profile that was never saved',()=>{
 it('saves it first, because the server has nothing to check yet',async()=>{
   vi.mocked(scriptService.getStemBrief).mockResolvedValue(view({brief:null,briefId:null}));
   const create=vi.spyOn(scriptService,'createStemBrief').mockResolvedValue(view());
   const validate=vi.spyOn(scriptService,'validateStem').mockResolvedValue(view({revision:1,readiness:'READY'}));
   render(<StemBriefPanel {...props()}/>);
   await waitFor(()=>expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
   fireEvent.click(screen.getByRole('button',{name:/Kiểm tra hồ sơ/}));
   await waitFor(()=>expect(validate).toHaveBeenCalledWith('TEST_ONLY_project','real-version',expect.objectContaining({expectedBriefRevision:1})));
   expect(create).toHaveBeenCalledTimes(1);
   expect(create.mock.invocationCallOrder[0]).toBeLessThan(validate.mock.invocationCallOrder[0]);
 });
 it('does not save again when nothing changed since the last save',async()=>{
   const validate=vi.spyOn(scriptService,'validateStem').mockResolvedValue(view());
   render(<StemBriefPanel {...props()}/>);
   await waitFor(()=>expect(screen.getByLabelText('Phạm vi video').hasAttribute('disabled')).toBe(false));
   fireEvent.click(screen.getByRole('button',{name:/Kiểm tra hồ sơ/}));
   await waitFor(()=>expect(validate).toHaveBeenCalled());
   expect(scriptService.saveStemBrief).not.toHaveBeenCalled();
 });
});
