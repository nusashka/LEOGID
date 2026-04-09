import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchQuizzes } from '@/api/quiz';
import type { Quiz } from '@/types/quiz';
import { getRefreshToken } from '@/api/auth';
import { fetchMe } from '@/api/user';

const AGE_CATEGORIES = [
  { id: 1, label: '5-7 лет' },
  { id: 2, label: '8-10 лет' },
  { id: 3, label: '11-12 лет' },
  { id: 4, label: 'Взрослый' },
];

export default function QuizListScreen() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ageCategoryLabel, setAgeCategoryLabel] = useState('');

  useEffect(() => {
    checkAuthAndLoadQuizzes();
  }, []);

  const checkAuthAndLoadQuizzes = async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        setIsGuest(true);
        setError('Раздел викторин доступен только для авторизованных пользователей');
        return;
      }

      setIsGuest(false);
      const user = await fetchMe();
      const ageCategoryId = user.age_category_id;
      const matchedAgeCategory = AGE_CATEGORIES.find(
        (category) => category.id === ageCategoryId
      );
      setAgeCategoryLabel(matchedAgeCategory?.label ?? 'Ваша категория');

      const allQuizzes = await fetchQuizzes();
      const filteredQuizzes = allQuizzes.filter(
        (q) => q.is_active && q.age_category_id === ageCategoryId
      );
      setQuizzes(filteredQuizzes);
      setError(null);
    } catch (err: any) {
      console.error('Error loading quizzes:', err);
      setError('Ошибка загрузки викторин');
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await checkAuthAndLoadQuizzes();
    setIsRefreshing(false);
  };

  const handleStartQuiz = (quizId: number) => {
    router.push({
      pathname: '/quiz/[id]',
      params: { id: quizId.toString() },
    });
  };

  if (isGuest) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </View>
    );
  }

  const renderQuizItem = ({ item }: { item: Quiz }) => (
    <View style={styles.quizCard}>
      <View style={styles.cardTopRow}>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeText}>{ageCategoryLabel}</Text>
        </View>
      </View>
      <Text style={styles.quizTitle}>{item.title}</Text>
      {item.description ? (
        <Text style={styles.quizDescription}>{item.description}</Text>
      ) : null}
      <TouchableOpacity
        style={styles.startButton}
        onPress={() => handleStartQuiz(item.id)}
        activeOpacity={0.7}
      >
        <Text style={styles.startButtonText}>Начать викторину</Text>
      </TouchableOpacity>
    </View>
  );

  const renderListHeader = () => (
    <View style={styles.listHeader}>
      <Text style={styles.listTitle}>Подберите викторину по возрасту</Text>
      <Text style={styles.listSubtitle}>
        Для категории {ageCategoryLabel.toLowerCase()} доступно: {quizzes.length}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={checkAuthAndLoadQuizzes}
            activeOpacity={0.7}
          >
            <Text style={styles.retryButtonText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      ) : quizzes.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>
            Нет доступных викторин для вашей возрастной категории
          </Text>
        </View>
      ) : (
        <FlatList
          data={quizzes}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderQuizItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={renderListHeader}
          ItemSeparatorComponent={() => <View style={styles.cardSeparator} />}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f7f2',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    backgroundColor: 'transparent',
  },
  listHeader: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#dbe9d7',
  },
  listTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#163020',
    marginBottom: 8,
  },
  listSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5c6f65',
  },
  cardSeparator: {
    height: 14,
    backgroundColor: 'transparent',
  },
  quizCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e0ebde',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 14,
    backgroundColor: 'transparent',
  },
  categoryBadge: {
    backgroundColor: '#e8f6e7',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  categoryBadgeText: {
    color: '#2b7a3d',
    fontSize: 12,
    fontWeight: '700',
  },
  quizTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#162317',
    marginBottom: 10,
  },
  quizDescription: {
    fontSize: 14,
    color: '#5b635d',
    marginBottom: 18,
    lineHeight: 22,
  },
  startButton: {
    backgroundColor: '#2DB744',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  startButtonText: {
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
});