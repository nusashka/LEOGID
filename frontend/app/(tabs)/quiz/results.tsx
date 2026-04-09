import React from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Text, View } from '@/components/Themed';

export default function QuizResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const correctAnswers = parseInt(params.correctAnswers as string, 10);
  const totalQuestions = parseInt(params.totalQuestions as string, 10);
  const earnedPoints = parseInt(params.earnedPoints as string, 10);
  const totalPoints = parseInt(params.totalPoints as string, 10);
  const quizId = params.quizId as string;

  const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;

  const handleExit = () => {
    router.replace('/quiz');
  };

  const handleRetake = () => {
    router.replace({
      pathname: '/quiz/[id]',
      params: { id: quizId },
    });
  };

  const getPerformanceMessage = () => {
    if (percentage >= 90) return 'Отличный результат!';
    if (percentage >= 70) return 'Хороший результат!';
    if (percentage >= 50) return 'Неплохо!';
    return 'Попробуйте ещё раз!';
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Результаты викторины' }} />

      <View style={styles.resultsCard}>
        <Text style={styles.title}>Результаты</Text>

        <View style={styles.scoreContainer}>
          <Text style={styles.percentageText}>{percentage}%</Text>
          <Text style={styles.messageText}>{getPerformanceMessage()}</Text>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Правильных ответов:</Text>
            <Text style={styles.statValue}>{correctAnswers} из {totalQuestions}</Text>
          </View>

          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Получено баллов:</Text>
            <Text style={styles.statValue}>{earnedPoints} из {totalPoints}</Text>
          </View>
        </View>
      </View>

      <View style={styles.buttonsContainer}>
        <TouchableOpacity
          style={styles.retakeButton}
          onPress={handleRetake}
          activeOpacity={0.7}
        >
          <Text style={styles.retakeButtonText}>Пройти заново</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exitButton}
          onPress={handleExit}
          activeOpacity={0.7}
        >
          <Text style={styles.exitButtonText}>Выйти</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
    paddingTop: 40,
  },
  resultsCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    marginBottom: 24,
  },
  scoreContainer: {
    alignItems: 'center',
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  percentageText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#2f95dc',
    marginBottom: 8,
  },
  messageText: {
    fontSize: 18,
    color: '#666',
    textAlign: 'center',
  },
  statsContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  statLabel: {
    fontSize: 15,
    color: '#666',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 16,
    color: '#000',
    fontWeight: 'bold',
  },
  buttonsContainer: {
    gap: 12,
    backgroundColor: 'transparent',
  },
  retakeButton: {
    backgroundColor: '#2DB744',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  retakeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  exitButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  exitButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
