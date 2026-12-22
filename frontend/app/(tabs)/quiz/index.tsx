import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text, View } from '@/components/Themed';
import { fetchQuizzes } from '@/api/quiz';
import type { Quiz } from '@/types/quiz';
import type { Animal } from '@/types/animal';
import { getRefreshToken, isGuestSession } from '@/api/auth';
import { fetchAgeCategoryName, fetchMe, getCachedUserAgeCategoryId } from '@/api/user';
import { TabAppBar } from '@/components/TabAppBar';
import { VisitAction } from '@/components/VisitControls';
import { useZooSelection } from '@/context/ZooSelectionContext';
import { apiRequest } from '@/api/apiClient';

const QUIZ_LIST_BOTTOM_PADDING = 112;

export default function QuizListScreen() {
  const router = useRouter();
  const { selectedZoo, loading: isZooSelectionLoading } = useZooSelection();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ageCategoryLabel, setAgeCategoryLabel] = useState('');
  const loadRequestIdRef = useRef(0);
  const hasLoadedQuizzesRef = useRef(false);
  const loadedAgeCategoryIdRef = useRef<number | null>(null);
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(8)).current;
  const shouldShowLoader = isLoading || isZooSelectionLoading;

  const checkAuthAndLoadQuizzes = useCallback(async (options?: { showLoader?: boolean }) => {
    const requestId = loadRequestIdRef.current + 1;
    loadRequestIdRef.current = requestId;
    const isCurrentRequest = () => requestId === loadRequestIdRef.current;
    const showLoader = options?.showLoader ?? true;

    if (showLoader) {
      contentOpacity.setValue(0);
      contentTranslateY.setValue(8);
      setIsLoading(true);
    }

    try {
      const [isGuestUser, refreshToken] = await Promise.all([
        isGuestSession(),
        getRefreshToken(),
      ]);

      if (!isCurrentRequest()) {
        return;
      }

      if (isGuestUser || !refreshToken) {
        setIsGuest(true);
        setQuizzes([]);
        setError('Раздел викторин доступен только для авторизованных пользователей');
        return;
      }

      setIsGuest(false);
      setError(null);

      const user = await fetchMe();

      if (!isCurrentRequest()) {
        return;
      }

      const ageCategoryId = user.age_category_id;

      const [resolvedAgeCategoryLabel, allQuizzes, zooAnimals] = await Promise.all([
        ageCategoryId != null
          ? fetchAgeCategoryName(ageCategoryId).catch(() => 'Ваша категория')
          : Promise.resolve('Не указана'),
        fetchQuizzes({ ageCategoryId, isActive: true }),
        selectedZoo?.id
          ? apiRequest<Animal[]>(`/animals/?zoo_id=${encodeURIComponent(String(selectedZoo.id))}`)
          : Promise.resolve<Animal[] | null>(null),
      ]);

      if (!isCurrentRequest()) {
        return;
      }

      setAgeCategoryLabel(resolvedAgeCategoryLabel);

      let filteredQuizzes = allQuizzes.filter(
        (q) => q.is_active && q.age_category_id === ageCategoryId
      );

      if (zooAnimals) {
        const zooAnimalIds = new Set(zooAnimals.map((animal) => animal.id));
        filteredQuizzes = filteredQuizzes.filter(
          (quiz) => quiz.animal_id != null && zooAnimalIds.has(quiz.animal_id)
        );
      }

      setQuizzes(filteredQuizzes);
      loadedAgeCategoryIdRef.current = ageCategoryId;
      hasLoadedQuizzesRef.current = true;
      setError(null);
    } catch (err: any) {
      if (!isCurrentRequest()) {
        return;
      }

      console.error('Error loading quizzes:', err);
      setError('Ошибка загрузки викторин');
    } finally {
      if (showLoader && isCurrentRequest()) {
        setIsLoading(false);
      }
    }
  }, [contentOpacity, contentTranslateY, selectedZoo?.id]);

  useEffect(() => {
    if (isZooSelectionLoading) {
      return;
    }

    checkAuthAndLoadQuizzes();
  }, [checkAuthAndLoadQuizzes, isZooSelectionLoading]);

  useFocusEffect(
    useCallback(() => {
      if (isZooSelectionLoading || !hasLoadedQuizzesRef.current) {
        return;
      }

      const currentAgeCategoryId = getCachedUserAgeCategoryId();
      if (
        currentAgeCategoryId === undefined ||
        currentAgeCategoryId === loadedAgeCategoryIdRef.current
      ) {
        return;
      }

      checkAuthAndLoadQuizzes();
    }, [checkAuthAndLoadQuizzes, isZooSelectionLoading])
  );

  useEffect(() => {
    if (shouldShowLoader) {
      return;
    }

    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [contentOpacity, contentTranslateY, shouldShowLoader]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) {
      return;
    }

    setIsRefreshing(true);
    try {
      await checkAuthAndLoadQuizzes({ showLoader: false });
    } finally {
      setIsRefreshing(false);
    }
  }, [checkAuthAndLoadQuizzes, isRefreshing]);

  const handleStartQuiz = (quizId: number) => {
    router.push({
      pathname: '/quiz/[id]',
      params: { id: quizId.toString() },
    });
  };

  const refreshControl = (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={handleRefresh}
      enabled
    />
  );

  if (isGuest && !shouldShowLoader) {
    return (
      <View style={styles.container}>
        <TabAppBar title="Викторины" />
        <View style={styles.guestContent}>
          <Text style={styles.guestTitle}>Викторины доступны после входа</Text>
          <Text style={styles.guestText}>
            Чтобы проходить викторины нужно войти в аккаунт
          </Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => router.push('/login')}
            activeOpacity={0.8}
          >
            <Text style={styles.loginButtonText}>Войти</Text>
          </TouchableOpacity>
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

  return (
    <View style={styles.container}>
      <TabAppBar title="Викторины" />
      {selectedZoo && !isGuest && !shouldShowLoader && !error && quizzes.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <VisitAction title="Составить викторину" icon="layers-outline" onPress={() => router.push('/quiz/personal')} />
        </View>
      )}
      <View style={styles.contentShell}>
        {shouldShowLoader ? (
          <View style={styles.loadingContent}>
            <ActivityIndicator
              size="large"
              color="#2DB744"
              accessibilityLabel="Загрузка викторин"
            />
          </View>
        ) : (
          <Animated.View
            style={[
              styles.animatedContent,
              {
                opacity: contentOpacity,
                transform: [{ translateY: contentTranslateY }],
              },
            ]}
          >
            {error ? (
              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.centerScrollContent}
                refreshControl={refreshControl}
                alwaysBounceVertical
                bounces
                overScrollMode="always"
              >
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => checkAuthAndLoadQuizzes()}
                  activeOpacity={0.7}
                >
                  <Text style={styles.retryButtonText}>Повторить</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : quizzes.length === 0 ? (
              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.centerScrollContent}
                refreshControl={refreshControl}
                alwaysBounceVertical
                bounces
                overScrollMode="always"
              >
                <Text style={styles.emptyText}>
                  Нет доступных викторин для вашей возрастной категории
                </Text>
              </ScrollView>
            ) : (
              <FlatList
                data={quizzes}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderQuizItem}
                style={styles.list}
                contentContainerStyle={styles.listContent}
                ItemSeparatorComponent={() => <View style={styles.cardSeparator} />}
                showsVerticalScrollIndicator={false}
                onRefresh={handleRefresh}
                refreshing={isRefreshing}
                alwaysBounceVertical
                bounces
                overScrollMode="always"
              />
            )}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centerScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  listContent: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: QUIZ_LIST_BOTTOM_PADDING,
    backgroundColor: 'transparent',
  },
  list: {
    flex: 1,
  },
  contentShell: {
    flex: 1,
    backgroundColor: '#fff',
  },
  animatedContent: {
    flex: 1,
  },
  loadingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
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
  guestContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  guestTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1f2a21',
    textAlign: 'center',
    marginBottom: 12,
  },
  guestText: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: '#2DB744',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  loginButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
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
