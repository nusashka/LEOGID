import { apiRequest } from './apiClient';
import type {
  Quiz,
  QuizAttempt,
  QuizAttemptHistoryItem,
  ClassifierRead,
  QuizQuestion,
  QuizSubmitRequest,
  QuizSubmitResponse,
  QuizResultResponse,
} from '@/types/quiz';

const toOptionalString = (value: unknown): string | null => {
  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return null;
};

const normalizeQuestionType = (questionType: unknown): ClassifierRead | null => {
  if (!questionType || typeof questionType !== 'object') {
    return null;
  }

  const candidate = questionType as Record<string, unknown>;
  const id = typeof candidate.id === 'number' ? candidate.id : 0;
  const code = toOptionalString(candidate.code) ?? '';
  const name = toOptionalString(candidate.name) ?? '';
  const description = toOptionalString(candidate.description);

  return {
    id,
    code,
    name,
    description,
  };
};

const normalizeQuizQuestion = (question: QuizQuestion | null): QuizQuestion | null => {
  if (!question) {
    return null;
  }

  return {
    ...question,
    question_type: normalizeQuestionType(question.question_type),
  };
};

type QuizListFilters = {
  ageCategoryId?: number | null;
  animalId?: number | null;
  isActive?: boolean;
};

export const fetchQuizzes = async (filters: QuizListFilters = {}): Promise<Quiz[]> => {
  const queryParams: string[] = [];

  if (filters.ageCategoryId != null) {
    queryParams.push(`age_category_id=${encodeURIComponent(filters.ageCategoryId)}`);
  }

  if (filters.animalId != null) {
    queryParams.push(`animal_id=${encodeURIComponent(filters.animalId)}`);
  }

  if (filters.isActive != null) {
    queryParams.push(`is_active=${encodeURIComponent(String(filters.isActive))}`);
  }

  const query = queryParams.join('&');
  return apiRequest<Quiz[]>(query ? `/quiz/?${query}` : '/quiz/');
};

export const fetchAnimalQuizzes = async (
  animalId: number,
  ageCategoryId?: number | null
): Promise<Quiz[]> => {
  const queryParams = [
    `animal_id=${encodeURIComponent(animalId)}`,
    'is_active=true',
  ];

  if (ageCategoryId != null) {
    queryParams.push(`age_category_id=${encodeURIComponent(ageCategoryId)}`);
  }

  const quizzes = await apiRequest<Quiz[]>(`/quiz/?${queryParams.join('&')}`);

  return quizzes.filter((quiz) => (
    quiz.is_active &&
    quiz.animal_id === animalId &&
    (ageCategoryId == null || quiz.age_category_id === ageCategoryId)
  ));
};

export const fetchSuitableAnimalQuiz = async (
  animalId: number,
  ageCategoryId: number
): Promise<Quiz | null> => {
  const quizzes = await apiRequest<Quiz[]>(
    `/quiz/?animal_id=${encodeURIComponent(animalId)}&age_category_id=${encodeURIComponent(
      ageCategoryId
    )}&is_active=true`
  );

  return quizzes.find((quiz) => quiz.is_active) ?? null;
};

export const fetchQuizAttempts = async (): Promise<QuizAttemptHistoryItem[]> => {
  return apiRequest<QuizAttemptHistoryItem[]>('/quiz/attempts');
};

export const startQuiz = async (quizId: number): Promise<QuizAttempt> => {
  return apiRequest<QuizAttempt>(`/quiz/start`, {
    method: 'POST',
    body: JSON.stringify({ quiz_id: quizId }),
  });
};

export const fetchCurrentQuestion = async (attemptId: number): Promise<QuizQuestion | null> => {
  const response = await apiRequest<QuizQuestion | null>(`/quiz/attempt/${attemptId}/current-question`);

  // Handle case when no more questions
  if (!response) {
    return null;
  }

  return normalizeQuizQuestion(response);
};

export const submitAnswer = async (
  request: QuizSubmitRequest
): Promise<QuizSubmitResponse> => {
  const response = await apiRequest<QuizSubmitResponse>(`/quiz/submit`, {
    method: 'POST',
    body: JSON.stringify({
      attempt_id: request.attempt_id,
      question_id: request.question_id,
      user_answers: request.user_answers,
    }),
  });

  return {
    ...response,
    next_question: normalizeQuizQuestion(response.next_question),
  };
};

export const fetchQuizResults = async (attemptId: number): Promise<QuizResultResponse> => {
  return apiRequest<QuizResultResponse>(`/quiz/attempt/${attemptId}/results`);
};
