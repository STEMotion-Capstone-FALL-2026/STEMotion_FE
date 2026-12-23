import { STEMSubject } from '../types/stem';

export type EducationLevelCode = 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY';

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

export interface StemBriefSubjectOption {
  key: string;
  label: string;
}

/**
 * Subject options for STEM Brief (Môn chính & Môn phối hợp)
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
