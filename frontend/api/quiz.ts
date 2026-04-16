import { apiRequest } from './apiClient';
import type {
  Quiz,
  QuizAttempt,
  QuizAttemptHistoryItem,
  QuizQuestion,
  QuizSubmitRequest,
  QuizSubmitResponse,
  QuizResultResponse,
} from '@/types/quiz';

export const fetchQuizzes = async (): Promise<Quiz[]> => {
  return apiRequest<Quiz[]>('/quiz/');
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

  return response;
};

export const submitAnswer = async (
  request: QuizSubmitRequest
): Promise<QuizSubmitResponse> => {
  return apiRequest<QuizSubmitResponse>(`/quiz/submit`, {
    method: 'POST',
    body: JSON.stringify({
      attempt_id: request.attempt_id,
      question_id: request.question_id,
      user_answers: request.user_answers,
    }),
  });
};

export const fetchQuizResults = async (attemptId: number): Promise<QuizResultResponse> => {
  return apiRequest<QuizResultResponse>(`/quiz/attempt/${attemptId}/results`);
};
