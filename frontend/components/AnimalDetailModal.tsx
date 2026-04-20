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

import { AudioGuide, fetchAnimalAudioGuides } from '@/api/audio';
import { fetchAnimalDescription } from '@/api/description';
import { fetchCurrentAgeCategoryId } from '@/api/user';
import { Text, View } from '@/components/Themed';
import { API_URL } from '@/constants/Config';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import { Animal } from '@/types/animal';

interface AnimalDetailModalProps {
  animal: Animal | null;
  visible: boolean;
  onClose: () => void;
}

const UI_TEXT = {
  zoo: '\u0417\u043e\u043e\u043f\u0430\u0440\u043a:',
  noData: '\u041d/\u0414',
  description: '\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435:',
  descriptionLoading: '\u0417\u0430\u0433\u0440\u0443\u0436\u0430\u0435\u043c \u043e\u043f\u0438\u0441\u0430\u043d\u0438\u0435...',
  audioGuides: '\u0410\u0443\u0434\u0438\u043e\u0433\u0438\u0434\u044b:',
  audioLoading: '\u041f\u043e\u0434\u0431\u0438\u0440\u0430\u0435\u043c \u0430\u0443\u0434\u0438\u043e\u0433\u0438\u0434 \u0434\u043b\u044f \u0432\u0430\u0448\u0435\u0439 \u0432\u043e\u0437\u0440\u0430\u0441\u0442\u043d\u043e\u0439 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u0438...',
  characteristics: '\u0425\u0430\u0440\u0430\u043a\u0442\u0435\u0440\u0438\u0441\u0442\u0438\u043a\u0438:',
  added: '\u0414\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u043e:',
  close: '\u0417\u0430\u043a\u0440\u044b\u0442\u044c',
  favoritesError: '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0431\u043d\u043e\u0432\u0438\u0442\u044c \u0438\u0437\u0431\u0440\u0430\u043d\u043d\u043e\u0435',
};

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

const getAnimalIconUrl = (filename: string | null) => {
  if (!filename) return null;
  return `${API_URL}/uploads/animal_icons/${filename}`;
};

export const AnimalDetailModal: React.FC<AnimalDetailModalProps> = ({ animal, visible, onClose }) => {
  const { addFavorite, removeFavorite, isFavorite, isGuest } = useFavorites();
  const { currentGuide, isPlaying, isLoading, error, playGuide, togglePlayback, isCurrentGuide } = useAudioPlayer();
  const [fullDescription, setFullDescription] = useState<string | null>(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const [audioGuides, setAudioGuides] = useState<AudioGuide[]>([]);
  const [audioGuidesLoading, setAudioGuidesLoading] = useState(false);

  const handleToggleFavorite = async () => {
    if (!animal) return;

    if (isFavorite(animal.id)) {
      const success = await removeFavorite(animal.id);
      if (!success) {
        alert(UI_TEXT.favoritesError);
      }
    } else {
      const success = await addFavorite(animal);
      if (!success) {
        alert(UI_TEXT.favoritesError);
      }
    }
  };

  useEffect(() => {
    let isActive = true;

    const loadAnimalContent = async () => {
      if (!visible || !animal) {
        if (isActive) {
          setFullDescription(null);
          setDescriptionLoading(false);
          setAudioGuides([]);
          setAudioGuidesLoading(false);
        }
        return;
      }

      setDescriptionLoading(true);
      setAudioGuidesLoading(true);
      setFullDescription(null);
      setAudioGuides([]);

      try {
        const ageCategoryId = await fetchCurrentAgeCategoryId();

        if (!ageCategoryId) {
          if (isActive) {
            setFullDescription(null);
            setAudioGuides([]);
          }
          return;
        }

        const [description, guides] = await Promise.all([
          fetchAnimalDescription(animal.id, ageCategoryId).catch(() => null),
          fetchAnimalAudioGuides(animal.id).catch(() => []),
        ]);

        if (isActive) {
          setFullDescription(description?.text ?? null);
          setAudioGuides(guides.filter((guide) => Boolean(guide.audio_filepath)));
        }
      } catch {
        if (isActive) {
          setFullDescription(null);
          setAudioGuides([]);
        }
      } finally {
        if (isActive) {
          setDescriptionLoading(false);
          setAudioGuidesLoading(false);
        }
      }
    };

    loadAnimalContent();

    return () => {
      isActive = false;
    };
  }, [animal, visible]);

  const descriptionText = fullDescription ?? animal?.description_short ?? null;
  const animalIconUrl = getAnimalIconUrl(animal?.icon_filepath ?? null);

  const handleGuidePress = async (guide: AudioGuide) => {
    if (!animal) {
      return;
    }

    if (isCurrentGuide(guide.id)) {
      if (isLoading) {
        return;
      }

      if (isPlaying) {
        togglePlayback();
        return;
      }

      await playGuide(guide, {
        id: animal.id,
        name: animal.name,
        iconUrl: animalIconUrl,
      });
      return;
    }

    await playGuide(guide, {
      id: animal.id,
      name: animal.name,
      iconUrl: animalIconUrl,
    });
  };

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

                {!isGuest ? (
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
                ) : null}
              </View>

              <Text style={styles.modalTitle}>{animal.name}</Text>
              <Text style={styles.modalSubtitle}>
                {typeof animal.kind === 'object' ? animal.kind.name : animal.kind}
              </Text>

              <View style={styles.modalZooInfo}>
                <Text style={styles.label}>{UI_TEXT.zoo}</Text>
                <Text style={styles.value}>{animal.zoo?.name || UI_TEXT.noData}</Text>
                {animal.zoo?.city && (
                  <Text style={styles.value}>{animal.zoo.city.name}</Text>
                )}
              </View>

              {descriptionLoading || descriptionText ? (
                <>
                  <Text style={styles.label}>{UI_TEXT.description}</Text>
                  {descriptionLoading ? (
                    <Text style={styles.value}>{UI_TEXT.descriptionLoading}</Text>
                  ) : (
                    <Text style={styles.value}>{descriptionText}</Text>
                  )}
                </>
              ) : null}

              {audioGuidesLoading || audioGuides.length > 0 ? (
                <>
                  <Text style={styles.label}>{UI_TEXT.audioGuides}</Text>
                  {audioGuidesLoading ? (
                    <Text style={styles.value}>{UI_TEXT.audioLoading}</Text>
                  ) : (
                    <View style={styles.audioGuidesList}>
                      {audioGuides.map((guide) => {
                        const guideIsCurrent = currentGuide?.id === guide.id;
                        const guideIsPlaying = guideIsCurrent && isPlaying && !isLoading;

                        return (
                          <TouchableOpacity
                            key={guide.id}
                            style={[
                              styles.audioGuideCard,
                              guideIsCurrent && styles.audioGuideCardActive,
                            ]}
                            onPress={() => handleGuidePress(guide)}
                            activeOpacity={0.8}
                          >
                            <View style={styles.audioGuideMeta}>
                              <Text
                                style={[
                                  styles.audioGuideTitle,
                                  guideIsCurrent && styles.audioGuideTitleActive,
                                ]}
                              >
                                {guide.name}
                              </Text>
                              {guide.description ? (
                                <Text
                                  style={[
                                    styles.audioGuideDescription,
                                    guideIsCurrent && styles.audioGuideDescriptionActive,
                                  ]}
                                >
                                  {guide.description}
                                </Text>
                              ) : null}
                              {guideIsCurrent && error ? (
                                <Text style={styles.audioGuideError}>{error}</Text>
                              ) : null}
                            </View>

                            <View
                              style={[
                                styles.audioGuideButton,
                                guideIsCurrent && styles.audioGuideButtonActive,
                              ]}
                            >
                              <Ionicons
                                name={guideIsPlaying ? 'pause' : 'play'}
                                size={22}
                                color={guideIsCurrent ? '#fff' : '#2DB744'}
                              />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              ) : null}

              {animal.description && Object.keys(animal.description).length > 0 ? (
                <>
                  <Text style={styles.label}>{UI_TEXT.characteristics}</Text>
                  {Object.entries(animal.description).map(([key, value]) => (
                    <View key={key} style={styles.descRow}>
                      <Text style={styles.descKey}>{key}:</Text>
                      <Text style={styles.descValue}>{String(value)}</Text>
                    </View>
                  ))}
                </>
              ) : null}

              <Text style={styles.modalDate}>
                {`${UI_TEXT.added} ${formatDate(animal.created_at)}`}
              </Text>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
              >
                <Text style={styles.closeButtonText}>{UI_TEXT.close}</Text>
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
    marginBottom: 8,
  },
  value: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  audioGuidesList: {
    gap: 10,
    marginBottom: 6,
  },
  audioGuideCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  audioGuideCardActive: {
    backgroundColor: '#2DB744',
    borderColor: '#2DB744',
  },
  audioGuideMeta: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  audioGuideTitle: {
    fontSize: 16,
    color: '#111827',
    fontFamily: 'SNPro-SemiBold',
  },
  audioGuideTitleActive: {
    color: '#fff',
  },
  audioGuideDescription: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: '#6b7280',
  },
  audioGuideDescriptionActive: {
    color: 'rgba(255,255,255,0.88)',
  },
  audioGuideError: {
    marginTop: 6,
    fontSize: 12,
    color: '#ffe5e5',
  },
  audioGuideButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  audioGuideButtonActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  descRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4,
    backgroundColor: 'transparent',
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
