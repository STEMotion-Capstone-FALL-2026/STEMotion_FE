import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { CurriculumOutcome, curriculumService } from '../../services/curriculumService';

/** Test-only: one real requirement, and the clicks a writer makes to choose it. */
export const HEAT_OUTCOME: CurriculumOutcome = {
  code: 'KHTN8.49.8',
  programme: 'Khoa học tự nhiên',
  subject: 'Physics',
  grade: 8,
  page: 49,
  section: 'Nhiệt',
  topic: 'Dẫn nhiệt, đối lưu, bức xạ nhiệt',
  text: 'Lấy được ví dụ về hiện tượng dẫn nhiệt, đối lưu, bức xạ nhiệt và mô tả sơ lược được sự truyền năng lượng trong mỗi hiện tượng đó.',
  citation: 'Thông tư 32/2018/TT-BGDĐT, chương trình môn Khoa học tự nhiên, trang 49',
};

export async function pickHeatOutcome() {
  vi.spyOn(curriculumService, 'search').mockResolvedValue({ total: 1, outcomes: [HEAT_OUTCOME] });
  fireEvent.change(screen.getByLabelText('Kiến thức cần dạy'), { target: { value: 'dẫn nhiệt' } });
  fireEvent.click(await screen.findByRole('button', { name: /Lấy được ví dụ về hiện tượng dẫn nhiệt/ }));
}
