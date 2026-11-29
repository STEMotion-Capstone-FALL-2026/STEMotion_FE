import type { SceneData } from '../../../types/stem';

export const getContextualTemplateSuggestion = (narration: string, currentType: SceneData['type']) => {
  if (!narration || narration.trim().length < 8) return null;
  const lower = narration.toLowerCase();

  if (
    currentType !== 'MATH_FORMULA' &&
    /(công thức|đạo hàm|tích phân|hàm số|phương trình|toán học|vi phân|số mũ|logarit|biểu thức)/i.test(lower)
  ) {
    return {
      type: 'MATH_FORMULA' as const,
      title: 'Công Thức Toán Học (KaTeX)',
      keyword: 'công thức / phương trình',
      defaultProps: {
        latex: 'f(x) = \\int x \\, dx',
        steps: [{ label: 'Bước 1', latexSnippet: 'f(x)', explanation: 'Khai triển biểu thức' }],
      },
    };
  }

  if (
    currentType !== 'CHEMICAL_REACTION' &&
    /(phản ứng|hóa học|nguyên tử|phân tử|dung dịch|oxi hóa|axit|bazơ|kết tủa|chất tan|phương trình hóa)/i.test(lower)
  ) {
    return {
      type: 'CHEMICAL_REACTION' as const,
      title: 'Phản Ứng Hóa Học Thực Nghiệm',
      keyword: 'phản ứng / hóa học',
      defaultProps: {
        equation: '2H_2 + O_2 -> 2H_2O',
        reactants: ['H_2', 'O_2'],
        products: ['H_2O'],
        condition: 't°',
        observation: 'Phản ứng tỏa nhiều nhiệt',
      },
    };
  }

  if (
    currentType !== 'ALGORITHM_WALKTHROUGH' &&
    /(thuật toán|mã nguồn|lập trình|code|vòng lặp|mảng|tìm kiếm|nhị phân|sắp xếp|python|binary search)/i.test(lower)
  ) {
    return {
      type: 'ALGORITHM_WALKTHROUGH' as const,
      title: 'Mô Phỏng Thuật Toán Lập Trình',
      keyword: 'thuật toán / lập trình',
      defaultProps: {
        language: 'python',
        codeSnippet: 'def binary_search(arr, target):\n    low, high = 0, len(arr) - 1',
        steps: [{ line: 1, explanation: 'Khởi tạo con trỏ tìm kiếm' }],
      },
    };
  }

  if (
    currentType !== 'DATA_CHART' &&
    /(biểu đồ|thống kê|số liệu|tỷ lệ phần trăm|doanh thu|đo lường|tăng trưởng|cột mốc)/i.test(lower)
  ) {
    return {
      type: 'DATA_CHART' as const,
      title: 'Biểu Đồ Thống Kê Dữ Liệu',
      keyword: 'biểu đồ / thống kê',
      defaultProps: {
        chartType: 'bar',
        xAxisLabel: 'Trục hoành',
        yAxisLabel: 'Trục tung',
        dataPoints: [{ label: 'Nhóm A', value: 80 }, { label: 'Nhóm B', value: 45 }],
      },
    };
  }

  if (
    currentType !== 'COMPARISON_SPLIT' &&
    /(so sánh|đối chiếu|khác nhau|phân biệt|ưu điểm|nhược điểm|hai mặt)/i.test(lower)
  ) {
    return {
      type: 'COMPARISON_SPLIT' as const,
      title: 'So Sánh Đối Chiếu Hai Khái Niệm',
      keyword: 'so sánh / đối chiếu',
      defaultProps: {
        topicA: 'Khái niệm A',
        topicB: 'Khái niệm B',
        conclusion: 'Kết luận so sánh',
      },
    };
  }

  if (
    currentType !== 'PROCESS_TIMELINE' &&
    /(quy trình|tiến trình|chu trình|giai đoạn|bước 1|các bước|vòng đời)/i.test(lower)
  ) {
    return {
      type: 'PROCESS_TIMELINE' as const,
      title: 'Tiến Trình Chu Trình Khoa Học',
      keyword: 'quy trình / chu trình',
      defaultProps: {
        processTitle: 'Chu trình khoa học',
        stages: [{ name: 'Giai đoạn 1', desc: 'Bắt đầu' }, { name: 'Giai đoạn 2', desc: 'Phát triển' }],
      },
    };
  }

  return null;
};
