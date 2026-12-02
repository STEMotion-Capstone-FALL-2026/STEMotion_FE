import { STEMSubject } from '../types/stem';

export type EducationLevelCode = 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY';

export interface EducationLevelConfig {
  code: EducationLevelCode;
  label: string;
  referenceNote: string;
  grades: string[];
  defaultGrade: string;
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

export const SUBJECT_OPTIONS: { value: STEMSubject; label: string }[] = [
  { value: 'Physics', label: 'Vật Lý (Physics)' },
  { value: 'Math', label: 'Toán Học (Math)' },
  { value: 'Chemistry', label: 'Hóa Học (Chemistry)' },
  { value: 'Biology', label: 'Sinh Học (Biology)' },
  { value: 'ComputerScience', label: 'Tin Học (Computer Science)' },
];

export function getEducationLevelConfig(code: EducationLevelCode): EducationLevelConfig {
  return EDUCATION_LEVELS.find((l) => l.code === code) ?? EDUCATION_LEVELS[1];
}
