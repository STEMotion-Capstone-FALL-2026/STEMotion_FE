import {choose,optionsOf} from '../../test/select';
import {afterEach,expect,it,vi} from 'vitest';
import {render,renderHook,act,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {readFileSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {StemLearningCard,isStemVerifiedCard} from './StemLearningCard';
import {replaceSentence,useAiScriptAssistant} from '../../hooks/useAiScriptAssistant';
import {libraryService} from '../../services/libraryService';
import {scriptService} from '../../services/scriptService';
import {sceneSaveQueue} from '../../services/sceneSaveQueue';
import {apiClient} from '../../services/apiClient';
import {MediaLibraryView} from '../views/MediaLibrary/MediaLibraryView';

afterEach(()=>{cleanup();vi.restoreAllMocks();});
const item:any={id:'TEST_ONLY',title:'TEST_ONLY',subject:'Math',gradeLevel:'4',videoUrl:'https://example.invalid/test.mp4',learningCard:{schemaVersion:'stem-learning-card.v1',publicationId:'TEST_ONLY',snapshotId:'TEST_ONLY',verificationStatus:'UNVERIFIED',gradeKey:'4',context:{primary:{key:'IN_CLASS_SCREEN'},secondary:[{key:'GROUP_PRACTICE',condition:'TEST_ONLY điều kiện',adaptations:'TEST_ONLY thay thế'}]},distributionChannels:['DEPARTMENT_LIBRARY'],objectives:[{key:'o1',learnerAction:'TEST_ONLY quan sát'}],studentTasks:[{key:'t1',learnerAction:'TEST_ONLY đo và ghi',safety:'TEST_ONLY giáo viên giám sát'}],scopeOfClip:'TEST_ONLY hoạt động ngoài MP4'}};
it('learning card names the three differences: requirement, student work, accountable reviewer',()=>{
  render(<StemLearningCard item={{...item,ownerName:'TEST_ONLY writer',curriculum:{code:'KHTN8.49.8',programme:'Khoa học tự nhiên',subject:'Physics',grade:8,page:49,section:'',topic:'',text:'TEST_ONLY yêu cầu',citation:'TEST_ONLY trang 49'},approval:{reviewerName:'TEST_ONLY reviewer',approvedAt:'2026-12-01T08:00:00',criteria:['CRIT_PEDAGOGY','TEST_ONLY tiêu chí']}}}/>);
  const part=(name:string)=>screen.getByRole('region',{name}).textContent;
  expect(part('Dạy đúng yêu cầu của chương trình')).toMatch(/TEST_ONLY yêu cầu.*TEST_ONLY trang 49.*Lớp 4/);
  expect(part('Học sinh phải làm, không chỉ xem')).toMatch(/TEST_ONLY đo và ghi.*An toàn: TEST_ONLY giáo viên giám sát.*hoạt động ngoài MP4/);
  expect(part('Có người chịu trách nhiệm')).toMatch(/TEST_ONLY reviewer.*Tính sư phạm.*TEST_ONLY tiêu chí.*TEST_ONLY writer/);
});
it('a video without a STEM brief says so and claims nothing',()=>{render(<StemLearningCard item={{...item,learningCard:null,curriculum:null,approval:null}}/>);expect(screen.getByText(/chưa đối chiếu với Chương trình 2018/)).toBeTruthy();expect(screen.getByText('Video này chưa ghi nhiệm vụ cho học sinh.')).toBeTruthy();expect(screen.queryByText(/Lớp 4/)).toBeNull();expect(screen.getByText(/Không tìm thấy lượt duyệt/)).toBeTruthy();});
it('combined library params are sent to server and totals use headers',async()=>{
  const get=vi.spyOn(apiClient,'getPage').mockResolvedValue({data:[item],total:27,pages:2,page:1,size:20});
  const rows=await libraryService.getPublishedClips('Math','4',{page:1,size:20,educationLevel:'PRIMARY',outcomeId:'TEST_ONLY',usageContext:'GROUP_PRACTICE',contextRole:'SECONDARY',channel:'DEPARTMENT_LIBRARY'});
  const url=get.mock.calls[0][0];for(const text of ['page=1','gradeLevel=4','outcomeId=TEST_ONLY','contextRole=SECONDARY','channel=DEPARTMENT_LIBRARY'])expect(url).toContain(text);expect(rows.pagination?.total).toBe(27);expect(rows).toHaveLength(1);
});
it('library view sends page and advanced filters instead of filtering a page locally',async()=>{
  const rows:any=[item];rows.pagination={total:21,pages:2,page:0,size:20};
  const load=vi.spyOn(libraryService,'getPublishedClips').mockResolvedValue(rows);
  vi.spyOn(libraryService,'getFilters').mockResolvedValue({subjects:['Math'],gradeLevels:['4'],curriculumCodes:['KHTN8.49.8'],curriculumTexts:['TEST_ONLY yêu cầu']});
  render(<MediaLibraryView script={{videoStatus:'NOT_RENDERED'} as any} onOpenPublishModal={()=>{}}/>);
  await screen.findByText(item.title);fireEvent.click(screen.getByRole('button',{name:'Trang sau'}));
  await waitFor(()=>expect(load).toHaveBeenLastCalledWith('',undefined,expect.objectContaining({page:1,size:20})));
  fireEvent.click(screen.getByRole('button',{name:'Thêm bộ lọc'}));await waitFor(()=>expect(optionsOf(screen.getByRole('combobox',{name:/Yêu cầu cần đạt/}))).toContain('KHTN8.49.8'));
  choose(screen.getByRole('combobox',{name:/Bối cảnh học/}),'GROUP_PRACTICE');
  choose(screen.getByRole('combobox',{name:/Yêu cầu cần đạt/}),'KHTN8.49.8');
  await waitFor(()=>expect(load).toHaveBeenLastCalledWith('',undefined,expect.objectContaining({page:0,usageContext:'GROUP_PRACTICE',contextRole:'ANY',curriculumCode:'KHTN8.49.8'})));
});
const assistant=(toast=vi.fn())=>{const script:any={id:'p',title:'TEST_ONLY',subject:'Math',gradeLevel:'4',scenes:[]};return {toast,hook:renderHook(()=>useAiScriptAssistant({script,onSaved:()=>{},activeProjectIdRef:{current:'p'},showToast:toast}))};};
it('grounded action failure keeps manual editing available',async()=>{
  vi.spyOn(scriptService,'getStemTarget').mockRejectedValue(new Error('TEST_ONLY unavailable'));vi.spyOn(console,'error').mockImplementation(()=>{});
  const {hook,toast}=assistant();await act(()=>hook.result.current.handleTriggerAiAction('terms'));
  expect(toast).toHaveBeenLastCalledWith(expect.any(String),'error');expect(hook.result.current.isAiRunning).toBe(false);expect(hook.result.current.aiAnalysisResult.type).toBeNull();
});
it('without a saved STEM brief the plain request is used',async()=>{
  vi.spyOn(scriptService,'getStemTarget').mockRejectedValue(Object.assign(new Error('TEST_ONLY'),{status:404}));
  const plain=vi.spyOn(scriptService,'runAiAction').mockResolvedValue({result:{issues:[]},requestId:'r'} as any);const decide=vi.spyOn(scriptService,'decideAiRequest').mockResolvedValue();
  const {hook}=assistant();await act(()=>hook.result.current.handleTriggerAiAction('terms'));expect(plain).toHaveBeenCalledOnce();
  await act(()=>hook.result.current.handleAiDecision('IGNORED'));expect(decide).toHaveBeenCalledWith('r','IGNORED');
});
it('accept passes binding and only records a decision',async()=>{
  vi.spyOn(scriptService,'getStemTarget').mockResolvedValue({versionId:'v',scriptRevision:2} as any);vi.spyOn(scriptService,'getStemBrief').mockResolvedValue({briefId:'b',revision:3,modeRevision:4} as any);
  const target={scriptVersionId:'v',expectedScriptRevision:2,expectedBriefRevision:3,expectedModeRevision:4};
  const ask=vi.spyOn(scriptService,'getGroundedSuggestion').mockResolvedValue({operation:'terms',result:{issues:[]},model:'TEST_ONLY',requestId:'r',grounding:{schemaVersion:'stem-ai.v1',contextDigest:'TEST_ONLY-digest',target,verificationStatus:'UNVERIFIED',profile:'PRIMARY_DRAFT',objectiveKeys:['o1'],activityKeys:['t1'],warnings:[]}});
  const decide=vi.spyOn(scriptService,'decideAiRequest').mockResolvedValue();const save=vi.spyOn(sceneSaveQueue,'saveNow');
  const {hook}=assistant();await act(()=>hook.result.current.handleTriggerAiAction('terms'));expect(ask).toHaveBeenCalledWith('p','terms',target);
  await act(()=>hook.result.current.handleAiDecision('ACCEPTED'));
  expect(decide).toHaveBeenCalledWith('r','ACCEPTED',{projectId:'p',target,contextDigest:'TEST_ONLY-digest'});expect(save).not.toHaveBeenCalled();expect(hook.result.current.aiAnalysisResult.decision).toBe('ACCEPTED');
});
it('hard sentences are tied to their scene and replaced word for word',()=>{
  expect(replaceSentence('Nước bay hơi.  Sự đối lưu\nlàm nóng phòng. Hết.',{sentence:'Sự đối lưu làm nóng phòng.',rewrite:'Khí nóng bốc lên làm ấm phòng.'})).toBe('Nước bay hơi.  Khí nóng bốc lên làm ấm phòng. Hết.');
  expect(replaceSentence('Đã sửa rồi.',{sentence:'Sự đối lưu làm nóng phòng.',rewrite:'x'})).toBe('Đã sửa rồi.');
});
const specimensPath = [
  resolve(process.cwd(), 'src/test/fixtures/contract-specimens.json'),
  resolve(process.cwd(), '../STEMotion_BE/src/test/resources/stem-p6/contract-specimens.json'),
  resolve(process.cwd(), '../../phase-03/STEMotion_BE/src/test/resources/stem-p6/contract-specimens.json'),
].find(p => existsSync(p)) || resolve(process.cwd(), 'src/test/fixtures/contract-specimens.json');
const specimens=JSON.parse(readFileSync(specimensPath,'utf8'));
for(const scene of specimens.scenes)it(`F09 valid DTO through FE AI scene validator: ${scene.type}`,async()=>{
  vi.spyOn(apiClient,'post').mockResolvedValue({result:{scenes:[scene]}});const result=await scriptService.generateScriptWithAI('TEST_ONLY','Math','4');expect(result.scenes).toHaveLength(1);
});
for(const block of specimens.blocks)it(`F10 composed and extraBlocks DTO through FE validator: ${block.kind}`,async()=>{
  vi.spyOn(apiClient,'post').mockResolvedValue({result:{scenes:[block.scene,block.extraScene]}});const result=await scriptService.generateScriptWithAI('TEST_ONLY','Math','4');expect(result.scenes).toHaveLength(2);
});

it('shows what was written for the lesson even when the group had the STEM check turned off',()=>{
  const card={...item.learningCard!,capturedMode:'OFF'};
  render(<StemLearningCard item={{...item,learningCard:card}}/>);
  expect(screen.getByText(/^Nhiệm vụ 1:/)).toBeTruthy();
  expect(isStemVerifiedCard(card)).toBe(true);
});
it('claims no STEM profile for a video made with the check off and nothing written',()=>{
  expect(isStemVerifiedCard({schemaVersion:'stem-learning-card.v1',publicationId:'p',snapshotId:'s',verificationStatus:'UNVERIFIED',
    capturedMode:'OFF',objectives:[],studentTasks:[]})).toBe(false);
});
