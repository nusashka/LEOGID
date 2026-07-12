import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fetchQuizAttempts, fetchQuizResults } from '@/api/quiz';
import type { QuizAttemptHistoryItem } from '@/types/quiz';

type CompletedQuizHistoryItem = {
  attemptId: number;
  quizId: number;
  title: string;
  completedAt: string;
  correctAnswersCount: number;
  totalQuestions: number;
  correctnessPercentage: number;
  totalScore: number;
  maxPossibleScore: number;
};

const DEFAULT_TOTAL_QUESTIONS = 5;

const isCompletedAttempt = (attempt: QuizAttemptHistoryItem) =>
  attempt.is_completed || Boolean(attempt.completed_at);

const getAttemptDateValue = (attempt: QuizAttemptHistoryItem) =>
  new Date(attempt.completed_at ?? attempt.started_at).getTime();

const formatQuizDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Дата не указана';
  }

  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const getLatestCompletedAttemptsByQuiz = (attempts: QuizAttemptHistoryItem[]) => {
  const latestByQuiz = new Map<number, QuizAttemptHistoryItem>();

  attempts.filter(isCompletedAttempt).forEach((attempt) => {
    const current = latestByQuiz.get(attempt.quiz_id);

    if (!current || getAttemptDateValue(attempt) > getAttemptDateValue(current)) {
      latestByQuiz.set(attempt.quiz_id, attempt);
    }
  });

  return Array.from(latestByQuiz.values()).sort(
    (left, right) => getAttemptDateValue(right) - getAttemptDateValue(left)
  );
};

const buildCompletedQuizHistory = async (
  attempts: QuizAttemptHistoryItem[]
): Promise<CompletedQuizHistoryItem[]> => {
  const latestAttempts = getLatestCompletedAttemptsByQuiz(attempts);

  const historyItems = await Promise.all(
    latestAttempts.map(async (attempt) => {
      const fallbackTotalQuestions =
        attempt.total_questions_answered || DEFAULT_TOTAL_QUESTIONS;
      const fallbackTitle = `Викторина #${attempt.quiz_id}`;

      try {
        const result = await fetchQuizResults(attempt.id);
        const totalQuestions = result.total_questions || fallbackTotalQuestions;
        const correctAnswersCount =
          result.correct_answers_count ?? attempt.correct_answers_count ?? 0;

        return {
          attemptId: attempt.id,
          quizId: attempt.quiz_id,
          title: result.quiz_title || fallbackTitle,
          completedAt: result.completed_at ?? attempt.completed_at ?? attempt.started_at,
          correctAnswersCount,
          totalQuestions,
          correctnessPercentage: totalQuestions > 0
            ? Math.round((correctAnswersCount / totalQuestions) * 100)
            : 0,
          totalScore: result.total_score ?? attempt.total_score ?? 0,
          maxPossibleScore:
            result.max_possible_score ?? result.total_score ?? attempt.total_score ?? 0,
        };
      } catch {
        const totalQuestions = fallbackTotalQuestions;
        const correctAnswersCount = attempt.correct_answers_count ?? 0;

        return {
          attemptId: attempt.id,
          quizId: attempt.quiz_id,
          title: fallbackTitle,
          completedAt: attempt.completed_at ?? attempt.started_at,
          correctAnswersCount,
          totalQuestions,
          correctnessPercentage: totalQuestions > 0
            ? Math.round((correctAnswersCount / totalQuestions) * 100)
            : 0,
          totalScore: attempt.total_score ?? 0,
          maxPossibleScore: attempt.total_score ?? 0,
        };
      }
    })
  );

  return historyItems.sort(
    (left, right) =>
      new Date(right.completedAt).getTime() - new Date(left.completedAt).getTime()
  );
};

export default function MyQuizzesScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quizHistory, setQuizHistory] = useState<CompletedQuizHistoryItem[]>([]);

  const loadQuizHistory = useCallback(async (isRefreshing = false) => {
    if (isRefreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const attempts = await fetchQuizAttempts();
      const completedQuizHistory = await buildCompletedQuizHistory(attempts);
      setQuizHistory(completedQuizHistory);
    } catch (e: any) {
      setError(e.message || 'Не удалось загрузить список викторин');
    } finally {
      if (isRefreshing) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadQuizHistory();
  }, [loadQuizHistory]);

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadQuizHistory(true)}
            />
          }
        >
          {quizHistory.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyQuizText}>Вы ещё не проходили викторины</Text>
            </View>
          ) : (
            quizHistory.map((quiz) => (
              <View key={quiz.attemptId} style={styles.quizCard}>
                <View style={styles.quizHistoryHeader}>
                  <Text style={styles.quizHistoryTitle} numberOfLines={2}>
                    {quiz.title}
                  </Text>
                  <Text style={styles.quizHistoryDate}>
                    {formatQuizDate(quiz.completedAt)}
                  </Text>
                </View>

                <View style={styles.quizHistoryMetrics}>
                  <View style={styles.quizMetric}>
                    <Text style={styles.quizMetricValue}>
                      {quiz.correctAnswersCount} / {quiz.totalQuestions}
                    </Text>
                    <Text style={styles.quizMetricLabel}>Правильных ответов</Text>
                  </View>
                  <View style={styles.quizMetric}>
                    <Text style={styles.quizMetricValue}>
                      {quiz.correctnessPercentage}%
                    </Text>
                    <Text style={styles.quizMetricLabel}>Правильность</Text>
                  </View>
                  <View style={styles.quizMetric}>
                    <Text style={styles.quizMetricValue}>
                      {quiz.totalScore} / {quiz.maxPossibleScore}
                    </Text>
                    <Text style={styles.quizMetricLabel}>Баллы</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 132,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.1)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#e74c3c',
  },
  emptyQuizText: {
    fontSize: 15,
    opacity: 0.65,
  },
  quizCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.1)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  quizHistoryHeader: {
    marginBottom: 16,
  },
  quizHistoryTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontFamily: 'SNPro-SemiBold',
    color: '#111',
    marginBottom: 6,
  },
  quizHistoryDate: {
    fontSize: 14,
    lineHeight: 18,
    color: '#777',
    fontFamily: 'SNPro-Medium',
  },
  quizHistoryMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quizMetric: {
    flex: 1,
    minWidth: 0,
  },
  quizMetricValue: {
    fontSize: 21,
    lineHeight: 26,
    fontFamily: 'SNPro-SemiBold',
    color: '#2DB744',
    marginBottom: 4,
  },
  quizMetricLabel: {
    fontSize: 12,
    lineHeight: 15,
    color: '#666',
    textTransform: 'uppercase',
    fontFamily: 'SNPro-Medium',
  },
});
