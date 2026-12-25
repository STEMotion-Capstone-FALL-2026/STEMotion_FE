import { SceneData } from '../types/stem';

export interface STEMTemplateCatalogItem {
  type: SceneData['type'];
  title: string;
  subject: string;
  category: 'ALL' | 'Math' | 'Physics' | 'Chemistry' | 'Biology' | 'ComputerScience';
  badge: string;
  duration: string;
  description: string;
  color: string;
  bgBadge: string;
}

export const STEM_TEMPLATES_CATALOG: STEMTemplateCatalogItem[] = [
  {
    type: 'TITLE_HERO',
    title: 'Mở đầu bài học',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Mở đầu',
    duration: '5 giây',
    description: 'Mở đầu bài giảng với hiệu ứng chữ xuất hiện sống động, cấp học, môn học và lời dẫn.',
    color: 'text-blue-600',
    bgBadge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    type: 'ILLUSTRATED_EXPLAINER',
    title: 'Minh họa hiện tượng',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Phong cách minh họa',
    duration: '5 giây',
    description: 'Biểu tượng STEM phát sáng trên nền chuyển động nhiều lớp (vũ trụ, tế bào, phòng thí nghiệm, đại dương), camera trôi chậm.',
    color: 'text-fuchsia-600',
    bgBadge: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  },
  {
    type: 'COMPOSED',
    title: 'Cảnh lắp ghép tự do',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Lắp ghép tự do',
    duration: '8 giây',
    description: 'Tự do ghép tối đa 12 khối (chữ, công thức, con số, icon, danh sách, trợ giảng) theo 5 kiểu khung chia vùng linh hoạt.',
    color: 'text-violet-600',
    bgBadge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    type: 'MATH_FORMULA',
    title: 'Khai triển công thức KaTeX',
    subject: 'Toán học',
    category: 'Math',
    badge: 'Toán 9-12',
    duration: '6 giây',
    description: 'Biểu diễn công thức toán học sắc nét từng bước, giải thích tham số và điều kiện.',
    color: 'text-indigo-600',
    bgBadge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    type: 'CHEMICAL_REACTION',
    title: 'Phản ứng và ống nghiệm hóa học',
    subject: 'Hóa học',
    category: 'Chemistry',
    badge: 'Hóa học 8-12',
    duration: '6 giây',
    description: 'Bình tam giác sủi bọt khí đổi màu, phương trình hóa học KaTeX và hiện tượng quan sát.',
    color: 'text-rose-600',
    bgBadge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    type: 'COMPARISON_SPLIT',
    title: 'So sánh đối chiếu chia đôi màn hình',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Phân tích 2 chiều',
    duration: '6 giây',
    description: 'Màn hình 2 cột đối chiếu trực quan 2 khái niệm (DC vs AC, Nhân sơ vs Nhân thực, BFS vs DFS).',
    color: 'text-amber-600',
    bgBadge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    type: 'PROCESS_TIMELINE',
    title: 'Tiến trình và chu trình sinh học',
    subject: 'Sinh học',
    category: 'Biology',
    badge: 'Sinh học và tế bào',
    duration: '6 giây',
    description: 'Quy trình theo dòng thời gian (nguyên phân, quang hợp) phát sáng theo từng giai đoạn.',
    color: 'text-emerald-600',
    bgBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    type: 'GEOMETRY_SPACE',
    title: 'Hình học trực quan và định lý',
    subject: 'Toán học',
    category: 'Math',
    badge: 'Hình học và định lý',
    duration: '6 giây',
    description: 'Mô hình hình học SVG (định lý Pytago diện tích 3 hình vuông, tam giác vuông).',
    color: 'text-cyan-600',
    bgBadge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  {
    type: 'DIAGRAM_EXPLAINER',
    title: 'Sơ đồ cơ chế và vật lí động',
    subject: 'Vật lí',
    category: 'Physics',
    badge: 'Vật lí 9-12',
    duration: '6 giây',
    description: 'Sơ đồ con lắc đơn, mô hình nguyên tử, mạch điện có ghim nhãn tương tác.',
    color: 'text-purple-600',
    bgBadge: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    type: 'DATA_CHART',
    title: 'Biểu đồ trực quan số liệu',
    subject: 'Vật lí / toán',
    category: 'Physics',
    badge: 'Thực nghiệm số liệu',
    duration: '5 giây',
    description: 'Biểu đồ cột/đường trực quan hóa mối tương quan số liệu thực nghiệm khoa học.',
    color: 'text-teal-600',
    bgBadge: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    type: 'ALGORITHM_WALKTHROUGH',
    title: 'Mô phỏng chạy code thuật toán',
    subject: 'Tin học',
    category: 'ComputerScience',
    badge: 'Tin học lập trình',
    duration: '6 giây',
    description: 'Chạy từng dòng code Python/C++, hiển thị trạng thái biến thiên bộ nhớ.',
    color: 'text-slate-800',
    bgBadge: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  {
    type: 'STEM_QUIZ',
    title: 'Câu hỏi trắc nghiệm kiểm tra nhanh',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Câu hỏi kiểm tra',
    duration: '6 giây',
    description: 'Hiển thị câu hỏi trắc nghiệm nhiều lựa chọn, đếm ngược thời gian, bật sáng đáp án đúng kèm lời giải thích.',
    color: 'text-rose-600',
    bgBadge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    type: 'OUTRO',
    title: 'Tổng kết bài học và bài tập LMS',
    subject: 'Đa môn STEM',
    category: 'ALL',
    badge: 'Tổng kết và về nhà',
    duration: '5 giây',
    description: 'Tóm lược các điểm chính của bài học, bài tập thực hành trên Canvas/Moodle.',
    color: 'text-sky-600',
    bgBadge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
];

/** Display name of a scene type from the catalog. */
export const getTemplateLabel = (type: SceneData['type']): string =>
  STEM_TEMPLATES_CATALOG.find((t) => t.type === type)?.title ?? type;
