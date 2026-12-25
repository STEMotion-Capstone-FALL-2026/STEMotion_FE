import type { SceneType } from '../types/stem';

/**
 * Nhãn tiếng Việt ngắn gọn, tự nhiên cho toàn bộ 13 loại template phân cảnh STEMotion.
 * Dùng thống nhất cho badge kho mẫu, danh sách phân cảnh, thanh chọn nhanh và Inspector.
 */
export const SCENE_TYPE_LABELS: Record<SceneType, string> = {
  TITLE_HERO: 'Mở đầu bài học',
  ILLUSTRATED_EXPLAINER: 'Minh họa khái niệm',
  MATH_FORMULA: 'Công thức toán',
  GEOMETRY_SPACE: 'Hình học và tọa độ',
  CHEMICAL_REACTION: 'Phản ứng hóa học',
  PROCESS_TIMELINE: 'Quy trình, chu trình',
  DIAGRAM_EXPLAINER: 'Sơ đồ, mô phỏng',
  ALGORITHM_WALKTHROUGH: 'Thuật toán',
  DATA_CHART: 'Biểu đồ số liệu',
  COMPARISON_SPLIT: 'So sánh đối chiếu',
  STEM_QUIZ: 'Câu hỏi trắc nghiệm',
  COMPOSED: 'Tự lắp từ các khối',
  OUTRO: 'Tổng kết bài học',
};

/**
 * Trả về nhãn tiếng Việt dễ hiểu cho mã `SceneType` (ví dụ: `MATH_FORMULA` → `Công thức toán`).
 * Nếu gặp loại chưa được định nghĩa, giữ nguyên chuỗi gốc đã cắt khoảng trắng.
 */
export function getSceneTypeLabel(type?: string | null): string {
  if (!type) return '';
  const key = type.trim();
  if (key in SCENE_TYPE_LABELS) {
    return SCENE_TYPE_LABELS[key as SceneType];
  }
  return key;
}

/**
 * Chuẩn hóa tên hiển thị của template cho người dùng:
 * - Bỏ tiền tố mã kỹ thuật dạng `MATH_FORMULA — ...`, `OUTRO - ...` nếu trùng với mã SceneType.
 * - Nếu cả tên chỉ là mã kỹ thuật (vd: `STEM_QUIZ`), đổi sang nhãn tiếng Việt tương ứng.
 * - Giữ nguyên các tên tiếng Việt do Admin tự đặt (vd: `Hiện tượng Tán sắc Ánh sáng`).
 */
export function formatTemplateDisplayName(name?: string | null, sceneType?: string | null): string {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return getSceneTypeLabel(sceneType);
  }

  if (trimmed in SCENE_TYPE_LABELS) {
    return SCENE_TYPE_LABELS[trimmed as SceneType];
  }

  const match = trimmed.match(/^([A-Z][A-Z0-9_]+)\s*[—–\-:]\s*(.+)$/);
  if (match) {
    const [, prefix, rest] = match;
    const normalizedSceneType = (sceneType || '').trim().toUpperCase();
    const isKnownEnumPrefix =
      prefix in SCENE_TYPE_LABELS ||
      (normalizedSceneType.length > 0 && prefix === normalizedSceneType) ||
      prefix.includes('_');
    if (isKnownEnumPrefix && rest.trim()) {
      return rest.trim();
    }
  }

  return trimmed;
}
