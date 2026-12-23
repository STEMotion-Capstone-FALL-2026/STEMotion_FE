import { apiClient } from './apiClient';
import type { STEMSubject } from '../types/stem';

/** One learning requirement ("yêu cầu cần đạt") of the 2018 programme, word for word as printed. */
export interface CurriculumOutcome {
  code: string;
  /** Subject name as the programme prints it, e.g. "Khoa học tự nhiên". */
  programme: string;
  subject: STEMSubject;
  grade: number;
  page: number;
  section: string;
  topic: string;
  text: string;
  /** Document, programme and page. */
  citation: string;
}

export interface CurriculumSearchResult {
  /** How many requirements match; `outcomes` holds the first 350, more than any one piece of knowledge has. */
  total: number;
  outcomes: CurriculumOutcome[];
}

/** Knowledge the AI relates to a product, already checked to exist in the programme. */
export interface KnowledgeSuggestion {
  term: string;
  outcomes: number;
}

const AI_TOPIC_LIMIT = 1000;

export const curriculumService = {
  async search(query: string): Promise<CurriculumSearchResult> {
    return apiClient.get<CurriculumSearchResult>(`/curriculum/outcomes?q=${encodeURIComponent(query)}`);
  },

  async suggestKnowledge(phrase: string): Promise<KnowledgeSuggestion[]> {
    return apiClient.post<KnowledgeSuggestion[]>('/ai/curriculum/knowledge', { phrase });
  },
};

export const gradeLabel = (outcome: Pick<CurriculumOutcome, 'grade'>) => `Lớp ${outcome.grade}`;

/** What the AI is asked to write about: the writer's title and the requirement the lesson must teach. */
export function lessonTopic(title: string, outcome: CurriculumOutcome): string {
  const topic = `${title}. Yêu cầu cần đạt phải dạy (${outcome.programme} ${gradeLabel(outcome).toLowerCase()}): ${outcome.text}`;
  return topic.length > AI_TOPIC_LIMIT ? `${topic.slice(0, AI_TOPIC_LIMIT - 1)}…` : topic;
}
