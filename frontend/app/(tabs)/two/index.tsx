import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { fetchMe, fetchAgeCategoryName, updateUser, UserProfile } from '@/api/user';
import { getGuestAgeCategoryId, guestLogin, isGuestSession, removeToken, saveGuestAuthData } from '@/api/auth';
import { useFocusEffect, useRouter } from 'expo-router';
import { useLoading } from '@/context/LoadingContext';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import { fetchAgeCategories, type AgeCategory } from '@/api/classifiers';
import { AgeCategorySelectionModal } from '@/components/AgeCategorySelectionModal';
import { TabAppBar } from '@/components/TabAppBar';
import { getEnterNavigationProps } from '@/utils/inputNavigation';
import { useZooSelection } from '@/context/ZooSelectionContext';
import {
  clearOfflineAnimalCache,
  formatOfflineCacheSize,
  getOfflineAnimalCacheStats,
  OfflineAnimalCacheStats,
} from '@/utils/offlineAnimalCache';

export default function ProfileScreen() {
  const router = useRouter();
  const { showLoading } = useLoading();
  const { stop: stopAudioPlayer } = useAudioPlayer();
  const { clearFavorites } = useFavorites();
  const { selectedZoo, clearZooSelection } = useZooSelection();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ageCategoryName, setAgeCategoryName] = useState<string | null>(null);
  const [guestAgeCategoryId, setGuestAgeCategoryId] = useState<number | null>(null);
  const [guestAgeCategoryName, setGuestAgeCategoryName] = useState<string>('Не указана');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);

  const [editingNickname, setEditingNickname] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newAgeCategoryId, setNewAgeCategoryId] = useState<number | null>(null);
  const [agePickerVisible, setAgePickerVisible] = useState(false);
  const [ageCategories, setAgeCategories] = useState<AgeCategory[]>([]);
  const [ageCategoriesLoading, setAgeCategoriesLoading] = useState(true);
  const [ageCategoriesError, setAgeCategoriesError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cacheStats, setCacheStats] = useState<OfflineAnimalCacheStats | null>(null);
  const [cacheLoading, setCacheLoading] = useState(true);
  const [cacheClearing, setCacheClearing] = useState(false);
  const usernameInputRef = useRef<TextInput>(null);

  const loadAgeCategories = useCallback(async () => {
    setAgeCategoriesLoading(true);
    setAgeCategoriesError(null);
    try {
      const categories = await fetchAgeCategories();
      setAgeCategories(categories);
    } catch (e: any) {
      setAgeCategoriesError(e.message || 'Не удалось загрузить возрастные категории');
    } finally {
      setAgeCategoriesLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isGuestUser = await isGuestSession();
      if (isGuestUser) {
        const guestAgeCategoryId = await getGuestAgeCategoryId();
        let resolvedGuestAgeCategoryName = 'Не указана';
        if (guestAgeCategoryId != null) {
          resolvedGuestAgeCategoryName = await fetchAgeCategoryName(guestAgeCategoryId);
        }
        setIsGuest(true);
        setGuestAgeCategoryId(guestAgeCategoryId);
        setGuestAgeCategoryName(resolvedGuestAgeCategoryName);
        setLoading(false);
        return;
      }

      setIsGuest(false);
      const user = await fetchMe();
      setProfile(user);

      if (user.age_category_id != null) {
        const name = await fetchAgeCategoryName(user.age_category_id);
        setAgeCategoryName(name);
      } else {
        setAgeCategoryName('Не указана');
      }
    } catch (e: any) {
      setError(e.message || 'Не удалось загрузить профиль');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    loadAgeCategories();
  }, [loadAgeCategories]);

  const loadCacheStats = useCallback(async () => {
    setCacheLoading(true);
    try {
      const stats = await getOfflineAnimalCacheStats();
      setCacheStats(stats);
    } catch {
      setCacheStats(null);
    } finally {
      setCacheLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCacheStats();
    }, [loadCacheStats])
  );

  const handleStartEditNickname = () => {
    setNewUsername(profile?.username ?? '');
    setEditingNickname(true);
  };

  const handleCancelEditNickname = () => {
    setEditingNickname(false);
    setNewUsername('');
  };

  const handleApplyNickname = async () => {
    const trimmed = newUsername.trim();
    if (!trimmed) {
      Alert.alert('Ошибка', 'Никнейм не может быть пустым');
      return;
    }
    if (trimmed === profile?.username) {
      setEditingNickname(false);
      return;
    }
    setSaving(true);
    try {
      const updated = await updateUser({ username: trimmed });
      setProfile(updated);
      setEditingNickname(false);
    } catch (e: any) {
      Alert.alert('Ошибка', e.message || 'Не удалось обновить никнейм');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEditAge = () => {
    setNewAgeCategoryId(isGuest ? guestAgeCategoryId : profile?.age_category_id ?? null);
    setAgePickerVisible(true);
    if (ageCategoriesError) {
      loadAgeCategories();
    }
  };

  const handleChangeZoo = () => {
    router.push({
      pathname: '/select-zoo',
      params: { returnTo: 'profile' },
    });
  };

  const handleCancelEditAge = () => {
    setNewAgeCategoryId(null);
    setAgePickerVisible(false);
  };

  const handleApplyAge = async () => {
    if (ageCategoriesLoading) {
      Alert.alert('Ошибка', 'Возрастные категории еще загружаются');
      return;
    }
    if (ageCategoriesError) {
      Alert.alert('Ошибка', 'Не удалось загрузить возрастные категории');
      return;
    }
    if (newAgeCategoryId == null) {
      Alert.alert('Ошибка', 'Выберите возрастную категорию');
      return;
    }
    const currentAgeCategoryId = isGuest ? guestAgeCategoryId : profile?.age_category_id ?? null;
    if (newAgeCategoryId === currentAgeCategoryId) {
      setAgePickerVisible(false);
      return;
    }

    setSaving(true);
    try {
      const selectedAgeCategoryName =
        ageCategories.find(c => c.id === newAgeCategoryId)?.label ?? 'Не указана';

      if (isGuest) {
        const response = await guestLogin({ age_category_id: newAgeCategoryId });
        await saveGuestAuthData(response.guest_token, newAgeCategoryId);
        setGuestAgeCategoryId(newAgeCategoryId);
        setGuestAgeCategoryName(selectedAgeCategoryName);
        setAgePickerVisible(false);
        return;
      }

      const updated = await updateUser({ age_category_id: newAgeCategoryId });
      setProfile(updated);
      const updatedAgeCategoryId = updated.age_category_id ?? newAgeCategoryId;
      const name = ageCategories.find(c => c.id === updatedAgeCategoryId)?.label ?? selectedAgeCategoryName;
      setAgeCategoryName(name);
      setAgePickerVisible(false);
    } catch (e: any) {
      Alert.alert('Ошибка', e.message || 'Не удалось обновить возрастную категорию');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Выход',
      'Вы уверены, что хотите выйти?',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Выйти',
          style: 'destructive',
          onPress: async () => {
            showLoading();
            stopAudioPlayer();
            clearFavorites();
            await clearOfflineAnimalCache().catch(() => undefined);
            await clearZooSelection();
            await removeToken();
            router.replace('/welcome');
          },
        },
      ]
    );
  };

  const handleClearOfflineCache = () => {
    if (cacheClearing || cacheLoading || !cacheStats?.sizeBytes) {
      return;
    }

    Alert.alert(
      'Очистка кэша',
      'Удалить сохраненные офлайн-данные избранных животных и зоопарков?',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Очистить',
          style: 'destructive',
          onPress: async () => {
            setCacheClearing(true);
            try {
              await clearOfflineAnimalCache();
              await loadCacheStats();
            } catch {
              Alert.alert('Ошибка', 'Не удалось очистить кэш');
            } finally {
              setCacheClearing(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <TabAppBar title="Профиль" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      </View>
    );
  }

  const ageSelectionModal = (
    <AgeCategorySelectionModal
      visible={agePickerVisible}
      categories={ageCategories}
      selectedId={newAgeCategoryId}
      loading={ageCategoriesLoading}
      error={ageCategoriesError}
      submitting={saving}
      onSelect={setNewAgeCategoryId}
      onConfirm={handleApplyAge}
      onRequestClose={handleCancelEditAge}
      onRetry={loadAgeCategories}
    />
  );
  const cacheSizeText = cacheLoading
    ? 'Считаем...'
    : formatOfflineCacheSize(cacheStats?.sizeBytes ?? 0);
  const cacheAnimalCount = cacheStats?.animalCount ?? 0;
  const cacheZooCount = cacheStats?.zooCount ?? 0;
  const clearCacheDisabled = cacheLoading || cacheClearing || (cacheStats?.sizeBytes ?? 0) === 0;
  const cacheManagementCard = (
    <View style={[styles.card, styles.cacheCard]}>
      <Text style={styles.sectionTitle}>Кэш избранного</Text>
      <View style={styles.cacheInfoRow}>
        <View style={styles.cacheInfoItem}>
          <Text style={styles.label}>Занято памяти</Text>
          <Text style={styles.value}>{cacheSizeText}</Text>
        </View>
        <View style={styles.cacheInfoItem}>
          <Text style={styles.label}>Животных</Text>
          <Text style={styles.value}>{cacheAnimalCount}</Text>
        </View>
        <View style={styles.cacheInfoItem}>
          <Text style={styles.label}>Зоопарков</Text>
          <Text style={styles.value}>{cacheZooCount}</Text>
        </View>
      </View>
      <TouchableOpacity
        style={[styles.clearCacheButton, clearCacheDisabled && styles.clearCacheButtonDisabled]}
        onPress={handleClearOfflineCache}
        disabled={clearCacheDisabled}
        activeOpacity={0.8}
      >
        {cacheClearing ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.clearCacheButtonText}>Очистить кэш</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  if (isGuest) {
    return (
      <View style={styles.container}>
        <TabAppBar title="Профиль" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={[styles.card, styles.profileCard]}>
            <Text style={styles.label}>Никнейм</Text>
            <Text style={styles.value}>Гость</Text>

            <View style={styles.separator} lightColor="#eee" />

            <Text style={styles.label}>Возрастная категория</Text>
            <View style={styles.valueRow}>
              <Text style={[styles.value, { flex: 1 }]}>{guestAgeCategoryName}</Text>
              <TouchableOpacity style={styles.editButton} onPress={handleStartEditAge}>
                <Text style={styles.editButtonText}>Изменить</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.separator} lightColor="#eee" />

            <Text style={styles.label}>Зоопарк</Text>
            <View style={styles.valueRow}>
              <View style={styles.valueStack}>
                <Text style={styles.value}>{selectedZoo?.name ?? 'Не выбран'}</Text>
                {selectedZoo?.city?.name ? (
                  <Text style={styles.valueSubtext}>{selectedZoo.city.name}</Text>
                ) : null}
              </View>
              <TouchableOpacity style={styles.editButton} onPress={handleChangeZoo}>
                <Text style={styles.editButtonText}>Изменить</Text>
              </TouchableOpacity>
            </View>
          </View>

          {cacheManagementCard}

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>Выйти</Text>
          </TouchableOpacity>
        </ScrollView>
        {ageSelectionModal}
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <TabAppBar title="Профиль" />
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
            <Text style={styles.retryText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TabAppBar title="Профиль" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.card, styles.profileCard]}>
          <Text style={styles.label}>Никнейм</Text>
          {editingNickname ? (
            <View style={styles.editRow}>
              <TextInput
                ref={usernameInputRef}
                style={styles.editInput}
                value={newUsername}
                onChangeText={setNewUsername}
                autoFocus
                editable={!saving}
                placeholder="Введите никнейм"
                placeholderTextColor="#A0A0A0"
                {...getEnterNavigationProps({ currentRef: usernameInputRef })}
              />
              <TouchableOpacity
                style={styles.applyButton}
                onPress={handleApplyNickname}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.applyButtonText}>Применить</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancelEditNickname}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.valueRow}>
              <Text style={[styles.value, { flex: 1 }]}>{profile?.username}</Text>
              <TouchableOpacity style={styles.editButton} onPress={handleStartEditNickname}>
                <Text style={styles.editButtonText}>Изменить</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.separator} lightColor="#eee" />

          <Text style={styles.label}>Почта</Text>
          <Text style={styles.value}>{profile?.email}</Text>

          <View style={styles.separator} lightColor="#eee" />

          <Text style={styles.label}>Возрастная категория</Text>
          <View style={styles.valueRow}>
            <Text style={[styles.value, { flex: 1 }]}>{ageCategoryName}</Text>
            <TouchableOpacity style={styles.editButton} onPress={handleStartEditAge}>
              <Text style={styles.editButtonText}>Изменить</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.separator} lightColor="#eee" />

          <Text style={styles.label}>Зоопарк</Text>
          <View style={styles.valueRow}>
            <View style={styles.valueStack}>
              <Text style={styles.value}>{selectedZoo?.name ?? 'Не выбран'}</Text>
              {selectedZoo?.city?.name ? (
                <Text style={styles.valueSubtext}>{selectedZoo.city.name}</Text>
              ) : null}
            </View>
            <TouchableOpacity style={styles.editButton} onPress={handleChangeZoo}>
              <Text style={styles.editButtonText}>Изменить</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.card, styles.compactCard]}>
          <TouchableOpacity
            style={styles.quizHistoryLink}
            onPress={() => router.push('/two/my-quizzes')}
          >
            <Text style={styles.quizHistoryLinkText}>Мои викторины</Text>
            <Text style={styles.quizHistoryChevron}>›</Text>
          </TouchableOpacity>
        </View>

        {cacheManagementCard}

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>

      {ageSelectionModal}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 280,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 8,
  },
  profileCard: {
    paddingBottom: 8,
    marginBottom: 4,
  },
  compactCard: {
    paddingVertical: 10,
    marginBottom: 4,
  },
  cacheCard: {
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  quizHistoryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quizHistoryLinkText: {
    fontSize: 17,
    fontWeight: '700',
  },
  quizHistoryChevron: {
    fontSize: 28,
    lineHeight: 28,
    color: '#999',
  },
  cacheInfoRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  cacheInfoItem: {
    flex: 1,
  },
  clearCacheButton: {
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2DB744',
  },
  clearCacheButtonDisabled: {
    backgroundColor: '#B8C4BC',
  },
  clearCacheButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  label: {
    fontSize: 13,
    opacity: 0.6,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  valueStack: {
    flex: 1,
    paddingRight: 12,
  },
  valueSubtext: {
    fontSize: 14,
    opacity: 0.55,
    marginTop: -2,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  editButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#2DB744',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  editInput: {
    flex: 1,
    height: 40,
    borderWidth: 1.5,
    borderColor: '#2DB744',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#000',
    backgroundColor: '#fff',
  },
  applyButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#2DB744',
    minWidth: 90,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  cancelButtonText: {
    fontSize: 18,
    color: '#999',
  },
  separator: {
    marginVertical: 12,
    height: 1,
    width: '100%',
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
    color: '#e74c3c',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#2f95dc',
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  logoutButton: {
    marginTop: 24,
    paddingVertical: 14,
    backgroundColor: '#dc3545',
    borderRadius: 16,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
