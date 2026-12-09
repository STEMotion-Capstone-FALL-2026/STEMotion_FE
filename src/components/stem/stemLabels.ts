// Vietnamese labels for the STEM codes the API returns. A value missing from a
// table shows as "Không rõ" so a new server code never reaches the reader raw.
import type { StemValidationFinding } from '../../types/stem';
import { translateKnownBackendMessage } from '../../lib/errorMessages';

export const UNKNOWN_LABEL = 'Không rõ';

const pick = (table: Record<string, string>, value?: string | null) =>
  (value != null && Object.prototype.hasOwnProperty.call(table, value) ? table[value] : UNKNOWN_LABEL);

const FRESHNESS: Record<string, string> = {
  CURRENT: 'Khớp nội dung đã duyệt',
  NEEDS_REVIEW: 'Nội dung đã đổi, cần duyệt lại',
};
const CLASSIFICATION: Record<string, string> = {
  CLASSIFIED: 'Đã phân loại thay đổi',
  UNKNOWN: 'Chưa phân loại thay đổi',
};
const INTEGRITY: Record<string, string> = {
  MATCH: 'Video khớp bản đã duyệt',
  MISMATCH: 'Video không khớp bản đã duyệt',
  UNKNOWN: 'Chưa có bản ghi đối chiếu video',
};
const ROUTE: Record<string, string> = {
  CURRENT: 'Xuất bản được',
  LEGACY_UNVERIFIED: 'Xuất bản được sau khi xác nhận nội dung chưa thẩm định',
  BLOCKED: 'Bị chặn xuất bản',
};
const REASON: Record<string, string> = {
  LEGACY_ACK_REQUIRED: 'Video được tạo trước khi có hồ sơ STEM; cần xác nhận trước khi xuất bản.',
  ARTIFACT_BINDING_MISMATCH: 'Video không khớp nội dung đã duyệt; cần kết xuất lại hoặc duyệt lại.',
};
const READINESS: Record<string, string> = {
  INCOMPLETE: 'Hồ sơ STEM chưa đủ',
  READY_FOR_REVIEW: 'Hồ sơ STEM sẵn sàng để duyệt',
  NEEDS_REVIEW: 'Hồ sơ STEM cần duyệt lại',
  LEGACY_UNMAPPED: 'Dự án cũ, chưa gắn hồ sơ STEM',
};
const MODE: Record<string, string> = { OFF: 'Tắt', ADVISORY: 'Gợi ý', STRICT: 'Bắt buộc' };
const SEVERITY: Record<string, string> = { ERROR: 'Lỗi', WARN: 'Cảnh báo', INFO: 'Thông tin' };
const CONTEXT: Record<string, string> = {
  IN_CLASS_SCREEN: 'Chiếu chung trong lớp',
  GROUP_PRACTICE: 'Thực hành nhóm',
};
const CHANNEL: Record<string, string> = { DEPARTMENT_LIBRARY: 'Kho học liệu tổ chuyên môn' };
const COMPONENT: Record<string, string> = {
  S: 'Khoa học (S)', T: 'Công nghệ (T)', E: 'Kỹ thuật (E)', M: 'Toán học (M)',
};
// Longest prefix first so "brief.steps.OPENING_PROBLEM" wins over "brief.steps".
const FIELD: [string, string][] = [
  ['brief.steps.OPENING_PROBLEM', 'Bước mở đầu (nêu vấn đề)'],
  ['brief.steps.CLOSING_SHARE_REFLECT', 'Bước kết thúc (chia sẻ, điều chỉnh)'],
  ['brief.context.primary', 'Bối cảnh sử dụng chính'],
  ['brief.context.secondary', 'Bối cảnh sử dụng phụ'],
  ['brief.policyVersionId', 'Chính sách STEM'],
  ['brief.contributions', 'Đóng góp S/T/E/M'],
  ['brief.objectives', 'Mục tiêu học tập'],
  ['brief.studentTasks', 'Nhiệm vụ của học sinh'],
  ['brief.steps', 'Các bước bài học'],
  ['brief.outcomeIds', 'Yêu cầu cần đạt'],
  ['brief.subjectKeys', 'Môn học'],
  ['brief.gradeKey', 'Lớp'],
  ['brief', 'Hồ sơ STEM'],
  ['evidence', 'Minh chứng'],
  ['criteria', 'Tiêu chí Rubric'],
  ['rubricVersionId', 'Rubric'],
];
const RULE: Record<string, string> = {
  'TECH-BRIEF': 'Chế độ Bắt buộc cần có hồ sơ STEM.',
  'TECH-CATALOG': 'Chưa chọn đủ cấp học, lớp hoặc yêu cầu cần đạt.',
  'TECH-PROVENANCE': 'Dữ liệu STEM là bản nháp, chưa được thẩm định khoa học.',
  'TECH-SCOPE': 'Chưa ghi đủ phạm vi clip và lưu ý an toàn.',
  'TECH-CONTEXT': 'Bối cảnh sử dụng chưa đủ hoặc bị trùng.',
  'TECH-CONTRIBUTION': 'Đóng góp S/T/E/M cần người duyệt xem xét.',
  'TECH-OBJECTIVE': 'Mục tiêu học tập chưa đủ (hành động của học sinh và minh chứng).',
  'TECH-POLICY': 'Chính sách STEM đã chọn không còn dùng được.',
  'TECH-LESSON-ORDER': 'Các bước bài học bị trùng, sai tên hoặc sai thứ tự.',
  'TECH-LESSON-STEPS': 'Các bước giữa của bài học (bước 2–5) chưa đủ.',
  'TECH-LESSON-CLOSING': 'Thiếu bước kết thúc hoặc chưa gắn với phân cảnh/hoạt động.',
  'TECH-LESSON-OPENING': 'Thiếu bước mở đầu hoặc chưa gắn với phân cảnh/hoạt động.',
  'TECH-TASK': 'Nhiệm vụ của học sinh chưa đủ.',
  'TECH-EVIDENCE': 'Minh chứng trỏ tới phân cảnh không còn trong kịch bản.',
};

export const freshnessLabel = (v?: string | null) => pick(FRESHNESS, v);
export const classificationLabel = (v?: string | null) => pick(CLASSIFICATION, v);
export const integrityLabel = (v?: string | null) => pick(INTEGRITY, v);
export const routeLabel = (v?: string | null) => pick(ROUTE, v);
export const reasonLabel = (v?: string | null) => pick(REASON, v);
export const readinessLabel = (v?: string | null) => pick(READINESS, v);
export const modeLabel = (v?: string | null) => pick(MODE, v);
export const severityLabel = (v?: string | null) => pick(SEVERITY, v);
export const contextLabel = (v?: string | null) => pick(CONTEXT, v);
export const channelLabel = (v?: string | null) => pick(CHANNEL, v);
export const componentLabel = (v?: string | null) => pick(COMPONENT, v);

export function fieldLabel(field?: string | null): string {
  if (!field) return UNKNOWN_LABEL;
  const plain = field.replace(/\[[^\]]*\]/g, '');
  const hit = FIELD.find(([prefix]) => plain === prefix || plain.startsWith(`${prefix}.`));
  return hit ? hit[1] : UNKNOWN_LABEL;
}

/** The finding as a sentence: the rule's Vietnamese text, or translated server message when the rule is new. */
export function findingMessage(finding: Pick<StemValidationFinding, 'ruleId' | 'message'>): string {
  if (RULE[finding.ruleId]) return RULE[finding.ruleId];
  if (isVietnameseText(finding.message)) return finding.message;
  return translateKnownBackendMessage(finding.message) ?? 'Mục này trong hồ sơ STEM chưa đầy đủ hoặc chưa hợp lệ.';
}

export type StemBriefTab = 'OVERVIEW' | 'CONTEXT' | 'OBJECTIVES' | 'STEPS' | 'EVIDENCE';

export interface StemFindingTarget {
  tab: StemBriefTab;
  fieldName?: string;
  testId?: string;
}

/** Map a STEM validation finding to the exact sub-tab and field/section in StemBriefPanel. */
export function resolveFindingTarget(
  finding: Pick<StemValidationFinding, 'ruleId' | 'field'>
): StemFindingTarget {
  const rule = finding.ruleId || '';
  const field = finding.field || '';

  if (rule === 'TECH-LESSON-OPENING' || field.includes('OPENING_PROBLEM')) {
    return { tab: 'STEPS', testId: 'lesson-step-OPENING_PROBLEM' };
  }
  if (rule === 'TECH-LESSON-CLOSING' || field.includes('CLOSING_SHARE_REFLECT')) {
    return { tab: 'STEPS', testId: 'lesson-step-CLOSING_SHARE_REFLECT' };
  }
  if (rule === 'TECH-LESSON-ORDER' || rule === 'TECH-LESSON-STEPS' || field.startsWith('brief.steps')) {
    return { tab: 'STEPS', testId: 'lesson-step-OPENING_PROBLEM' };
  }
  if (rule === 'TECH-CONTEXT' || field.startsWith('brief.context')) {
    return {
      tab: 'CONTEXT',
      fieldName: field.includes('secondary') ? 'brief.context.secondary' : 'brief.context.primary',
    };
  }
  if (rule === 'TECH-OBJECTIVE' || field.startsWith('brief.objectives')) {
    return { tab: 'OBJECTIVES', fieldName: 'brief.objectives.learnerAction', testId: 'stem-objectives-section' };
  }
  if (rule === 'TECH-TASK' || field.startsWith('brief.studentTasks')) {
    return { tab: 'OBJECTIVES', fieldName: 'brief.studentTasks.learnerAction', testId: 'stem-tasks-section' };
  }
  if (rule === 'TECH-CONTRIBUTION' || field.startsWith('brief.contributions')) {
    return { tab: 'OBJECTIVES', fieldName: 'brief.contributions.explanation', testId: 'stem-contributions-section' };
  }
  if (rule === 'TECH-EVIDENCE' || field.startsWith('evidence')) {
    return { tab: 'EVIDENCE', fieldName: 'evidence.sceneId' };
  }
  if (rule === 'TECH-SCOPE' || field.includes('scopeOfClip') || field.includes('safetyNotes')) {
    return { tab: 'OVERVIEW', fieldName: field.includes('safetyNotes') ? 'brief.safetyNotes' : 'brief.scopeOfClip' };
  }
  if (rule === 'TECH-POLICY' || field.includes('policyVersionId')) {
    return { tab: 'OVERVIEW', fieldName: 'brief.policyVersionId' };
  }
  if (rule === 'TECH-CATALOG' || field.includes('gradeKey') || field.includes('outcomeIds') || field.includes('subjectKeys')) {
    return { tab: 'OVERVIEW', fieldName: 'brief.gradeKey', testId: 'stem-catalog-section' };
  }
  return { tab: 'OVERVIEW', fieldName: 'brief.scopeOfClip' };
}

/** True when the server already wrote the text in Vietnamese, so it can be shown as is. */
export const isVietnameseText = (text?: string | null) => Boolean(text && /[À-ỹđĐ]/.test(text));

const ERROR_TITLE: Record<string, string> = {
  STEM_VALIDATION_FAILED: 'Hồ sơ STEM chưa đủ điều kiện để gửi duyệt.',
  STEM_RUBRIC_REQUIRED: 'Chế độ Bắt buộc yêu cầu thẩm định Rubric STEM đầy đủ trước khi duyệt.',
  STEM_INVALID_FIELD: 'Dữ liệu STEM chưa hợp lệ.',
  STEM_STALE_TARGET: 'Dữ liệu STEM vừa được cập nhật ở nơi khác.',
  STALE_REVISION: 'Dữ liệu vừa được cập nhật ở nơi khác.',
  STEM_IDEMPOTENCY_CONFLICT: 'Yêu cầu này đã được gửi với nội dung khác.',
  STEM_IMMUTABLE: 'Hồ sơ STEM đã gửi duyệt nên không sửa được nữa.',
  STEM_FINGERPRINT_STALE: 'Nội dung đã thay đổi so với bản đang chấm.',
  STEM_RATE_LIMIT: 'Bạn thao tác quá nhanh, hãy đợi một chút rồi thử lại.',
  NETWORK_ERROR: 'Không kết nối được máy chủ.',
};

/** One Vietnamese sentence for an API error, never a raw code or English server text. */
export function stemErrorTitle(e: { status: number; code: string; message: string }): string {
  if (Object.prototype.hasOwnProperty.call(ERROR_TITLE, e.code)) return ERROR_TITLE[e.code];
  if (isVietnameseText(e.message)) return e.message;
  const translated = translateKnownBackendMessage(e.message, e.code);
  if (translated) return translated;
  if (e.status === 0) return ERROR_TITLE.NETWORK_ERROR;
  if (e.status === 401) return 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.';
  if (e.status === 403) return 'Bạn không có quyền thực hiện thao tác này (thiếu quyền hoặc ghế workspace).';
  if (e.status === 404) return 'Không tìm thấy dữ liệu (có thể đã bị xóa).';
  if (e.status === 409) return 'Dữ liệu vừa được cập nhật ở nơi khác.';
  if (e.status === 429) return ERROR_TITLE.STEM_RATE_LIMIT;
  if (e.status >= 500) return 'Máy chủ đang gặp sự cố, hãy thử lại sau ít phút.';
  return 'Không thực hiện được thao tác. Hãy kiểm tra lại dữ liệu rồi thử lại.';
}

/**
 * Specific Vietnamese explanation shown right under the headline when a coded error
 * (e.g. `STEM_INVALID_FIELD` + `"Policy is not assigned"`) carries an actionable reason.
 */
export function stemErrorDetail(
  e: { code: string; message: string },
  title: string
): string | null {
  const candidate = isVietnameseText(e.message)
    ? e.message.trim()
    : translateKnownBackendMessage(e.message, e.code);
  if (!candidate || candidate === title) return null;
  return candidate;
}

const EDUCATION_LEVEL_VI: Record<string, string> = {
  PRIMARY: 'Tiểu học (Lớp 1–5)',
  LOWER_SECONDARY: 'THCS (Lớp 6–9)',
  UPPER_SECONDARY: 'THPT (Lớp 10–12)',
};

const CATALOG_KEY_VI: Record<string, string> = {
  'stem-policy-primary': 'Chính sách STEM Tiểu học (CV 909)',
  'stem-policy-lower-secondary': 'Chính sách STEM THCS (CV 3089)',
  'stem-policy-upper-secondary': 'Chính sách STEM THPT (CV 3089)',
  'stem-rubric-primary': 'Rubric STEM Tiểu học (CV 909)',
  'stem-rubric-lower-secondary': 'Rubric STEM THCS (CV 3089)',
  'stem-rubric-upper-secondary': 'Rubric STEM THPT (CV 3089)',
  'stem-source-gdpt2018': 'CT GDPT 2018',
  'stem-source-cv909': 'Công văn 909/BGDĐT-GDTH',
  'stem-source-cv3089': 'Công văn 3089/BGDĐT-GDTrH',
  'stem-source-tt86': 'Thông tư 86/2026/TT-BGDĐT',
};

export function formatEducationLevelVi(level?: string | null): string {
  if (!level) return UNKNOWN_LABEL;
  return EDUCATION_LEVEL_VI[level] ?? level;
}

export function formatGradeKeyVi(gradeKey?: string | null): string {
  if (!gradeKey) return UNKNOWN_LABEL;
  const match = /^(?:GRADE_)?(\d{1,2})$/i.exec(gradeKey.trim());
  if (match) return `Lớp ${match[1]}`;
  return gradeKey;
}

export function formatCatalogKeyVi(logicalKey?: string | null, data?: Record<string, unknown> | null): string {
  if (!logicalKey) return UNKNOWN_LABEL;
  if (CATALOG_KEY_VI[logicalKey]) return CATALOG_KEY_VI[logicalKey];
  const explicitName =
    (typeof data?.name === 'string' && data.name.trim()) ||
    (typeof data?.title === 'string' && data.title.trim()) ||
    null;
  if (explicitName) return explicitName;
  if (/^stem-policy-/i.test(logicalKey)) return `Chính sách STEM (${logicalKey})`;
  if (/^stem-rubric-/i.test(logicalKey)) return `Rubric STEM (${logicalKey})`;
  return logicalKey;
}

export function formatCatalogOptionLabel(
  entry: { logicalKey: string; version: number; data?: Record<string, unknown> | null }
): string {
  return `${formatCatalogKeyVi(entry.logicalKey, entry.data)} (phiên bản ${entry.version})`;
}
