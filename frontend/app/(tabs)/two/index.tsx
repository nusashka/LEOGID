import React, { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  Alert,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { fetchMe, fetchAgeCategoryName, updateUser, UserProfile } from '@/api/user';
import { getGuestAgeCategoryId, isGuestSession, removeToken } from '@/api/auth';
import { useRouter } from 'expo-router';
import { useLoading } from '@/context/LoadingContext';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import { fetchAgeCategories, type AgeCategory } from '@/api/classifiers';

export default function ProfileScreen() {
  const router = useRouter();
  const { showLoading } = useLoading();
  const { stop: stopAudioPlayer } = useAudioPlayer();
  const { clearFavorites } = useFavorites();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ageCategoryName, setAgeCategoryName] = useState<string | null>(null);
  const [guestAgeCategoryName, setGuestAgeCategoryName] = useState<string>('Не указана');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);

  const [editingNickname, setEditingNickname] = useState(false);
  const [editingAge, setEditingAge] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newAgeCategoryId, setNewAgeCategoryId] = useState<number | null>(null);
  const [agePickerVisible, setAgePickerVisible] = useState(false);
  const [ageCategories, setAgeCategories] = useState<AgeCategory[]>([]);
  const [ageCategoriesLoading, setAgeCategoriesLoading] = useState(true);
  const [ageCategoriesError, setAgeCategoriesError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    setNewAgeCategoryId(profile?.age_category_id ?? null);
    setEditingAge(true);
    if (ageCategoriesError) {
      loadAgeCategories();
    }
  };

  const handleCancelEditAge = () => {
    setEditingAge(false);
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
    if (newAgeCategoryId === profile?.age_category_id) {
      setEditingAge(false);
      return;
    }
    setSaving(true);
    try {
      const updated = await updateUser({ age_category_id: newAgeCategoryId });
      setProfile(updated);
      const updatedAgeCategoryId = updated.age_category_id ?? newAgeCategoryId;
      const name = ageCategories.find(c => c.id === updatedAgeCategoryId)?.label ?? 'Не указана';
      setAgeCategoryName(name);
      setEditingAge(false);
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
            await removeToken();
            router.replace('/welcome');
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isGuest) {
    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <Text style={styles.label}>Никнейм</Text>
            <Text style={styles.value}>Гость</Text>

            <View style={styles.separator} lightColor="#eee" />

            <Text style={styles.label}>Возрастная категория</Text>
            <Text style={styles.value}>{guestAgeCategoryName}</Text>
          </View>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>Выйти</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
          <Text style={styles.retryText}>Повторить</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const selectedNewAgeLabel = ageCategories.find(c => c.id === newAgeCategoryId)?.label;
  const agePickerPlaceholder = ageCategoriesLoading
    ? 'Загрузка категорий...'
    : ageCategoriesError
      ? 'Не удалось загрузить категории'
      : 'Выберите категорию';

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.label}>Никнейм</Text>
          {editingNickname ? (
            <View style={styles.editRow}>
              <TextInput
                style={styles.editInput}
                value={newUsername}
                onChangeText={setNewUsername}
                autoFocus
                editable={!saving}
                placeholder="Введите никнейм"
                placeholderTextColor="#A0A0A0"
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
          {editingAge ? (
            <View style={styles.editRow}>
              <TouchableOpacity
                style={styles.pickerTrigger}
                onPress={() => {
                  if (ageCategoriesError) {
                    loadAgeCategories();
                    return;
                  }
                  if (!ageCategoriesLoading) {
                    setAgePickerVisible(true);
                  }
                }}
                disabled={saving || ageCategoriesLoading}
              >
                <Text style={[
                  styles.pickerTriggerText,
                  !selectedNewAgeLabel && styles.pickerPlaceholder,
                ]}>
                  {selectedNewAgeLabel || agePickerPlaceholder}
                </Text>
                <Text style={styles.chevron}>▼</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyButton}
                onPress={handleApplyAge}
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
                onPress={handleCancelEditAge}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.valueRow}>
              <Text style={[styles.value, { flex: 1 }]}>{ageCategoryName}</Text>
              <TouchableOpacity style={styles.editButton} onPress={handleStartEditAge}>
                <Text style={styles.editButtonText}>Изменить</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <TouchableOpacity
            style={styles.quizHistoryLink}
            onPress={() => router.push('/two/my-quizzes')}
          >
            <Text style={styles.quizHistoryLinkText}>Мои викторины</Text>
            <Text style={styles.quizHistoryChevron}>›</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={agePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAgePickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setAgePickerVisible(false)}
        >
          <View style={styles.modalContent}>
            <FlatList
              data={ageCategories}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.pickerItem,
                    newAgeCategoryId === item.id && styles.pickerItemSelected,
                  ]}
                  onPress={() => {
                    setNewAgeCategoryId(item.id);
                    setAgePickerVisible(false);
                  }}
                >
                  <Text style={[
                    styles.pickerItemText,
                    newAgeCategoryId === item.id && styles.pickerItemTextSelected,
                  ]}>
                    {item.label}
                  </Text>
                  {newAgeCategoryId === item.id && (
                    <Text style={styles.checkMark}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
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
    paddingBottom: 40,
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
  pickerTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
    borderWidth: 1.5,
    borderColor: '#2DB744',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
  },
  pickerTriggerText: {
    fontSize: 16,
    color: '#000',
  },
  pickerPlaceholder: {
    color: '#A0A0A0',
  },
  chevron: {
    fontSize: 10,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    maxHeight: 300,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  pickerItemSelected: {
    backgroundColor: '#F0FAF0',
  },
  pickerItemText: {
    fontSize: 16,
    color: '#333333',
  },
  pickerItemTextSelected: {
    color: '#2DB744',
    fontWeight: '600',
  },
  checkMark: {
    color: '#2DB744',
    fontSize: 18,
    fontWeight: '700',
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
