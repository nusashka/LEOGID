import React, { useCallback } from 'react';
import {
  Alert,
  StyleSheet,
  TouchableOpacity,
  Image,
  RefreshControl,
  FlatList,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { useFavorites } from '@/context/FavoritesContext';
import { API_URL } from '@/constants/Config';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { AnimalDetailModal } from '@/components/AnimalDetailModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Animal } from '@/types/animal';

import { useState } from 'react';


const SwipeableFavoriteItem = ({ 
  animal, 
  onOpen,
  onRequestRemove 
}: { 
  animal: Animal, 
  onOpen: (animal: Animal) => void,
  onRequestRemove: (animal: Animal) => void,
}) => {

  const renderRightActions = () => (
    <TouchableOpacity
      style={styles.deleteButton}
      activeOpacity={0.6}
      onPress={() => onRequestRemove(animal)}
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
        <TouchableOpacity onPress={() => onOpen(animal)} activeOpacity={0.7}>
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
                <Text style={styles.favoriteKind}>
                  {typeof animal.kind === 'object' ? animal.kind.name : animal.kind}
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Swipeable>

    </View>
  );
};

export default function FavoritesScreen() {
  const router = useRouter();
  const { favorites, removeFavorite, refreshFavorites, isGuest } = useFavorites();
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);
  const [animalToRemove, setAnimalToRemove] = useState<Animal | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshFavorites();
    }, [refreshFavorites])
  );

  const handleRequestRemove = (animal: Animal) => {
    setAnimalToRemove(animal);
    setIsModalVisible(true);
  };

  const handleConfirmRemove = async () => {
    if (animalToRemove) {
      const removed = await removeFavorite(animalToRemove.id);
      if (!removed) {
        Alert.alert('Ошибка', 'Не удалось удалить животное из избранного');
      }
      setAnimalToRemove(null);
      setIsModalVisible(false);
    }
  };

  const handleCancelRemove = () => {
    setAnimalToRemove(null);
    setIsModalVisible(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshFavorites();
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderFavoriteItem = ({ item }: { item: Animal }) => (
    <SwipeableFavoriteItem
      animal={item}
      onOpen={setSelectedAnimal}
      onRequestRemove={handleRequestRemove}
    />
  );

  const handleLoginPress = () => {
    router.push('/login');
  };

  return (
    <View style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: 'Избранное',
          headerRight: () => (
            <View style={{ marginRight: 15, backgroundColor: 'transparent' }}>
              <Text style={styles.favoritesCount}>{favorites.length}</Text>
            </View>
          ),
        }} 
      />
      {isGuest ? (
        <View style={styles.guestContent}>
          <Text style={styles.guestTitle}>Избранное доступно после входа</Text>
          <Text style={styles.guestText}>
            Чтобы добавлять в избранное нужно войти в аккаунт
          </Text>
          <TouchableOpacity style={styles.loginButton} onPress={handleLoginPress} activeOpacity={0.8}>
            <Text style={styles.loginButtonText}>Войти</Text>
          </TouchableOpacity>
        </View>
      ) : (
      <FlatList
        data={favorites}
        keyExtractor={(animal) => animal.id.toString()}
        renderItem={renderFavoriteItem}
        contentContainerStyle={styles.scrollContent}
        ListEmptyComponent={
          <Text style={styles.emptyFavorites}>У вас пока нет избранных животных</Text>
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
      />
      )}

      <AnimalDetailModal
        animal={selectedAnimal}
        visible={selectedAnimal !== null}
        onClose={() => setSelectedAnimal(null)}
      />

      <ConfirmModal
        visible={isModalVisible}
        title="Удаление животного"
        message={`Вы уверены, что хотите удалить "${animalToRemove?.name}" из избранного?`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleConfirmRemove}
        onCancel={handleCancelRemove}
      />
    </View>

  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  favoritesCount: {
    fontSize: 16,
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
    textAlign: 'center',
    marginTop: 40,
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
});
