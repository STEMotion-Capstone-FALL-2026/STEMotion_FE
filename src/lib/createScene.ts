import type { SceneData, SceneType, STEMScript } from '../types/stem';

export function createScene(currentScript: STEMScript, type: SceneType): SceneData {
  const sceneNum = currentScript.scenes.length + 1;
  const common = { id: `scene_${Date.now()}`, motionVersion: 1 as const };

  if (type === 'MATH_FORMULA') {
    return {
      ...common,
      type: 'MATH_FORMULA',
      title: `Scene ${sceneNum}: Công thức mở rộng`,
      latex: 'y = a x^2 + b x + c',
      narration: 'Chúng ta khảo sát tọa độ đỉnh và trục đối xứng của hàm số bậc hai.',
      durationInFrames: 150,
      steps: [
        { label: 'Tọa độ đỉnh I', latexSnippet: 'I\\left(-\\frac{b}{2a}, -\\frac{\\Delta}{4a}\\right)', explanation: 'Điểm cực trị của đồ thị parabol' },
      ],
    };
  }

  if (type === 'CHEMICAL_REACTION') {
    return {
      ...common,
      type: 'CHEMICAL_REACTION',
      title: `Scene ${sceneNum}: Phản ứng hóa học thực nghiệm`,
      equation: 'Fe + 2HCl \\rightarrow FeCl_2 + H_2\\uparrow',
      reactants: 'Sắt kim loại (Fe) + Axit Clohidric (HCl)',
      products: 'Sắt(II) Clorua (FeCl2) + Khí Hydro (H2)',
      condition: 'Nhiệt độ phòng, không cần xúc tác',
      observation: 'Kim loại sắt tan dần, sủi nhiều bọt khí không màu thoát ra khỏi dung dịch.',
      flaskColor: '#0ea5e9',
      narration: 'Cho đinh sắt vào ống nghiệm chứa dung dịch axit clohidric, ta thấy có bọt khí hiđro thoát ra mãnh liệt.',
      durationInFrames: 180,
    };
  }

  if (type === 'COMPARISON_SPLIT') {
    return {
      ...common,
      type: 'COMPARISON_SPLIT',
      title: `Scene ${sceneNum}: So sánh đối chiếu hai khái niệm`,
      topicA: {
        title: 'Khái Niệm A (DC)',
        badge: 'Mô Hình 1',
        points: ['Chuyển dời một chiều ổn định', 'Điện áp cố định theo thời gian', 'Phù hợp vi mạch và pin sạc'],
        color: '#3b82f6',
      },
      topicB: {
        title: 'Khái Niệm B (AC)',
        badge: 'Mô Hình 2',
        points: ['Biến thiên điều hòa chu kỳ', 'Dễ dàng thay đổi điện áp', 'Truyền tải xa hiệu suất cao'],
        color: '#f59e0b',
      },
      conclusion: 'Cả hai mô hình bổ trợ cho nhau tùy thuộc vào bài toán kỹ thuật thực tế.',
      narration: 'Chúng ta cùng phân tích và đối chiếu các đặc tính trọng tâm giữa hai hiện tượng.',
      durationInFrames: 180,
    };
  }

  if (type === 'PROCESS_TIMELINE') {
    return {
      ...common,
      type: 'PROCESS_TIMELINE',
      title: `Scene ${sceneNum}: Tiến trình chu trình khoa học`,
      processTitle: 'Chu Trình Tiến Trình Các Giai Đoạn (4 Pha)',
      stages: [
        { stageNumber: 1, title: 'Khởi đầu (Pha 1)', description: 'Tích lũy năng lượng và chuẩn bị vật chất', badge: 'Giai Đoạn 1' },
        { stageNumber: 2, title: 'Chuyển hóa (Pha 2)', description: 'Biến đổi cấu trúc và hoạt hóa phân tử', badge: 'Giai Đoạn 2' },
        { stageNumber: 3, title: 'Phân ly (Pha 3)', description: 'Tách chiết và giải phóng năng lượng', badge: 'Giai Đoạn 3' },
        { stageNumber: 4, title: 'Hoàn tất (Pha 4)', description: 'Tạo sản phẩm bền vững và lập lại chu trình', badge: 'Giai Đoạn 4' },
      ],
      narration: 'Tiến trình này diễn ra liên tục theo các giai đoạn được kiểm soát nghiêm ngặt.',
      durationInFrames: 180,
    };
  }

  if (type === 'GEOMETRY_SPACE') {
    return {
      ...common,
      type: 'GEOMETRY_SPACE',
      title: `Scene ${sceneNum}: Hình học trực quan & định lý`,
      shapeType: 'pythagoras_triangle',
      theoremName: 'Định Lý Pytago Trong Tam Giác Vuông',
      formulaLatex: 'a^2 + b^2 = c^2',
      dimensions: { a: 3, b: 4, c: 5 },
      explanation: 'Diện tích hai hình vuông trên hai cạnh góc vuông bù đúng bằng diện tích hình vuông cạnh huyền.',
      narration: 'Mô hình hình học trực quan giúp học sinh ghi nhớ bản chất diện tích của định lý Pytago.',
      durationInFrames: 180,
    };
  }

  if (type === 'COMPOSED') {
    // A starting point only: writers and producers add, remove and move blocks freely.
    return {
      ...common,
      type: 'COMPOSED',
      title: `Scene ${sceneNum}: Cảnh tự do`,
      frame: 'split',
      ambience: 'space',
      blocks: [
        { id: 'title', kind: 'title', slot: 'top', text: 'Tiêu đề của cảnh' },
        { id: 'idea', kind: 'text', slot: 'left', at: 'ý chính', text: 'Ý chính của cảnh' },
        { id: 'picture', kind: 'icon', slot: 'right', at: 'hình ảnh', icon: { name: 'lightbulb', label: 'Minh hoạ' } },
      ],
      narration: 'Đây là ý chính của cảnh, đi kèm một hình ảnh minh hoạ.',
      durationInFrames: 240,
    };
  }

  if (type === 'ILLUSTRATED_EXPLAINER') {
    return {
      ...common,
      type: 'ILLUSTRATED_EXPLAINER',
      title: `Scene ${sceneNum}: Minh họa phong cách flat explainer`,
      headline: 'Bên trong một nguyên tử',
      caption: 'Hạt nhân ở giữa, electron chuyển động xung quanh',
      ambience: 'space',
      layout: 'focus',
      icons: [
        { name: 'atom', label: 'Nguyên tử' },
        { name: 'lightning', label: 'Electron' },
        { name: 'sparkle', label: 'Năng lượng' },
      ],
      narration: 'Mọi vật chất quanh ta đều được tạo nên từ những nguyên tử nhỏ bé.',
      durationInFrames: 150,
    };
  }

  if (type === 'DIAGRAM_EXPLAINER') {
    return {
      ...common,
      type: 'DIAGRAM_EXPLAINER',
      title: `Scene ${sceneNum}: Sơ đồ giải thích cơ chế`,
      diagramTitle: 'Cấu Trúc Mô Hình Vật Lý',
      svgType: 'circuit',
      labels: [
        { name: 'Nguồn điện', description: 'Cung cấp năng lượng', xPercent: 20, yPercent: 40 },
        { name: 'Tải tiêu thụ', description: 'Biến đổi quang/nhiệt', xPercent: 80, yPercent: 60 },
      ],
      narration: 'Sơ đồ giúp chúng ta hình dung trực tiếp đường đi của các đại lượng vật lý.',
      durationInFrames: 180,
    };
  }

  if (type === 'ALGORITHM_WALKTHROUGH') {
    return {
      ...common,
      type: 'ALGORITHM_WALKTHROUGH',
      title: `Scene ${sceneNum}: Mô phỏng thuật toán lập trình`,
      language: 'python',
      codeSnippet: 'def binary_search(arr, target):\n    low, high = 0, len(arr) - 1\n    while low <= high:\n        mid = (low + high) // 2\n        if arr[mid] == target: return mid\n        elif arr[mid] < target: low = mid + 1\n        else: high = mid - 1\n    return -1',
      steps: [
        { lineHighlight: 2, variableState: 'low=0, high=9', note: 'Thiết lập phạm vi tìm kiếm ban đầu' },
        { lineHighlight: 4, variableState: 'mid=4, arr[mid]=15', note: 'So sánh phần tử chính giữa' },
      ],
      narration: 'Thuật toán tìm kiếm nhị phân giảm một nửa không gian tìm kiếm sau mỗi bước lặp.',
      durationInFrames: 180,
    };
  }

  if (type === 'DATA_CHART') {
    return {
      ...common,
      type: 'DATA_CHART',
      title: `Scene ${sceneNum}: Biểu đồ thống kê số liệu`,
      xAxisLabel: 'Thời gian t (s)',
      yAxisLabel: 'Vận tốc v (m/s)',
      durationInFrames: 150,
      chartType: 'bar',
      narration: 'Dữ liệu thực nghiệm biểu diễn sự biến thiên của vận tốc theo thời gian.',
      dataPoints: [
        { label: 't=1s', value: 3.5 },
        { label: 't=2s', value: 7.0 },
        { label: 't=3s', value: 10.5 },
        { label: 't=4s', value: 14.0 },
      ],
    };
  }

  if (type === 'STEM_QUIZ') {
    return {
      ...common,
      type: 'STEM_QUIZ',
      title: `Scene ${sceneNum}: Câu hỏi trắc nghiệm kiểm tra nhanh`,
      question: 'Biệt thức Delta của phương trình bậc 2 có công thức là gì?',
      options: ['Δ = b² - 4ac', 'Δ = b² + 4ac', 'Δ = 2b - 4ac', 'Δ = b - 4ac'],
      correctIndex: 0,
      hint: 'Nhớ lại định lý cơ bản.',
      explanation: 'Delta bằng b bình phương trừ 4 nhân a nhân c.',
      narration: 'Hãy chọn đáp án đúng trong 5 giây.',
      durationInFrames: 180,
    };
  }

  if (type === 'OUTRO') {
    return {
      ...common,
      type: 'OUTRO',
      title: `Scene ${sceneNum}: Tổng kết bài học & Bài tập LMS`,
      summaryPoints: [
        'Nắm vững bản chất quy luật và phương trình',
        'Biết vận dụng công thức vào bài toán thực tiễn',
        'Luyện tập các câu hỏi kiểm tra trên Canvas LMS',
      ],
      nextLessonSuggestion: 'Bài tiếp theo: Ứng dụng nâng cao trong kỹ thuật',
      instructorName: 'Đội Ngũ STEMotion',
      narration: 'Cảm ơn các em đã theo dõi bài giảng hôm nay. Hãy hoàn thành các bài tập củng cố trên LMS.',
      durationInFrames: 150,
    };
  } else {
    return {
      ...common,
      type: 'TITLE_HERO',
      title: `Scene ${sceneNum}: Phân cảnh kiến thức`,
      subtitle: 'Khái niệm STEM trọng tâm',
      subject: currentScript.subject,
      gradeLevel: currentScript.gradeLevel,
      badgeText: 'STEMotion 4.0',
      narration: 'Chào mừng các bạn đến với phần tiếp theo của bài học.',
      durationInFrames: 150,
    };
  }
}
