import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  Alert,
  Image,
} from 'react-native';
import { ScrollView, Swipeable } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { fetchMe, fetchAgeCategoryName, updateUser, UserProfile } from '@/api/user';
import { getRefreshToken, removeToken } from '@/api/auth';
import { useRouter } from 'expo-router';
import { useFavorites } from '@/context/FavoritesContext';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { API_URL } from '@/constants/Config';

const AGE_CATEGORIES = [
  { id: 1, label: '5-7 лет' },
  { id: 2, label: '8-10 лет' },
  { id: 3, label: '11-12 лет' },
  { id: 4, label: 'Взрослый' },
];

const SwipeableFavoriteItem = ({ animal, onRemove }: { animal: any, onRemove: (id: number) => void }) => {
  const renderRightActions = () => (
    <TouchableOpacity
      style={styles.deleteButton}
      activeOpacity={0.6}
      onPress={() => onRemove(animal.id)}
    >
      <Text style={styles.deleteButtonText}>Удалить</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.swipeContainer}>
      <Swipeable
        renderRightActions={renderRightActions}
        friction={2}
        rightThreshold={40}
      >
        <View style={styles.favoriteCard}>
          <View style={styles.favoriteRow}>
            {animal.icon_filepath ? (
              <Image
                source={{ uri: `${API_URL}/uploads/animal_icons/${animal.icon_filepath}` }}
                style={styles.favoriteIcon}
              />
            ) : (
              <View style={[styles.favoriteIcon, styles.iconPlaceholder]} />
            )}
            <View style={styles.favoriteInfo}>
              <Text style={styles.favoriteName}>{animal.name}</Text>
              <Text style={styles.favoriteKind}>{animal.kind}</Text>
            </View>
          </View>
        </View>
      </Swipeable>
    </View>
  );
};

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ageCategoryName, setAgeCategoryName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const { favorites, removeFavorite } = useFavorites();

  // Edit states
  const [editingNickname, setEditingNickname] = useState(false);
  const [editingAge, setEditingAge] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newAgeCategoryId, setNewAgeCategoryId] = useState<number | null>(null);
  const [agePickerVisible, setAgePickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        setIsGuest(true);
        setLoading(false);
        return;
      }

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
  };

  const handleCancelEditAge = () => {
    setEditingAge(false);
    setNewAgeCategoryId(null);
  };

  const handleApplyAge = async () => {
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
      const name = AGE_CATEGORIES.find(c => c.id === newAgeCategoryId)?.label ?? 'Не указана';
      setAgeCategoryName(name);
      setEditingAge(false);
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
            await removeToken();
            router.replace('/welcome');
          },
        },
      ]
    );
  };

  const renderFavoritesSection = () => (
    <View style={styles.favoritesSection}>
    <View style={styles.favoritesHeader}>
      <Text style={styles.favoritesTitle}>Избранные животные</Text>
      <Text style={styles.favoritesCount}>{favorites.length}</Text>
    </View>
      {favorites.length === 0 ? (
        <Text style={styles.emptyFavorites}>У вас пока нет избранных животных</Text>
      ) : (
        favorites.map((animal) => (
          <SwipeableFavoriteItem key={animal.id} animal={animal} onRemove={removeFavorite} />
        ))
      )}
    </View>
  );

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
          </View>

          {renderFavoritesSection()}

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

  const selectedNewAgeLabel = AGE_CATEGORIES.find(c => c.id === newAgeCategoryId)?.label;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          {/* Nickname */}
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

          <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />

          {/* Email */}
          <Text style={styles.label}>Почта</Text>
          <Text style={styles.value}>{profile?.email}</Text>

          <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />

          {/* Age Category */}
          <Text style={styles.label}>Возрастная категория</Text>
          {editingAge ? (
            <View style={styles.editRow}>
              <TouchableOpacity
                style={styles.pickerTrigger}
                onPress={() => setAgePickerVisible(true)}
                disabled={saving}
              >
                <Text style={[
                  styles.pickerTriggerText,
                  !selectedNewAgeLabel && styles.pickerPlaceholder,
                ]}>
                  {selectedNewAgeLabel || 'Выберите категорию'}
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

        {renderFavoritesSection()}

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Age Category Picker Modal */}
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
              data={AGE_CATEGORIES}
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
  // Modal styles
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
  favoritesSection: {
    marginTop: 24,
  },
  favoritesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  favoritesTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  favoritesCount: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2DB744',
    backgroundColor: '#F0FAF0',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  emptyFavorites: {
    fontSize: 16,
    color: '#888',
    fontStyle: 'italic',
  },
  swipeContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  deleteButton: {
    width: 80,
    marginLeft: 10,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  deleteButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  favoriteCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.2)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  favoriteRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  favoriteIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  iconPlaceholder: {
    backgroundColor: 'rgba(150,150,150,0.15)',
  },
  favoriteInfo: {
    flex: 1,
  },
  favoriteName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#000',
  },
  favoriteKind: {
    fontSize: 14,
    color: '#888',
  },
  removeFavoriteBtn: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
