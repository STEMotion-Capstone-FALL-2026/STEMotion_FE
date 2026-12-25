import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scriptService } from '../../services/scriptService';
import { projectService } from '../../services/projectService';
import type { SceneData, StemViewResponse, STEMScript } from '../../types/stem';
import { StemProfilePanel, buildStemProfile } from './StemProfilePanel';

const scene = (id: string, type: string) => ({ id, type }) as unknown as SceneData;
const scenes = [scene('s1', 'TITLE_HERO'), scene('s2', 'DIAGRAM_EXPLAINER'), scene('s3', 'MATH_FORMULA'), scene('s4', 'STEM_QUIZ'), scene('s5', 'OUTRO')];

const view = (over: Partial<StemViewResponse> = {}, brief: Partial<NonNullable<StemViewResponse['brief']>> = {}): StemViewResponse => ({
  schemaVersion: 'stem.v1',
  scriptVersionId: 'v1',
  revision: 3,
  verificationStatus: 'UNVERIFIED',
  readiness: 'READY_FOR_REVIEW',
  effectiveMode: 'STRICT',
  modeRevision: 1,
  brief: {
    gradeKey: '9',
    subjectKeys: ['Physics', 'Technology'],
    outcomeIds: ['o1', 'o2'],
    context: { primary: null, secondary: [] } as any,
    distributionChannels: [],
    objectives: [
      { key: 'ob1', learnerAction: 'Tính cường độ dòng điện', observableEvidence: 'Bài tính đúng' },
      { key: 'ob2', learnerAction: 'Lắp mạch đèn', observableEvidence: 'Mạch sáng' },
    ],
    studentTasks: [{ key: 't1', learnerAction: 'Lắp mạch', safety: 'Dùng pin 3V' }],
    contributions: [],
    ...brief,
  },
  evidence: [
    { sceneId: 's2', component: 'S' }, { sceneId: 's3', component: 'M' }, { sceneId: 's4', component: 'M' },
    { sceneId: 's2', component: 'T' }, { sceneId: 's4', component: 'E' },
  ],
  findings: [{ ruleId: 'R1', field: 'brief', severity: 'WARN', message: 'm' } as any],
  ...over,
});

describe('buildStemProfile', () => {
  it('marks every trait the clip has, with its own figures', () => {
    const rows = buildStemProfile(view(), scenes);
    expect(rows.map((r) => [r.key, r.met])).toEqual([
      ['curriculum', true], ['integration', true], ['objectives', true], ['tasks', true], ['visuals', true], ['checked', true],
    ]);
    expect(rows[0].detail).toContain('Lớp 9');
    expect(rows[0].detail).toContain('2 yêu cầu cần đạt');
    expect(rows[1].detail).toBe('Khoa học 1 cảnh · Công nghệ 1 · Kỹ thuật 1 · Toán học 2');
    expect(rows[2].detail).toBe('2 mục tiêu, đều có bằng chứng quan sát được');
    expect(rows[3].detail).toBe('1 nhiệm vụ cho học sinh, có lưu ý an toàn');
    expect(rows[4].detail).toBe('Sơ đồ, mô phỏng, Công thức toán, Câu hỏi trắc nghiệm');
    expect(rows[5].detail).toBe('Mức kiểm tra: bắt buộc · kiểm tra tự động: 0 lỗi, 1 cảnh báo · Reviewer chấm theo tiêu chí STEM');
  });

  it('says what is missing instead of hiding it', () => {
    const rows = buildStemProfile(
      view({ effectiveMode: 'OFF', evidence: [{ sceneId: 's2', component: 'S' }], findings: [] },
        { outcomeIds: [], objectives: [{ key: 'ob1', learnerAction: 'Biết', observableEvidence: null }], studentTasks: [] }),
      [scene('s1', 'TITLE_HERO'), scene('s5', 'OUTRO')],
    );
    expect(rows.every((r) => !r.met)).toBe(true);
    expect(rows[0].detail).toBe('Chưa gắn yêu cầu cần đạt của chương trình');
    expect(rows[1].detail).toBe('Mới có 1 thành phần: Khoa học');
    expect(rows[2].detail).toBe('Chưa có mục tiêu kèm bằng chứng quan sát được');
    expect(rows[3].detail).toBe('Chưa có nhiệm vụ cho học sinh');
    expect(rows[4].detail).toBe('Chưa dùng cảnh minh họa STEM');
    expect(rows[5].detail).toBe('Tổ đang tắt kiểm tra STEM');
  });

  it('counts components from the brief when no scene is tagged yet', () => {
    const rows = buildStemProfile(view({ evidence: [] }, {
      contributions: [
        { component: 'S', objectiveKeys: [], taskKeys: [] },
        { component: 'E', objectiveKeys: [], taskKeys: [] },
      ],
    }), scenes);
    expect(rows[1].met).toBe(true);
    expect(rows[1].detail).toBe('Khoa học, Kỹ thuật (chưa gắn vào cảnh)');
  });

  it('a validation error leaves the check unmet', () => {
    const rows = buildStemProfile(view({ findings: [{ ruleId: 'R', field: 'f', severity: 'ERROR', message: 'm' } as any] }), scenes);
    expect(rows[5].met).toBe(false);
    expect(rows[5].detail).toContain('1 lỗi');
  });
});

describe('StemProfilePanel', () => {
  afterEach(() => vi.restoreAllMocks());
  const script = { id: 'p', scenes } as unknown as STEMScript;

  it('lists the STEM traits and how an ordinary video differs', async () => {
    vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({ versionId: 'v1', scriptRevision: 1, workspaceId: 'w', versionNo: 1 });
    const get = vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(view());

    render(<StemProfilePanel script={script} />);

    const list = await screen.findByRole('list', { name: 'Đặc trưng STEM' });
    expect(get).toHaveBeenCalledWith('p', 'v1');
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText('Bám chương trình')).toBeTruthy();
  });

  it('loads the scenes when the list row came without them', async () => {
    vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({ versionId: 'v1', scriptRevision: 1, workspaceId: 'w', versionNo: 1 });
    vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(view());
    const detail = vi.spyOn(projectService, 'getProjectById').mockResolvedValue({ id: 'p', scenes } as unknown as STEMScript);

    render(<StemProfilePanel script={{ id: 'p' } as unknown as STEMScript} />);

    expect(await screen.findByText('Sơ đồ, mô phỏng, Công thức toán, Câu hỏi trắc nghiệm')).toBeTruthy();
    expect(detail).toHaveBeenCalledWith('p');
  });

  it('explains a clip that has no STEM brief', async () => {
    vi.spyOn(scriptService, 'getStemTarget').mockResolvedValue({ versionId: 'v1', scriptRevision: 1, workspaceId: 'w', versionNo: 1 });
    vi.spyOn(scriptService, 'getStemBrief').mockResolvedValue(view({ brief: null }));
    const { unmount } = render(<StemProfilePanel script={script} />);
    expect(await screen.findByText(/chưa khác một video thông thường/)).toBeTruthy();
    unmount();
    render(<StemProfilePanel script={{ ...script, curriculumCode: 'KHTN8.49.8' }} />);
    expect(await screen.findByText(/đã gắn yêu cầu cần đạt/)).toBeTruthy();
    expect(screen.queryByText(/chưa khác một video thông thường/)).toBeNull();
  });

  it('reports a failed read without breaking the page', async () => {
    vi.spyOn(scriptService, 'getStemTarget').mockRejectedValue(new Error('network'));
    render(<StemProfilePanel script={script} />);
    expect(await screen.findByText('Chưa tải được hồ sơ STEM.')).toBeTruthy();
  });
});
