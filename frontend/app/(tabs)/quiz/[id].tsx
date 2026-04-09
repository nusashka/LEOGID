import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Text, View } from '@/components/Themed';
import {
  startQuiz,
  fetchCurrentQuestion,
  submitAnswer,
  fetchQuizResults,
} from '@/api/quiz';
import type { QuizQuestion } from '@/types/quiz';
import { useLoading } from '@/context/LoadingContext';

export default function QuizAttemptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { showLoading, hideLoading } = useLoading();

  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Result modal state
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [correctAnswerText, setCorrectAnswerText] = useState<string | null>(null);

  // Navigation state: whether there are more questions
  const [hasMoreQuestions, setHasMoreQuestions] = useState(true);

  useEffect(() => {
    if (id) {
      initializeQuiz();
    }
  }, [id]);

  const initializeQuiz = async () => {
    try {
      showLoading();
      const quizId = parseInt(id!, 10);
      const attempt = await startQuiz(quizId);
      setAttemptId(attempt.attempt_id);

      const question = await fetchCurrentQuestion(attempt.attempt_id);
      if (!question) {
        setError('Вопросы не найдены');
      } else {
        setCurrentQuestion(question);
        setError(null);
      }
    } catch (err: any) {
      console.error('Error initializing quiz:', err);
      setError('Ошибка запуска викторины');
    } finally {
      hideLoading();
      setLoading(false);
    }
  };

  const handleAnswerSelect = (answer: string) => {
    if (submitting) return;
    setSelectedAnswer(answer);
  };

  const handleSubmitAnswer = async () => {
    if (selectedAnswer === null || !currentQuestion || !attemptId) return;

    try {
      setSubmitting(true);
      const result = await submitAnswer({
        attempt_id: attemptId,
        question_id: currentQuestion.id,
        user_answer: selectedAnswer,
      });

      setIsCorrect(result.is_correct);
      setHint(result.hint || null);
      setCorrectAnswerText(result.correct_answer_text || null);
      setResultModalVisible(true);

      // Check if there are more questions from the response
      if (result.next_question) {
        setHasMoreQuestions(true);
      } else if (result.is_completed) {
        setHasMoreQuestions(false);
      } else {
        setHasMoreQuestions(false);
      }
    } catch (err: any) {
      console.error('Error submitting answer:', err);
      setError(err.message || 'Не удалось отправить ответ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextQuestion = async () => {
    setResultModalVisible(false);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setHint(null);
    setCorrectAnswerText(null);

    if (!attemptId) return;

    try {
      showLoading();
      const nextQuestion = await fetchCurrentQuestion(attemptId);

      if (!nextQuestion) {
        // No more questions, show results
        await handleShowResults();
      } else {
        setCurrentQuestion(nextQuestion);
        setHasMoreQuestions(true);
      }
    } catch (err: any) {
      console.error('Error fetching next question:', err);
      await handleShowResults();
    } finally {
      hideLoading();
    }
  };

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const handleShowResults = async () => {
    if (!attemptId) return;

    try {
      showLoading();

      let lastError: Error | null = null;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          const results = await fetchQuizResults(attemptId);

          router.replace({
            pathname: '/quiz/results',
            params: {
              attemptId: results.attempt_id.toString(),
              quizId: results.quiz_id.toString(),
              quizTitle: results.quiz_title,
              correctAnswers: results.correct_answers_count.toString(),
              totalQuestions: results.total_questions.toString(),
              earnedPoints: results.total_score.toString(),
              totalPoints: results.max_possible_score.toString(),
            },
          });
          return;
        } catch (err: any) {
          lastError = err;
          if (attempt < 3) {
            await wait(500);
          }
        }
      }

      throw lastError ?? new Error('Не удалось загрузить результаты');
    } catch (err: any) {
      console.error('Error fetching results:', err);
      Alert.alert('Ошибка', err?.message || 'Не удалось загрузить результаты');
    } finally {
      hideLoading();
    }
  };

  const handleFinishQuiz = async () => {
    setResultModalVisible(false);
    await handleShowResults();
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2f95dc" />
        <Text style={styles.loadingText}>Загрузка викторины...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Вернуться назад</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!currentQuestion) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>Вопросы не найдены</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.retryButtonText}>Вернуться назад</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Викторина' }} />

      <View style={styles.progressContainer}>
        <Text style={styles.progressText}>
          {currentQuestion.text}
        </Text>
      </View>

      <View style={styles.answersContainer}>
        {(currentQuestion.answers || []).map((answer, index) => {
          const isSelected = selectedAnswer === answer;
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.answerButton,
                isSelected && styles.answerButtonSelected,
              ]}
              onPress={() => handleAnswerSelect(answer)}
              activeOpacity={0.7}
              disabled={submitting}
            >
              <Text
                style={[
                  styles.answerText,
                  isSelected && styles.answerTextSelected,
                ]}
              >
                {answer}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={[
          styles.submitButton,
          (selectedAnswer === null || submitting) && styles.submitButtonDisabled,
        ]}
        onPress={handleSubmitAnswer}
        disabled={selectedAnswer === null || submitting}
        activeOpacity={0.7}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Ответить</Text>
        )}
      </TouchableOpacity>

      {/* Result Modal */}
      <Modal
        visible={resultModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setResultModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => {}}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            {isCorrect ? (
              <>
                <Text style={styles.correctTitle}>Абсолютно верно!</Text>
                <View style={styles.correctIcon}>
                  <Text style={styles.correctIconText}>✓</Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.incorrectTitle}>Неверно</Text>
                {correctAnswerText ? (
                  <View style={styles.correctAnswerContainer}>
                    <Text style={styles.correctAnswerLabel}>Правильный ответ:</Text>
                    <Text style={styles.correctAnswerText}>{correctAnswerText}</Text>
                  </View>
                ) : null}
                {hint ? (
                  <View style={styles.hintContainer}>
                    <Text style={styles.hintLabel}>Подсказка:</Text>
                    <Text style={styles.hintText}>{hint}</Text>
                  </View>
                ) : null}
              </>
            )}

            <TouchableOpacity
              style={styles.nextButton}
              onPress={hasMoreQuestions ? handleNextQuestion : handleFinishQuiz}
              activeOpacity={0.7}
            >
              <Text style={styles.nextButtonText}>
                {hasMoreQuestions ? 'Следующий вопрос' : 'Подвести итоги'}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  progressContainer: {
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  progressText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    lineHeight: 26,
  },
  answersContainer: {
    marginBottom: 20,
    backgroundColor: 'transparent',
  },
  answerButton: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  answerButtonSelected: {
    borderColor: '#2f95dc',
    backgroundColor: '#f0f8ff',
  },
  answerText: {
    fontSize: 16,
    color: '#333',
  },
  answerTextSelected: {
    fontWeight: '600',
    color: '#2f95dc',
  },
  submitButton: {
    backgroundColor: '#2DB744',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    color: '#dc3545',
    textAlign: 'center',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 12,
    padding: 14,
    paddingHorizontal: 30,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  correctTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2DB744',
    textAlign: 'center',
    marginBottom: 16,
  },
  correctIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2DB744',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  correctIconText: {
    fontSize: 36,
    lineHeight: 36,
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    marginTop: 4,
  },
  incorrectTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#dc3545',
    textAlign: 'center',
    marginBottom: 16,
  },
  correctAnswerContainer: {
    backgroundColor: '#f0f8ff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  correctAnswerLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2f95dc',
    marginBottom: 8,
  },
  correctAnswerText: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  hintContainer: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  hintLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 8,
  },
  hintText: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  nextButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
