import React from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { useFavorites } from '@/context/FavoritesContext';
import { API_URL } from '@/constants/Config';
import { Stack } from 'expo-router';
import { AnimalDetailModal } from '@/components/AnimalDetailModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { Animal } from '@/types/animal';

import { useState } from 'react';


const SwipeableFavoriteItem = ({ 
  animal, 
  onRemove, 
  onOpen,
  onRequestRemove 
}: { 
  animal: Animal, 
  onRemove: (id: number) => void, 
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
  const { favorites, removeFavorite } = useFavorites();
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);
  const [animalToRemove, setAnimalToRemove] = useState<Animal | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleRequestRemove = (animal: Animal) => {
    setAnimalToRemove(animal);
    setIsModalVisible(true);
  };

  const handleConfirmRemove = () => {
    if (animalToRemove) {
      removeFavorite(animalToRemove.id);
      setAnimalToRemove(null);
      setIsModalVisible(false);
    }
  };

  const handleCancelRemove = () => {
    setAnimalToRemove(null);
    setIsModalVisible(false);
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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.favoritesSection}>
          {favorites.length === 0 ? (
            <Text style={styles.emptyFavorites}>У вас пока нет избранных животных</Text>
          ) : (
            favorites.map((animal) => (
              <SwipeableFavoriteItem
                key={animal.id}
                animal={animal}
                onRemove={removeFavorite}
                onOpen={setSelectedAnimal}
                onRequestRemove={handleRequestRemove}
              />
            ))
          )}
        </View>
      </ScrollView>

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
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  favoritesSection: {
    marginTop: 0,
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
