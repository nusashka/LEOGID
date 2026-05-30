export interface ClassifierRead {
  id: number;
  code: string;
  name: string;
  description?: string | null;
}

export interface Quiz {
  id: number;
  title: string;
  description?: string | null;
  age_category_id: number;
  animal_id?: number | null;
  icon_filepath?: string | null;
  icon_url?: string | null;
  total_questions?: number;
  is_active: boolean;
  created_at?: string;
}

export interface QuizQuestion {
  id: number;
  text: string;
  question_type?: ClassifierRead | null;
  answers: string[];
  points: number;
  order: number;
}

export interface QuizAttempt {
  attempt_id: number;
  quiz_id: number;
  quiz_title: string;
  total_questions: number;
  started_at: string;
}

export interface QuizAttemptHistoryItem {
  id: number;
  quiz_id: number;
  started_at: string;
  completed_at?: string | null;
  total_score: number;
  correct_answers_count: number;
  total_questions_answered?: number;
  is_completed?: boolean;
  progress_percentage?: number;
}

export interface QuizSubmitRequest {
  attempt_id: number;
  question_id: number;
  user_answers: string[];
}

export interface QuizSubmitResponse {
  is_correct: boolean;
  points_earned: number;
  explanation?: string | null;
  hint?: string | null;
  correct_answers_text?: string[] | null;
  next_question: QuizQuestion | null;
  is_completed: boolean;
  progress: number;
  total_score: number;
  correct_answers_count: number;
}

export interface QuizResultResponse {
  attempt_id: number;
  quiz_id: number;
  quiz_title: string;
  total_questions: number;
  correct_answers_count: number;
  total_score: number;
  max_possible_score: number;
  completed_at: string;
  answers: UserAnswerDetail[];
}

export interface UserAnswerDetail {
  question_id: number;
  question_text: string;
  user_answers?: string[] | null;
  correct_answers: string[];
  is_correct: boolean;
  points_earned: number;
  explanation?: string | null;
}
