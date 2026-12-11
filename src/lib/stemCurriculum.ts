import { STEMSubject } from '../types/stem';

export type EducationLevelCode = 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY';

export interface EducationLevelConfig {
  code: EducationLevelCode;
  label: string;
  referenceNote: string;
  grades: string[];
  defaultGrade: string;
}

export interface CurriculumSubjectOption {
  key: string;
  value: STEMSubject;
  label: string;
}

export const EDUCATION_LEVELS: EducationLevelConfig[] = [
  {
    code: 'PRIMARY',
    label: 'Tiểu học (Lớp 1–5)',
    referenceNote: 'CT GDPT 2018 · Công văn 909/BGDĐT-GDTH (4 bước)',
    grades: ['Lớp 1', 'Lớp 2', 'Lớp 3', 'Lớp 4', 'Lớp 5'],
    defaultGrade: 'Lớp 4',
  },
  {
    code: 'LOWER_SECONDARY',
    label: 'THCS (Lớp 6–9)',
    referenceNote: 'CT GDPT 2018 · Công văn 3089/BGDĐT-GDTrH (5 hoạt động)',
    grades: ['Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9'],
    defaultGrade: 'Lớp 8',
  },
  {
    code: 'UPPER_SECONDARY',
    label: 'THPT (Lớp 10–12)',
    referenceNote: 'CT GDPT 2018 · Công văn 3089/BGDĐT-GDTrH (định hướng nghề nghiệp)',
    grades: ['Lớp 10', 'Lớp 11', 'Lớp 12'],
    defaultGrade: 'Lớp 10',
  },
];

export function parseGradeNumber(grade?: string | null): number | null {
  if (!grade) return null;
  const match = /^(?:Lớp\s*|GRADE_|Grade\s*)?(\d{1,2})$/i.exec(grade.trim());
  if (!match) return null;
  const num = Number(match[1]);
  return num >= 1 && num <= 12 ? num : null;
}

export function inferEducationLevelFromGrade(grade?: string | null): EducationLevelCode | null {
  const num = parseGradeNumber(grade);
  if (num == null) return null;
  if (num <= 5) return 'PRIMARY';
  if (num <= 9) return 'LOWER_SECONDARY';
  return 'UPPER_SECONDARY';
}

/**
 * Returns official CT GDPT 2018 subjects for the chosen education level & grade,
 * mapped cleanly onto the Backend's 5-enum STEMSubject contract:
 * - Tiểu học (CV 909): Tự nhiên & Xã hội (Lớp 1–3) / Khoa học (Lớp 4–5), Toán, Tin học & Công nghệ. (Không có Lý/Hóa/Sinh riêng)
 * - THCS (CV 3089): Khoa học Tự nhiên (KHTN), Toán học, Tin học, Công nghệ. (Tích hợp Lý–Hóa–Sinh thành KHTN)
 * - THPT (CV 3089): Vật lí, Hóa học, Sinh học, Toán học, Tin học, Công nghệ.
 */
export function getSubjectsForLevelAndGrade(
  level: EducationLevelCode,
  grade?: string | null
): CurriculumSubjectOption[] {
  if (level === 'PRIMARY') {
    const g = parseGradeNumber(grade);
    const isLowerPrimary = g != null && g >= 1 && g <= 3;
    return [
      isLowerPrimary
        ? { key: 'PRIMARY_TNXH', value: 'Physics', label: 'Tự nhiên và Xã hội' }
        : { key: 'PRIMARY_SCIENCE', value: 'Physics', label: 'Khoa học' },
      { key: 'PRIMARY_MATH', value: 'Math', label: 'Toán' },
      { key: 'PRIMARY_IT_TECH', value: 'ComputerScience', label: 'Tin học và Công nghệ' },
    ];
  }

  if (level === 'LOWER_SECONDARY') {
    return [
      { key: 'THCS_KHTN', value: 'Physics', label: 'Khoa học Tự nhiên (KHTN)' },
      { key: 'THCS_MATH', value: 'Math', label: 'Toán học' },
      { key: 'THCS_IT', value: 'ComputerScience', label: 'Tin học' },
      { key: 'THCS_TECH', value: 'ComputerScience', label: 'Công nghệ' },
    ];
  }

  return [
    { key: 'THPT_PHYSICS', value: 'Physics', label: 'Vật lí' },
    { key: 'THPT_CHEMISTRY', value: 'Chemistry', label: 'Hóa học' },
    { key: 'THPT_BIOLOGY', value: 'Biology', label: 'Sinh học' },
    { key: 'THPT_MATH', value: 'Math', label: 'Toán học' },
    { key: 'THPT_IT', value: 'ComputerScience', label: 'Tin học' },
    { key: 'THPT_TECH', value: 'ComputerScience', label: 'Công nghệ' },
  ];
}

export interface StemBriefSubjectOption {
  key: string;
  label: string;
}

/**
 * Subject options for STEM Brief (Môn chính & Môn phối hợp) matching CreateProjectModal labels
 * for all 3 CT GDPT 2018 education levels, while keeping unique backend subjectKeys aligned
 * with seeded STEM OUTCOME catalog keys (Science for Primary, Physics for THCS/THPT, Math, etc.).
 */
export function getStemBriefSubjectsForLevelAndGrade(
  level: EducationLevelCode,
  grade?: string | null
): StemBriefSubjectOption[] {
  if (level === 'PRIMARY') {
    const g = parseGradeNumber(grade);
    const isLowerPrimary = g != null && g >= 1 && g <= 3;
    return [
      { key: 'Science', label: isLowerPrimary ? 'Tự nhiên và Xã hội' : 'Khoa học' },
      { key: 'Math', label: 'Toán' },
      { key: 'ComputerScience', label: 'Tin học và Công nghệ' },
    ];
  }

  if (level === 'LOWER_SECONDARY') {
    return [
      { key: 'Physics', label: 'Khoa học Tự nhiên (KHTN)' },
      { key: 'Math', label: 'Toán học' },
      { key: 'ComputerScience', label: 'Tin học' },
      { key: 'Technology', label: 'Công nghệ' },
    ];
  }

  return [
    { key: 'Physics', label: 'Vật lí' },
    { key: 'Chemistry', label: 'Hóa học' },
    { key: 'Biology', label: 'Sinh học' },
    { key: 'Math', label: 'Toán học' },
    { key: 'ComputerScience', label: 'Tin học' },
    { key: 'Technology', label: 'Công nghệ' },
  ];
}

export function formatSubjectByGrade(subject?: string | null, grade?: string | null): string {
  if (!subject) return 'Chưa khai báo';
  const g = parseGradeNumber(grade);

  if (g != null && g >= 1 && g <= 3) {
    if (['Physics', 'Chemistry', 'Biology', 'Science', 'NatureAndSociety'].includes(subject)) {
      return 'Tự nhiên & Xã hội';
    }
    if (subject === 'Math') return 'Toán';
    if (subject === 'ComputerScience' || subject === 'Technology') return 'Tin học & Công nghệ';
  }

  if (g != null && g >= 4 && g <= 5) {
    if (['Physics', 'Chemistry', 'Biology', 'Science', 'NatureAndSociety'].includes(subject)) {
      return 'Khoa học';
    }
    if (subject === 'Math') return 'Toán';
    if (subject === 'ComputerScience' || subject === 'Technology') return 'Tin học & Công nghệ';
  }

  if (g != null && g >= 6 && g <= 9) {
    if (['Physics', 'Chemistry', 'Biology', 'Science', 'NaturalScience'].includes(subject)) {
      return 'Khoa học Tự nhiên';
    }
    if (subject === 'Math') return 'Toán học';
    if (subject === 'ComputerScience') return 'Tin học & Công nghệ';
    if (subject === 'Technology') return 'Công nghệ';
  }

  const FALLBACK_LABELS: Record<string, string> = {
    Math: 'Toán học',
    Physics: 'Vật lí',
    Chemistry: 'Hóa học',
    Biology: 'Sinh học',
    ComputerScience: 'Tin học',
    CS: 'Tin học',
    Technology: 'Công nghệ',
    Science: 'Khoa học',
    NaturalScience: 'Khoa học Tự nhiên',
    NatureAndSociety: 'Tự nhiên & Xã hội',
  };
  return FALLBACK_LABELS[subject] || subject;
}

export const SUBJECT_OPTIONS: { value: STEMSubject; label: string }[] = [
  { value: 'Physics', label: 'KHTN / Khoa học / Vật lí' },
  { value: 'Math', label: 'Toán học' },
  { value: 'ComputerScience', label: 'Tin học & Công nghệ' },
  { value: 'Chemistry', label: 'Hóa học (THPT)' },
  { value: 'Biology', label: 'Sinh học (THPT)' },
];

export function getEducationLevelConfig(code: EducationLevelCode): EducationLevelConfig {
  return EDUCATION_LEVELS.find((l) => l.code === code) ?? EDUCATION_LEVELS[1];
}
