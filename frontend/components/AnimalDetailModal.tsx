import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from './Themed';
import { API_URL } from '@/constants/Config';
import { fetchAnimalDescription } from '@/api/description';
import { fetchMe } from '@/api/user';
import { useFavorites } from '@/context/FavoritesContext';
import { Animal } from '@/types/animal';

interface AnimalDetailModalProps {
  animal: Animal | null;
  visible: boolean;
  onClose: () => void;
}

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

const getAnimalIconUrl = (filename: string | null) => {
  if (!filename) return null;
  return `${API_URL}/uploads/animal_icons/${filename}`;
};

export const AnimalDetailModal: React.FC<AnimalDetailModalProps> = ({ animal, visible, onClose }) => {
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();
  const [fullDescription, setFullDescription] = useState<string | null>(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);

  const handleToggleFavorite = () => {
    if (!animal) return;

    if (isFavorite(animal.id)) {
      removeFavorite(animal.id);
    } else {
      const success = addFavorite(animal);
      if (!success) {
        alert('Максимальное количество избранных: 20');
      }
    }
  };

  useEffect(() => {
    let isActive = true;

    const loadDescription = async () => {
      if (!visible || !animal) {
        if (isActive) {
          setFullDescription(null);
          setDescriptionLoading(false);
        }
        return;
      }

      setDescriptionLoading(true);
      setFullDescription(null);

      try {
        const user = await fetchMe();

        if (!user.age_category_id) {
          if (isActive) {
            setFullDescription(null);
          }
          return;
        }

        const description = await fetchAnimalDescription(animal.id, user.age_category_id);

        if (isActive) {
          setFullDescription(description?.text ?? null);
        }
      } catch {
        if (isActive) {
          setFullDescription(null);
        }
      } finally {
        if (isActive) {
          setDescriptionLoading(false);
        }
      }
    };

    loadDescription();

    return () => {
      isActive = false;
    };
  }, [animal, visible]);

  const descriptionText = fullDescription ?? animal?.description_short ?? null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        {animal && (
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.headerRow}>
                {animal.icon_filepath ? (
                  <Image
                    source={{ uri: getAnimalIconUrl(animal.icon_filepath)! }}
                    style={styles.modalHeroIcon}
                  />
                ) : (
                  <View style={[styles.modalHeroIcon, styles.iconPlaceholder]} />
                )}

                <TouchableOpacity
                  style={styles.favoriteButton}
                  onPress={handleToggleFavorite}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={isFavorite(animal.id) ? 'heart' : 'heart-outline'}
                    size={32}
                    color={isFavorite(animal.id) ? '#dc3545' : '#888'}
                  />
                </TouchableOpacity>
              </View>

              <Text style={styles.modalTitle}>{animal.name}</Text>
              <Text style={styles.modalSubtitle}>
                {typeof animal.kind === 'object' ? animal.kind.name : animal.kind}
              </Text>

              <View style={styles.modalZooInfo}>
                <Text style={styles.label}>Зоопарк:</Text>
                <Text style={styles.value}>{animal.zoo?.name || 'Н/Д'}</Text>
                {animal.zoo?.city && (
                  <Text style={styles.value}>{animal.zoo.city.name}</Text>
                )}
              </View>

              {descriptionLoading || descriptionText ? (
                <>
                  <Text style={styles.label}>Описание:</Text>
                  {descriptionLoading ? (
                    <Text style={styles.value}>Загружаем описание...</Text>
                  ) : (
                    <Text style={styles.value}>{descriptionText}</Text>
                  )}
                </>
              ) : null}

              {animal.description && Object.keys(animal.description).length > 0 ? (
                <>
                  <Text style={styles.label}>Характеристики:</Text>
                  {Object.entries(animal.description).map(([key, value]) => (
                    <View key={key} style={styles.descRow}>
                      <Text style={styles.descKey}>{key}:</Text>
                      <Text style={styles.descValue}>{String(value)}</Text>
                    </View>
                  ))}
                </>
              ) : null}

              <Text style={styles.modalDate}>
                Добавлено: {formatDate(animal.created_at)}
              </Text>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
              >
                <Text style={styles.closeButtonText}>Закрыть</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 24,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalHeroIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  favoriteButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    padding: 8,
    backgroundColor: '#fff',
    borderRadius: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  iconPlaceholder: {
    backgroundColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 4,
    color: '#000',
  },
  modalSubtitle: {
    fontSize: 18,
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalZooInfo: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 15,
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#444',
    marginTop: 12,
    marginBottom: 4,
  },
  value: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  descRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4,
  },
  descKey: {
    fontWeight: '600',
    marginRight: 8,
    color: '#555',
  },
  descValue: {
    flex: 1,
    color: '#444',
  },
  modalDate: {
    fontSize: 12,
    color: '#ccc',
    textAlign: 'center',
    marginTop: 20,
  },
  closeButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 15,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  closeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
