export const LEGO_PRESETS = [
  { id: 'text', label: 'Thẻ ghi chú', description: 'Đoạn giải thích hoặc ghi chú bổ sung.' },
  { id: 'formula', label: 'Công thức', description: 'Công thức toán học hiển thị bằng LaTeX.' },
  { id: 'number', label: 'Con số', description: 'Số liệu nổi bật kèm đơn vị và chú thích.' },
  { id: 'icon', label: 'Icon STEM', description: 'Biểu tượng khoa học có nhãn.' },
  { id: 'list', label: 'Danh sách', description: 'Nhóm các ý chính của bài học.' },
  { id: 'guide', label: 'Trợ giảng', description: 'Nhân vật trợ giảng và lời nhắc.' },
] as const;
export type LegoPresetId = typeof LEGO_PRESETS[number]['id'];
