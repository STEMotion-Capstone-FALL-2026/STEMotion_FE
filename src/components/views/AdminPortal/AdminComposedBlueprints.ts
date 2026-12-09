import type { ComposedBlock, ComposedFrame, FlatAmbience, SceneData } from '../../../types/stem';
import { createScene } from '../../../lib/createScene';

export interface AdminComposedBlueprint {
  id: string;
  label: string;
  badge: string;
  hint: string;
  frame: ComposedFrame;
  ambience: FlatAmbience;
  blocks: ComposedBlock[];
}

/**
 * 6 distinct structural blueprints for Admin's `COMPOSED` Template Builder.
 * Each blueprint produces a genuinely different visual skeleton (2x2 quad grid,
 * sidebar formula+counter+guide, 3-column lab dashboard, split icon+quiz,
 * cause-effect arrow cascade, or giant kinetic metric poster) that Admin can
 * then freely drag, resize, recolor, and edit in Canva Mode.
 */
export const ADMIN_COMPOSED_BLUEPRINTS: AdminComposedBlueprint[] = [
  {
    id: 'mindmap-quad',
    label: 'Bản đồ 4 Góc (Grid 2×2)',
    badge: '4 Ô + Mũi tên',
    hint: 'Chia màn hình thành 4 góc kiến thức độc lập kèm mũi tên liên kết',
    frame: 'grid',
    ambience: 'space',
    blocks: [
      {
        id: 'b-tl',
        kind: 'icon',
        slot: 'tl',
        icon: { name: 'atom', label: '1. Cấu trúc Vi mô' },
        text: 'Hạt nhân & lớp vỏ electron',
        motion: 'pop',
      },
      {
        id: 'b-tr',
        kind: 'formula',
        slot: 'tr',
        latex: 'E = h \\cdot f = \\frac{h \\cdot c}{\\lambda}',
        text: '2. Biểu thức Lượng tử',
        motion: 'draw',
      },
      {
        id: 'b-bl',
        kind: 'list',
        slot: 'bl',
        text: '3. Điều kiện Thực nghiệm',
        items: ['Nguồn kích thích chuẩn', 'Môi trường chân không', 'Cảm biến quang phổ'],
        motion: 'rise',
      },
      {
        id: 'b-br',
        kind: 'number',
        slot: 'br',
        value: 300000,
        unit: 'km/s',
        text: '4. Tốc độ lan truyền',
        motion: 'count',
      },
      {
        id: 'b-arr-1',
        kind: 'arrow',
        from: 'b-tl',
        to: 'b-tr',
        text: 'Mô hình hóa',
        motion: 'draw',
      },
    ],
  },
  {
    id: 'formula-spotlight',
    label: 'Bảng Công thức + Số Đếm + Trợ giảng',
    badge: 'Sidebar',
    hint: 'Khung công thức trọng tâm bên trái, chỉ số nhảy đếm và nhân vật dẫn bài bên phải',
    frame: 'sidebar',
    ambience: 'lab',
    blocks: [
      {
        id: 'b-top',
        kind: 'title',
        slot: 'top',
        text: 'Định luật Bảo toàn & Chuyển hóa Năng lượng',
        motion: 'rise',
      },
      {
        id: 'b-main',
        kind: 'formula',
        slot: 'main',
        latex: 'W = W_\\text{đ} + W_t = \\frac{1}{2}mv^2 + mgh = \\text{const}',
        text: 'Cơ năng toàn phần trong hệ kín không ma sát',
        motion: 'draw',
      },
      {
        id: 'b-side',
        kind: 'number',
        slot: 'side',
        value: 9.81,
        unit: 'm/s²',
        text: 'Gia tốc trọng trường g',
        motion: 'count',
        tone: 'accent',
      },
      {
        id: 'b-bottom',
        kind: 'guide',
        slot: 'bottom',
        pose: 'point',
        text: 'Khi độ cao giảm thì thế năng chuyển hóa trực tiếp thành động năng!',
        motion: 'slide',
      },
      {
        id: 'b-hl',
        kind: 'highlight',
        to: 'b-main',
        motion: 'draw',
        tone: 'accent',
      },
    ],
  },
  {
    id: 'experiment-dashboard',
    label: 'Dashboard Thí nghiệm 3 Cột',
    badge: '3 Cột ngang',
    hint: 'Mẫu thử bên trái ➔ Biểu đồ số liệu ở giữa ➔ Nhận xét kết luận bên phải',
    frame: 'thirds',
    ambience: 'ocean',
    blocks: [
      {
        id: 'b-head',
        kind: 'title',
        slot: 'top',
        text: 'Khảo sát Thực nghiệm & Phân tích Dữ liệu',
        motion: 'rise',
      },
      {
        id: 'b-left',
        kind: 'icon',
        slot: 'left',
        icon: { name: 'flask', label: 'Thiết lập Mẫu thử' },
        text: 'Đo ở 3 mức nồng độ khác nhau',
        motion: 'pop',
      },
      {
        id: 'b-mid',
        kind: 'chart',
        slot: 'middle',
        unit: 'mL khí',
        points: [
          { label: 'Mẫu A', value: 15 },
          { label: 'Mẫu B', value: 32 },
          { label: 'Mẫu C', value: 48 },
        ],
        motion: 'draw',
      },
      {
        id: 'b-right',
        kind: 'list',
        slot: 'right',
        text: 'Nhận xét Sư phạm',
        items: ['Tốc độ tăng tuyến tính', 'Mẫu C đạt hiệu suất tối ưu', 'Sai số thực nghiệm < 2%'],
        motion: 'slide',
        tone: 'good',
      },
    ],
  },
  {
    id: 'quiz-interactive',
    label: 'Minh họa Trực quan + Câu hỏi Nhanh',
    badge: 'Split 2 Cột',
    hint: 'Bên trái là mô hình trực quan gợi mở, bên phải là câu hỏi kiểm tra tức thì',
    frame: 'split',
    ambience: 'cell',
    blocks: [
      {
        id: 'b-left-ic',
        kind: 'icons',
        slot: 'left',
        icons: [
          { name: 'sun', label: 'Quang năng' },
          { name: 'leaf', label: 'Lục lạp' },
          { name: 'oxygen', label: 'Khí O₂' },
        ],
        text: 'Chuỗi chuyển hóa Quang hợp',
        motion: 'pop',
      },
      {
        id: 'b-right-q',
        kind: 'choice',
        slot: 'right',
        question: 'Bào quan nào thực hiện chuyển hóa quang năng thành hóa năng ở thực vật?',
        options: ['Ti thể', 'Lục lạp (Chloroplast)', 'Bộ máy Golgi'],
        answer: 1,
        motion: 'rise',
      },
    ],
  },
  {
    id: 'step-cascade',
    label: 'Sơ đồ Nhân – Quả Tự do (Canvas Tự định vị)',
    badge: 'Tọa độ tự do',
    hint: 'Bố cục bậc thang chéo từ góc trên-trái xuống dưới-phải kèm mũi tên nối',
    frame: 'center',
    ambience: 'lab',
    blocks: [
      {
        id: 'b-step1',
        kind: 'text',
        text: '1. VẤN ĐỀ THỰC TIỄN: Nhiệt độ nhà kính tăng cao vào buổi trưa gây héo cây.',
        motion: 'pop',
        tone: 'bad',
        x: 90,
        y: 110,
        w: 540,
        h: 230,
      },
      {
        id: 'b-step2',
        kind: 'formula',
        latex: 'T > 35^\\circ\\text{C} \\Rightarrow \\text{Relay} = \\text{ON}',
        text: '2. THUẬT TOÁN CẢM BIẾN ĐIỀU KHIỂN',
        motion: 'draw',
        tone: 'accent',
        x: 690,
        y: 390,
        w: 560,
        h: 250,
      },
      {
        id: 'b-step3',
        kind: 'list',
        text: '3. GIẢI PHÁP KỸ THUẬT STEM',
        items: ['Tự động bật quạt thông gió', 'Phun sương làm mát tức thời'],
        motion: 'rise',
        tone: 'good',
        x: 1290,
        y: 680,
        w: 540,
        h: 260,
      },
      {
        id: 'b-arr-a',
        kind: 'arrow',
        from: 'b-step1',
        to: 'b-step2',
        text: 'Đo & Xử lý',
        motion: 'draw',
      },
      {
        id: 'b-arr-b',
        kind: 'arrow',
        from: 'b-step2',
        to: 'b-step3',
        text: 'Kích hoạt',
        motion: 'draw',
      },
    ],
  },
  {
    id: 'hero-metric',
    label: 'Poster Chỉ Số Khoa Học Ấn Tượng',
    badge: 'Tâm điểm số lớn',
    hint: 'Mở màn hoặc nhấn mạnh một hằng số / kỷ lục khoa học cực lớn ở trung tâm',
    frame: 'center',
    ambience: 'lilac',
    blocks: [
      {
        id: 'b-t',
        kind: 'title',
        slot: 'top',
        text: 'Con Số Khoa Học Đáng Kinh Ngạc',
        motion: 'rise',
      },
      {
        id: 'b-num',
        kind: 'number',
        slot: 'main',
        value: 86400,
        unit: 'giây / ngày',
        text: 'Chu kỳ tự quay quanh trục của Trái Đất',
        motion: 'count',
        emphasis: 'pulse',
        tone: 'accent',
      },
      {
        id: 'b-bot',
        kind: 'text',
        slot: 'bottom',
        text: 'Ứng dụng trong đồng bộ vệ tinh định vị GPS và lịch thiên văn chính xác.',
        motion: 'rise',
      },
    ],
  },
];

/**
 * Extracts only the customizable defaultProps diff between a baseline `createScene`
 * output and an updated preview `SceneData` after interactive Canva drag/drop or
 * block editing, keeping `slots.defaultProps` compact and clean.
 */
export function extractDefaultPropsFromScene(
  updatedScene: SceneData,
  existingDefaultProps: Record<string, unknown>
): Record<string, unknown> {
  const baseline = createScene(
    {
      id: 'preview-script',
      title: '',
      subject: 'Physics',
      gradeLevel: 'Lớp 8',
      scriptStatus: 'DRAFT',
      scenes: [],
    },
    updatedScene.type
  ) as unknown as Record<string, unknown>;

  const rawUpdated = updatedScene as unknown as Record<string, unknown>;
  const IGNORED_KEYS = new Set([
    'id',
    'type',
    'motionVersion',
    'visualThemePreset',
    'narrationAudioUrl',
    'captionWords',
  ]);

  const result: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawUpdated)) {
    if (IGNORED_KEYS.has(key) || val === undefined) continue;
    const wasInExisting = Object.prototype.hasOwnProperty.call(existingDefaultProps, key);
    const baseVal = baseline[key];
    if (wasInExisting || JSON.stringify(val) !== JSON.stringify(baseVal)) {
      // Skip empty componentLayouts / extraBlocks arrays when completely cleared
      if (
        key === 'componentLayouts' &&
        val &&
        typeof val === 'object' &&
        Object.keys(val as Record<string, unknown>).length === 0
      ) {
        continue;
      }
      if (key === 'extraBlocks' && Array.isArray(val) && val.length === 0) {
        continue;
      }
      result[key] = val;
    }
  }

  return result;
}
