import { STEMSubject } from '../types/stem';

export type EducationLevelCode = 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY';

export function parseGradeNumber(grade?: string | null): number | null {
  if (!grade) return null;
  const match = /^(?:Lớp\s*|GRADE_|Grade\s*)?(\d{1,2})$/i.exec(grade.trim());
  if (!match) return null;
  const num = Number(match[1]);
  return num >= 1 && num <= 12 ? num : null;
}

export function formatGradeDisplay(grade?: string | null): string {
  if (!grade || !grade.trim()) return '';
  const num = parseGradeNumber(grade);
  return num != null ? `Lớp ${num}` : grade.trim();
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
      { key: 'Physics', label: 'Khoa học tự nhiên' },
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
      return 'Tự nhiên và Xã hội';
    }
    if (subject === 'Math') return 'Toán';
    if (subject === 'ComputerScience' || subject === 'Technology') return 'Tin học và Công nghệ';
  }

  if (g != null && g >= 4 && g <= 5) {
    if (['Physics', 'Chemistry', 'Biology', 'Science', 'NatureAndSociety'].includes(subject)) {
      return 'Khoa học';
    }
    if (subject === 'Math') return 'Toán';
    if (subject === 'ComputerScience' || subject === 'Technology') return 'Tin học và Công nghệ';
  }

  if (g != null && g >= 6 && g <= 9) {
    if (['Physics', 'Chemistry', 'Biology', 'Science', 'NaturalScience'].includes(subject)) {
      return 'Khoa học tự nhiên';
    }
    if (subject === 'Math') return 'Toán học';
    if (subject === 'ComputerScience') return 'Tin học và Công nghệ';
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
    NaturalScience: 'Khoa học tự nhiên',
    NatureAndSociety: 'Tự nhiên và Xã hội',
  };
  return FALLBACK_LABELS[subject] || subject;
}

export const SUBJECT_OPTIONS: { value: STEMSubject; label: string }[] = [
  { value: 'Physics', label: 'KHTN / Khoa học / Vật lí' },
  { value: 'Math', label: 'Toán học' },
  { value: 'ComputerScience', label: 'Tin học và Công nghệ' },
  { value: 'Chemistry', label: 'Hóa học' },
  { value: 'Biology', label: 'Sinh học' },
];

/** The subject filter, the same on the dashboard and in the library. A key covers what each school level calls it. */
export const SUBJECT_FILTERS: { value: STEMSubject; label: string }[] = [
  { value: 'Physics', label: 'Vật lí, Khoa học tự nhiên, Khoa học' },
  { value: 'Math', label: 'Toán học' },
  { value: 'ComputerScience', label: 'Tin học, Công nghệ' },
  { value: 'Chemistry', label: 'Hóa học' },
  { value: 'Biology', label: 'Sinh học' },
];
