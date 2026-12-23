import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CurriculumOutcome, curriculumService, lessonTopic } from '../../services/curriculumService';
import { CurriculumPicker } from './CurriculumPicker';
import { HEAT_OUTCOME } from './curriculumTestKit';

const grade4: CurriculumOutcome = { ...HEAT_OUTCOME, code: 'KH4.11.2', programme: 'Khoa học', grade: 4, page: 11, text: 'Nêu được vật dẫn nhiệt tốt, vật dẫn nhiệt kém.' };

const Host = ({ initial = '' }: { initial?: string }) => {
  const [query, setQuery] = useState(initial);
  const [value, setValue] = useState<CurriculumOutcome | null>(null);
  return <CurriculumPicker value={value} onChange={setValue} query={query} onQueryChange={setQuery} />;
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('choosing the curriculum requirement', () => {
  it('groups knowledge taught in several grades, and shows the chosen text with its source', async () => {
    const search = vi.spyOn(curriculumService, 'search').mockResolvedValue({ total: 2, outcomes: [grade4, HEAT_OUTCOME] });
    render(<Host />);
    fireEvent.change(screen.getByLabelText('Kiến thức cần dạy'), { target: { value: 'dẫn' } });
    fireEvent.change(screen.getByLabelText('Kiến thức cần dạy'), { target: { value: 'dẫn nhiệt' } });

    const results = await screen.findByRole('group', { name: 'Yêu cầu cần đạt tìm được' });
    expect(within(results).getByText('Khoa học · Lớp 4')).toBeTruthy();
    expect(within(results).getByText('Khoa học tự nhiên · Lớp 8')).toBeTruthy();
    // Every grade is named above the list, where scrolling cannot hide it; choosing one narrows the list.
    const grades = screen.getByRole('group', { name: 'Lớp có dạy kiến thức này' });
    fireEvent.click(within(grades).getByRole('button', { name: 'Khoa học tự nhiên · Lớp 8' }));
    expect(within(results).queryByText(grade4.text)).toBeNull();
    expect(search.mock.calls).toEqual([['dẫn nhiệt']]); // one search after the typing pause

    fireEvent.click(within(results).getByRole('button', { name: /Lấy được ví dụ/ }));
    const card = screen.getByRole('region', { name: 'Yêu cầu cần đạt' });
    expect(card.textContent).toContain(HEAT_OUTCOME.text);
    expect(card.textContent).toContain('Khoa học tự nhiên lớp 8');
    expect(card.textContent).toContain('trang 49');

    fireEvent.click(screen.getByRole('button', { name: 'Chọn lại' }));
    expect((screen.getByLabelText('Kiến thức cần dạy') as HTMLInputElement).value).toBe('dẫn nhiệt');
  });

  it('a product name finds nothing; the AI names knowledge, and picking one searches the programme', async () => {
    const search = vi.spyOn(curriculumService, 'search').mockImplementation(async (q) =>
      q === 'dẫn nhiệt' ? { total: 1, outcomes: [HEAT_OUTCOME] } : { total: 0, outcomes: [] });
    vi.spyOn(curriculumService, 'suggestKnowledge').mockResolvedValue([{ term: 'dẫn nhiệt', outcomes: 14 }]);
    render(<Host initial="Bình giữ nhiệt mini" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nhờ AI gợi ý kiến thức' }));
    fireEvent.click(await screen.findByRole('button', { name: 'dẫn nhiệt' }));
    expect(await screen.findByRole('button', { name: /Lấy được ví dụ/ })).toBeTruthy();
    expect(search).toHaveBeenLastCalledWith('dẫn nhiệt');
  });

  it('when the AI is off the writer can still type the knowledge', async () => {
    vi.spyOn(curriculumService, 'search').mockResolvedValue({ total: 0, outcomes: [] });
    vi.spyOn(curriculumService, 'suggestKnowledge').mockRejectedValue(new Error('AI off'));
    render(<Host initial="Bình giữ nhiệt mini" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nhờ AI gợi ý kiến thức' }));
    expect(await screen.findByText(/AI chưa gợi ý được/)).toBeTruthy();
    expect(screen.getByLabelText('Kiến thức cần dạy').hasAttribute('disabled')).toBe(false);
  });

  it('ignores an answer that arrives after the writer typed something else', async () => {
    let late!: (r: any) => void;
    vi.spyOn(curriculumService, 'search').mockImplementation((q) =>
      q === 'dẫn điện' ? new Promise((done) => { late = done; }) : Promise.resolve({ total: 1, outcomes: [HEAT_OUTCOME] }));
    render(<Host initial="dẫn điện" />);
    await waitFor(() => expect(late).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Kiến thức cần dạy'), { target: { value: 'dẫn nhiệt' } });
    late({ total: 1, outcomes: [grade4] });
    expect(await screen.findByRole('button', { name: /Lấy được ví dụ/ })).toBeTruthy();
    expect(screen.queryByText(grade4.text)).toBeNull();
  });

  it('gives the AI the title and the requirement, within what it accepts', () => {
    expect(lessonTopic('Bình giữ nhiệt mini', HEAT_OUTCOME)).toBe(
      `Bình giữ nhiệt mini. Yêu cầu cần đạt phải dạy (Khoa học tự nhiên lớp 8): ${HEAT_OUTCOME.text}`);
    expect(lessonTopic('A', { ...HEAT_OUTCOME, text: 'x'.repeat(2000) })).toHaveLength(1000);
  });
});
