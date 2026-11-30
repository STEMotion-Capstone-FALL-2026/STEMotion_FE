const fallbackOptions = [
  'Phương án A: Khẳng định đúng',
  'Phương án B: Chưa chính xác',
  'Phương án C: Điều kiện chưa đủ',
  'Phương án D: Cả A và B',
];

export function quizOptions(options?: string[]): readonly string[] {
  return Array.isArray(options) && options.length ? options : fallbackOptions;
}
