import { SystemUserRole } from '../../../services';

export const SUBJECT_LABELS: Record<string, { label: string; pillar: string; badgeClass: string }> = {
  Physics: { label: 'Vật Lý', pillar: 'S — Science', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  Chemistry: { label: 'Hóa Học', pillar: 'S — Science', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  Biology: { label: 'Sinh Học', pillar: 'S — Science', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  ComputerScience: { label: 'Tin Học', pillar: 'T — Technology', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  Math: { label: 'Toán Học', pillar: 'M — Mathematics', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

export const ROLE_LABELS: Record<SystemUserRole, { label: string; badge: string }> = {
  ADMIN: { label: 'ADMIN (Quản trị)', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  USER: { label: 'USER (Người dùng)', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const SCENE_TYPE_OPTIONS = [
  {
    value: 'ILLUSTRATED_EXPLAINER',
    label: 'Minh họa Khái niệm & Trực quan (ILLUSTRATED_EXPLAINER)',
    category: 'Physics',
    theme: 'default',
    recommended: ['Physics', 'Biology'],
    defaultSchema: '{"sceneType":"ILLUSTRATED_EXPLAINER","stemPillar":"Science"}',
  },
  {
    value: 'MATH_FORMULA',
    label: 'Công thức & Phương trình Toán học (MATH_FORMULA)',
    category: 'Math',
    theme: 'academic',
    recommended: ['Math', 'Physics'],
    defaultSchema: '{"sceneType":"MATH_FORMULA","formula":"E = mc^2","stemPillar":"Mathematics"}',
  },
  {
    value: 'CHEMICAL_REACTION',
    label: 'Phương trình & Phản ứng Hóa học (CHEMICAL_REACTION)',
    category: 'Chemistry',
    theme: 'emerald',
    recommended: ['Chemistry', 'Biology'],
    defaultSchema: '{"sceneType":"CHEMICAL_REACTION","equation":"2H2 + O2 -> 2H2O","stemPillar":"Science"}',
  },
  {
    value: 'ALGORITHM_WALKTHROUGH',
    label: 'Thuật toán & Mã nguồn Tin học (ALGORITHM_WALKTHROUGH)',
    category: 'ComputerScience',
    theme: 'cyber',
    recommended: ['ComputerScience', 'Math'],
    defaultSchema: '{"sceneType":"ALGORITHM_WALKTHROUGH","language":"python","stemPillar":"Technology"}',
  },
  {
    value: 'DIAGRAM_EXPLAINER',
    label: 'Sơ đồ Quy trình & Cơ chế (DIAGRAM_EXPLAINER)',
    category: 'Biology',
    theme: 'emerald',
    recommended: ['Biology', 'Chemistry'],
    defaultSchema: '{"sceneType":"DIAGRAM_EXPLAINER","diagramType":"flowchart","stemPillar":"Science"}',
  },
  {
    value: 'DATA_CHART',
    label: 'Biểu đồ & Đồ thị Số liệu (DATA_CHART)',
    category: 'Math',
    theme: 'default',
    recommended: ['Math', 'Physics'],
    defaultSchema: '{"sceneType":"DATA_CHART","chartType":"line","stemPillar":"Mathematics"}',
  },
  {
    value: 'GEOMETRY_SPACE',
    label: 'Hình học Không gian 3D (GEOMETRY_SPACE)',
    category: 'Math',
    theme: 'academic',
    recommended: ['Math'],
    defaultSchema: '{"sceneType":"GEOMETRY_SPACE","shape":"cube","stemPillar":"Mathematics"}',
  },
  {
    value: 'TITLE_HERO',
    label: 'Phân cảnh Mở đầu Bài học (TITLE_HERO)',
    category: 'Physics',
    theme: 'default',
    recommended: ['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'],
    defaultSchema: '{"sceneType":"TITLE_HERO","stemPillar":"Science"}',
  },
  {
    value: 'OUTRO',
    label: 'Phân cảnh Tổng kết & Ghi nhớ (OUTRO)',
    category: 'Physics',
    theme: 'default',
    recommended: ['Math', 'Physics', 'Chemistry', 'Biology', 'ComputerScience'],
    defaultSchema: '{"sceneType":"OUTRO","stemPillar":"Science"}',
  },
];
