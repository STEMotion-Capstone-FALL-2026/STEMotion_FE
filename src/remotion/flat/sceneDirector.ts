import type {
  BackdropPatternId,
  FlatAmbience,
  LegoComponentLayout,
  SceneArrivalSetting,
  SceneCameraSetting,
  SceneCaptionStyle,
  SceneData,
  SceneDirectorConfig,
  SceneFocusMode,
  SceneMascotMode,
  SceneSoundMode,
  SceneTransitionId,
  SceneType,
} from '../../types/stem';

/**
 * Reserved key inside `scene.componentLayouts` used to store scene-wide
 * presentation & director overrides.
 *
 * Architectural invariant (BR-ST13):
 * `componentLayouts` is classified as CONDITIONAL (Presentation-only) in
 * `StemFingerprint.java`, so editing layout variants, camera moves, backdrop
 * patterns, transitions, or caption styles NEVER mutates `semanticHash`
 * (`scriptFingerprint`) and works seamlessly with both local and deployed BE.
 */
export const SCENE_DIRECTOR_KEY = '__scene__';

export interface LayoutVariantOption {
  id: string;
  label: string;
  badge: string;
  hint: string;
}

export const LAYOUT_VARIANTS_BY_SCENE: Partial<Record<SceneType, LayoutVariantOption[]>> = {
  TITLE_HERO: [
    { id: 'centered', label: 'Căn giữa cổ điển', badge: 'Mặc định', hint: 'Khung Hero đặt giữa màn hình kèm hào quang' },
    { id: 'split-poster', label: 'Poster 2 cột', badge: '2 Cột', hint: 'Tiêu đề lớn căn trái + thẻ thông tin môn học bên phải' },
    { id: 'magazine-editorial', label: 'Bìa Tạp chí Khoa học', badge: 'Editorial', hint: 'Chữ lớn đặt lệch góc dưới kèm nhãn môn nổi bật' },
    { id: 'chalk-banner', label: 'Khung Bảng Lớp Học', badge: 'Sư phạm', hint: 'Đóng khung viền đôi trang trọng kiểu bảng chuyên đề' },
  ],
  MATH_FORMULA: [
    { id: 'top-down', label: 'Công thức trên – Bước dưới', badge: 'Mặc định', hint: 'Hộp công thức chính ở trên, các bước dàn ngang ở dưới' },
    { id: 'sidebar-derivation', label: 'Bảng biến đổi 2 cột', badge: '2 Cột', hint: 'Ghim công thức gốc bên trái, các bước suy ra xếp dọc bên phải' },
    { id: 'spotlight-focus', label: 'Tập trung từng bước', badge: 'Spotlight', hint: 'Tự động làm nổi bật từng bước giải theo tiến độ thời gian cảnh' },
    { id: 'compact-proof', label: 'Trang vở chứng minh', badge: 'Liền mạch', hint: 'Trình bày các dòng biến đổi liên tiếp trong một trang giải thống nhất' },
  ],
  COMPARISON_SPLIT: [
    { id: 'versus-cards', label: '2 Thẻ đối xứng VS', badge: 'Mặc định', hint: 'Hai cột Trái – Phải đối lập qua huy hiệu VS' },
    { id: 'criteria-rows', label: 'Bảng hàng ngang song song', badge: 'Theo dòng', hint: 'Đối chiếu trực tiếp từng cặp ý tương ứng theo hàng ngang' },
    { id: 'stacked-before-after', label: 'Trước ➔ Sau chuyển hóa', badge: '2 Tầng', hint: 'Xếp tầng Trên ➔ Dưới phù hợp so sánh trước và sau thí nghiệm' },
  ],
  PROCESS_TIMELINE: [
    { id: 'horizontal-pipeline', label: 'Thanh tiến trình ngang', badge: 'Mặc định', hint: 'Đường dẫn ngang nối các thẻ giai đoạn' },
    { id: 'vertical-roadmap', label: 'Lộ trình trục dọc', badge: 'Roadmap', hint: 'Trục thời gian dọc rõ ràng cho các bước dài nhiều chữ' },
    { id: 'circular-cycle', label: 'Vòng chu trình khép kín', badge: 'Chu trình', hint: 'Xếp quanh tâm vòng tuần hoàn (hợp quy trình thiết kế kỹ thuật STEM / Sinh học)' },
  ],
  STEM_QUIZ: [
    { id: 'classic-2col', label: 'Trắc nghiệm 2 cột chuẩn', badge: 'Mặc định', hint: 'Câu hỏi phía trên và lưới đáp án 2 cột' },
    { id: 'kahoot-tiles', label: '4 Ô màu Tương tác', badge: 'Gamified', hint: 'Các ô đáp án phủ 4 mảng màu nổi bật cuốn hút học sinh' },
    { id: 'split-challenge', label: 'Cột Hỏi – Cột Đáp', badge: 'Chia đôi', hint: 'Câu hỏi & đồng hồ bên trái, danh sách phương án xếp dọc bên phải' },
  ],
  DATA_CHART: [
    { id: 'classic-chart', label: 'Biểu đồ trung tâm', badge: 'Mặc định', hint: 'Khung biểu đồ lớn đặt chính giữa' },
    { id: 'horizontal-bars', label: 'Thanh ngang xếp hạng', badge: 'Thanh ngang', hint: 'Biểu đồ thanh ngang dễ đọc khi tên mẫu thử dài' },
    { id: 'chart-with-summary', label: 'Biểu đồ + Thẻ Thống kê', badge: 'Phân tích', hint: 'Biểu đồ bên trái kèm cột tự tính Cao nhất, Thấp nhất, Trung bình' },
  ],
  CHEMICAL_REACTION: [
    { id: 'lab-split', label: 'Bình trái – Phương trình phải', badge: 'Mặc định', hint: 'Bình phản ứng bên trái, phương trình & hiện tượng bên phải' },
    { id: 'equation-hero', label: 'Phương trình lớn trên cùng', badge: '3 Khối dưới', hint: 'Phương trình nổi bật phía trên; Chất tham gia ➔ Bình ➔ Sản phẩm ở dưới' },
  ],
  OUTRO: [
    { id: 'two-column', label: '2 Cột Tổng kết & Tiếp theo', badge: 'Mặc định', hint: 'Điểm ghi nhớ bên trái, gợi ý bài kế tiếp bên phải' },
    { id: 'centered-checklist', label: 'Checklist trọng tâm giữa', badge: 'Tập trung', hint: 'Bảng tổng kết lớn ở trung tâm kèm dải banner bài tiếp theo phía dưới' },
  ],
  DIAGRAM_EXPLAINER: [
    { id: 'diagram-left', label: 'Sơ đồ trái – Chú thích phải', badge: 'Mặc định', hint: 'Hình minh họa bên trái, danh sách nhãn giải thích bên phải' },
    { id: 'diagram-right', label: 'Chú thích trái – Sơ đồ phải', badge: 'Đảo cột', hint: 'Đưa danh sách giải thích sang trái, hình sơ đồ sang phải' },
  ],
  GEOMETRY_SPACE: [
    { id: 'shape-left', label: 'Hình học trái – Công thức phải', badge: 'Mặc định', hint: 'Khung vẽ hình bên trái, định lý và kích thước bên phải' },
    { id: 'shape-right', label: 'Công thức trái – Hình học phải', badge: 'Đảo cột', hint: 'Định lý bên trái, khung mô phỏng hình học bên phải' },
  ],
};

export const AMBIENCE_OPTIONS: { id: '' | FlatAmbience; label: string }[] = [
  { id: '', label: '✨ Tự động theo mẫu cảnh' },
  { id: 'lab', label: '🧪 Phòng thí nghiệm (Lab)' },
  { id: 'space', label: '🌌 Vũ trụ sâu (Space)' },
  { id: 'ocean', label: '🌊 Đại dương xanh (Ocean)' },
  { id: 'cell', label: '🧬 Sinh học / Tế bào (Cell)' },
  { id: 'sky', label: '☁️ Nền sáng Xanh Pastel (Sky)' },
  { id: 'lilac', label: '🌸 Nền sáng Tím Pastel (Lilac)' },
];

export const BACKDROP_PATTERN_OPTIONS: { id: BackdropPatternId; label: string }[] = [
  { id: 'none', label: 'Không họa tiết phụ' },
  { id: 'grid', label: '📐 Lưới Ô ly Toán học' },
  { id: 'dots', label: '⚬ Ma trận Chấm tọa độ' },
  { id: 'blueprint', label: '🛠️ Bản vẽ Kỹ thuật (Blueprint)' },
  { id: 'chalk', label: '🖍️ Bụi phấn Bảng lớp' },
  { id: 'ruled', label: '📓 Dòng kẻ Vở ghi chép' },
];

export const CAMERA_OVERRIDE_OPTIONS: { id: SceneCameraSetting; label: string }[] = [
  { id: 'auto', label: '🎥 Tự động (Mặc định)' },
  { id: 'static', label: '🔒 Khóa tĩnh (Đứng yên 100%)' },
  { id: 'push-left', label: '↖️ Phóng nhẹ & Lia trái' },
  { id: 'push-right', label: '↗️ Phóng nhẹ & Lia phải' },
  { id: 'pull-back', label: '🔍 Thu góc rộng ra (Pull back)' },
  { id: 'rise', label: '⬆️ Nâng máy hướng lên (Rise)' },
];

export const TRANSITION_IN_OPTIONS: { id: SceneTransitionId; label: string }[] = [
  { id: 'none', label: 'Mặc định theo Theme' },
  { id: 'fade', label: '🌫️ Mờ dần êm ái (Crossfade)' },
  { id: 'slide-left', label: '➡️ Trượt ngang vào khung' },
  { id: 'slide-up', label: '⬆️ Trồi từ dưới lên' },
  { id: 'zoom', label: '🎯 Phóng mở từ tâm (Zoom)' },
  { id: 'wipe', label: '🎬 Quét màn ngang (Wipe)' },
];

export const CAPTION_STYLE_OPTIONS: { id: SceneCaptionStyle; label: string }[] = [
  { id: 'default', label: '💬 Phụ đề chuẩn (Mặc định)' },
  { id: 'karaoke-pill', label: '🎤 Karaoke Viên thuốc Nổi bật' },
  { id: 'cinema-bar', label: '🎞️ Dải phụ đề Điện ảnh' },
  { id: 'top-banner', label: '⬆️ Đưa phụ đề lên đỉnh màn hình' },
  { id: 'hidden', label: '🚫 Ẩn phụ đề ở cảnh này' },
];

export const SOUND_MODE_OPTIONS: { id: SceneSoundMode; label: string }[] = [
  { id: 'auto', label: '🎵 Nhạc nền + Hiệu ứng SFX (Auto-Ducking)' },
  { id: 'sfx-only', label: '✨ Chỉ Hiệu ứng SFX chuyển động' },
  { id: 'bgm-only', label: '🎹 Chỉ Nhạc nền Ambient nhẹ' },
  { id: 'muted', label: '🔇 Tắt nhạc nền & SFX cảnh này' },
];

export const MASCOT_MODE_OPTIONS: { id: SceneMascotMode; label: string }[] = [
  { id: 'auto', label: '🤖 Trợ lý Robot STEM (Tự động thông minh)' },
  { id: 'corner', label: '📌 Luôn hiện Trợ lý Robot ở góc' },
  { id: 'hidden', label: '🚫 Ẩn Trợ lý Robot ở cảnh này' },
];

export const FOCUS_MODE_OPTIONS: { id: SceneFocusMode; label: string }[] = [
  { id: 'auto', label: '🔦 Bút dạ quang & Spotlight tự động' },
  { id: 'spotlight', label: '🎯 Tăng cường Zoom cận Spotlight' },
  { id: 'off', label: '🚫 Tắt hiệu ứng nhấn tiêu điểm' },
];

export function getDefaultLayoutVariant(type?: SceneType): string {
  if (!type) return 'default';
  const list = LAYOUT_VARIANTS_BY_SCENE[type];
  return list?.[0]?.id ?? 'default';
}

export function getSceneDirector(scene?: SceneData | null): SceneDirectorConfig {
  if (!scene) return {};
  const meta = scene.componentLayouts?.[SCENE_DIRECTOR_KEY] || {};
  const topVariant = (scene as unknown as { layoutVariant?: string }).layoutVariant;
  return {
    layoutVariant: meta.layoutVariant || topVariant,
    ambienceOverride: meta.ambienceOverride,
    backdropPattern: meta.backdropPattern,
    cameraOverride: meta.cameraOverride,
    arrivalOverride: meta.arrivalOverride,
    transitionIn: meta.transitionIn,
    captionStyle: meta.captionStyle,
    soundMode: meta.soundMode,
    mascotMode: meta.mascotMode,
    focusMode: meta.focusMode,
  };
}

export function resolveLayoutVariant(scene?: SceneData | null): string {
  if (!scene) return 'default';
  const dir = getSceneDirector(scene);
  const validList = LAYOUT_VARIANTS_BY_SCENE[scene.type];
  if (!validList || validList.length === 0) {
    return dir.layoutVariant || 'default';
  }
  if (dir.layoutVariant && validList.some((v) => v.id === dir.layoutVariant)) {
    return dir.layoutVariant;
  }
  return validList[0].id;
}

export function patchSceneDirector(
  scene: SceneData,
  patch: Partial<SceneDirectorConfig>
): SceneData {
  const existingLayouts = { ...(scene.componentLayouts || {}) };
  const currentMeta: LegoComponentLayout = { ...(existingLayouts[SCENE_DIRECTOR_KEY] || {}) };
  const defaultVariant = getDefaultLayoutVariant(scene.type);

  const nextMeta: LegoComponentLayout = { ...currentMeta, ...patch };

  // Clean up default/empty keys so unchanged scenes remain identical to original script
  if (!nextMeta.layoutVariant || nextMeta.layoutVariant === defaultVariant || nextMeta.layoutVariant === 'default') {
    delete nextMeta.layoutVariant;
  }
  if (!nextMeta.ambienceOverride) {
    delete nextMeta.ambienceOverride;
  }
  if (!nextMeta.backdropPattern || nextMeta.backdropPattern === 'none') {
    delete nextMeta.backdropPattern;
  }
  if (!nextMeta.cameraOverride || nextMeta.cameraOverride === 'auto') {
    delete nextMeta.cameraOverride;
  }
  if (!nextMeta.arrivalOverride || nextMeta.arrivalOverride === 'auto') {
    delete nextMeta.arrivalOverride;
  }
  if (!nextMeta.transitionIn || nextMeta.transitionIn === 'none') {
    delete nextMeta.transitionIn;
  }
  if (!nextMeta.captionStyle || nextMeta.captionStyle === 'default') {
    delete nextMeta.captionStyle;
  }
  if (!nextMeta.soundMode || nextMeta.soundMode === 'auto') {
    delete nextMeta.soundMode;
  }
  if (!nextMeta.mascotMode || nextMeta.mascotMode === 'auto') {
    delete nextMeta.mascotMode;
  }
  if (!nextMeta.focusMode || nextMeta.focusMode === 'auto') {
    delete nextMeta.focusMode;
  }

  if (Object.keys(nextMeta).length === 0) {
    delete existingLayouts[SCENE_DIRECTOR_KEY];
  } else {
    existingLayouts[SCENE_DIRECTOR_KEY] = nextMeta;
  }

  const nextScene: SceneData = { ...scene };
  if (Object.keys(existingLayouts).length === 0) {
    delete nextScene.componentLayouts;
  } else {
    nextScene.componentLayouts = existingLayouts;
  }
  return nextScene;
}
