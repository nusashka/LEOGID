import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  Alert,
  FlatList,
  ActivityIndicator,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, View } from '@/components/Themed';
import { removeToken, isAuthenticated } from '@/api/auth';
import { useRouter } from 'expo-router';
import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';

interface Classifier {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

interface Zoo {
  id: number;
  name: string;
  phone_num: string;
  contact_info: Record<string, any> | null;
  description: string | null;
  city: Classifier;
  street: Classifier;
  house: Classifier;
  icon_filepath: string | null;
  created_at: string;
}

interface Animal {
  id: number;
  kind: string;
  name: string;
  description: Record<string, any> | null;
  description_short: string | null;
  zoo_id: number;
  icon_filepath: string | null;
  created_at: string;
}

const MAX_DESCRIPTION_LENGTH = 100;

function truncateDescription(text: string | null): string {
  if (!text) return '';
  if (text.length <= MAX_DESCRIPTION_LENGTH) return text;
  return text.slice(0, MAX_DESCRIPTION_LENGTH) + '…';
}

export default function TabOneScreen() {
  const router = useRouter();
  const [zoos, setZoos] = useState<Zoo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedZoo, setSelectedZoo] = useState<Zoo | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [animalsLoading, setAnimalsLoading] = useState(false);
  const [animalsError, setAnimalsError] = useState<string | null>(null);
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const auth = await isAuthenticated();
    if (!auth) {
      router.replace('/welcome');
    } else {
      fetchZoos();
    }
  };

  const fetchZoos = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<Zoo[]>('/zoo/');
      setZoos(data);
    } catch (e: any) {
      setError(e.message || 'Не удалось загрузить зоопарки');
    } finally {
      setLoading(false);
    }
  };

  const fetchAnimals = async (zooId: number) => {
    try {
      setAnimalsLoading(true);
      setAnimalsError(null);
      const data = await apiRequest<Animal[]>(`/animals/?zoo_id=${zooId}`);
      setAnimals(data);
    } catch (e: any) {
      setAnimalsError(e.message || 'Не удалось загрузить животных');
    } finally {
      setAnimalsLoading(false);
    }
  };

  const handleSelectZoo = (zoo: Zoo) => {
    setSelectedZoo(zoo);
    setAnimals([]);
    fetchAnimals(zoo.id);
  };

  const handleCloseZoo = () => {
    setSelectedZoo(null);
    setAnimals([]);
    setAnimalsError(null);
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

  const getZooIconUrl = (filename: string | null) => {
    if (!filename) return null;
    return `${API_URL}/uploads/zoo_icons/${filename}`;
  };

  const getAnimalIconUrl = (filename: string | null) => {
    if (!filename) return null;
    return `${API_URL}/uploads/animal_icons/${filename}`;
  };

  const renderZooItem = ({ item }: { item: Zoo }) => (
    <TouchableOpacity onPress={() => handleSelectZoo(item)} activeOpacity={0.7}>
      <View style={styles.card}>
        <View style={styles.cardRow}>
          {item.icon_filepath ? (
            <Image
              source={{ uri: getZooIconUrl(item.icon_filepath)! }}
              style={styles.zooIcon}
            />
          ) : (
            <View style={[styles.zooIcon, styles.iconPlaceholder]} />
          )}
          <View style={styles.cardInfo}>
            <Text style={styles.zooName}>{item.name}</Text>
            <Text style={styles.zooCity}>{item.city.name}</Text>
            {item.description ? (
              <Text style={styles.zooDescription}>
                {truncateDescription(item.description)}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderAnimalItem = ({ item }: { item: Animal }) => (
    <TouchableOpacity onPress={() => setSelectedAnimal(item)} activeOpacity={0.7}>
      <View style={styles.animalCard}>
        <View style={styles.cardRow}>
          {item.icon_filepath ? (
            <Image
              source={{ uri: getAnimalIconUrl(item.icon_filepath)! }}
              style={styles.animalIcon}
            />
          ) : (
            <View style={[styles.animalIcon, styles.iconPlaceholder]} />
          )}
          <View style={styles.cardInfo}>
            <Text style={styles.animalName}>{item.name}</Text>
            <Text style={styles.animalKind}>{item.kind}</Text>
            {item.description_short ? (
              <Text style={styles.animalDescription}>
                {truncateDescription(item.description_short)}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  return (
    <View style={styles.container}>
      <View
        style={styles.separator}
        lightColor="#eee"
        darkColor="rgba(255,255,255,0.1)"
      />

      {loading ? (
        <ActivityIndicator size="large" style={styles.loader} />
      ) : error ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchZoos}>
            <Text style={styles.retryButtonText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      ) : zoos.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.emptyText}>Зоопарков пока нет</Text>
        </View>
      ) : (
        <FlatList
          data={zoos}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderZooItem}
          contentContainerStyle={styles.list}
          style={styles.flatList}
        />
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>Выйти</Text>
      </TouchableOpacity>

      {/* Zoo Detail Full-Screen Modal */}
      <Modal
        visible={selectedZoo !== null}
        animationType="slide"
        transparent={false}
        onRequestClose={handleCloseZoo}
      >
        <SafeAreaView style={styles.modalContainer}>
          {selectedZoo && (
            <>
              {/* Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={handleCloseZoo} style={styles.backButton}>
                  <Text style={styles.backButtonText}>← Назад</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {selectedZoo.name}
                </Text>
                <View style={styles.headerSpacer} />
              </View>

              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {/* Zoo Info */}
                <View style={styles.zooInfoSection}>
                  {selectedZoo.icon_filepath && (
                    <Image
                      source={{ uri: getZooIconUrl(selectedZoo.icon_filepath)! }}
                      style={styles.zooDetailIcon}
                    />
                  )}

                  <Text style={styles.detailCity}>{selectedZoo.city.name}</Text>

                  {selectedZoo.description ? (
                    <Text style={styles.detailDescription}>
                      {selectedZoo.description}
                    </Text>
                  ) : null}

                  <Text style={styles.detailLabel}>Контактная информация:</Text>
                  <Text style={styles.detailValue}>{selectedZoo.phone_num}</Text>

                  <Text style={styles.detailLabel}>Адрес:</Text>
                  <Text style={styles.detailValue}>
                    {selectedZoo.city.name}, {selectedZoo.street.name}, {selectedZoo.house.name}
                  </Text>
                </View>

                {/* Animals Section */}
                <View style={styles.animalsSection}>
                  <Text style={styles.animalsSectionTitle}>Животные</Text>

                  {animalsLoading ? (
                    <ActivityIndicator size="large" style={styles.loader} />
                  ) : animalsError ? (
                    <View style={styles.centerContent}>
                      <Text style={styles.errorText}>{animalsError}</Text>
                      <TouchableOpacity
                        style={styles.retryButton}
                        onPress={() => fetchAnimals(selectedZoo.id)}
                      >
                        <Text style={styles.retryButtonText}>Повторить</Text>
                      </TouchableOpacity>
                    </View>
                  ) : animals.length === 0 ? (
                    <Text style={styles.emptyText}>Животных пока нет</Text>
                  ) : (
                    animals.map((animal) => (
                      <View key={animal.id}>
                        {renderAnimalItem({ item: animal })}
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            </>
          )}

          {/* Animal Detail Modal — nested inside zoo modal */}
          <Modal
            visible={selectedAnimal !== null}
            animationType="fade"
            transparent={true}
            onRequestClose={() => setSelectedAnimal(null)}
          >
            <Pressable
              style={styles.animalModalOverlay}
              onPress={() => setSelectedAnimal(null)}
            >
              <Pressable
                style={styles.animalModalContent}
                onPress={(e) => e.stopPropagation()}
              >
                {selectedAnimal && (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    {selectedAnimal.icon_filepath ? (
                      <Image
                        source={{ uri: getAnimalIconUrl(selectedAnimal.icon_filepath)! }}
                        style={styles.animalDetailIcon}
                      />
                    ) : (
                      <View style={[styles.animalDetailIcon, styles.iconPlaceholder]} />
                    )}

                    <Text style={styles.animalDetailName}>{selectedAnimal.name}</Text>
                    <Text style={styles.animalDetailKind}>{selectedAnimal.kind}</Text>

                    {selectedAnimal.description_short ? (
                      <>
                        <Text style={styles.detailLabel}>Краткое описание:</Text>
                        <Text style={styles.detailValue}>{selectedAnimal.description_short}</Text>
                      </>
                    ) : null}

                    {selectedAnimal.description && Object.keys(selectedAnimal.description).length > 0 ? (
                      <>
                        <Text style={styles.detailLabel}>Подробная информация:</Text>
                        {Object.entries(selectedAnimal.description).map(([key, value]) => (
                          <View key={key} style={styles.descriptionRow}>
                            <Text style={styles.descriptionKey}>{key}:</Text>
                            <Text style={styles.descriptionValue}>{String(value)}</Text>
                          </View>
                        ))}
                      </>
                    ) : null}

                    <Text style={styles.animalDetailDate}>
                      Добавлено: {formatDate(selectedAnimal.created_at)}
                    </Text>

                    <TouchableOpacity
                      style={styles.closeAnimalButton}
                      onPress={() => setSelectedAnimal(null)}
                    >
                      <Text style={styles.closeAnimalButtonText}>Закрыть</Text>
                    </TouchableOpacity>
                  </ScrollView>
                )}
              </Pressable>
            </Pressable>
          </Modal>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 16,
  },
  separator: {
    marginVertical: 16,
    height: 1,
    width: '80%',
  },
  flatList: {
    width: '100%',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  card: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.2)',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  zooIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  iconPlaceholder: {
    backgroundColor: 'rgba(150,150,150,0.15)',
  },
  zooName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  zooCity: {
    fontSize: 14,
    color: '#888',
    marginBottom: 6,
  },
  zooDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  loader: {
    marginTop: 40,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#dc3545',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    backgroundColor: '#2f95dc',
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
  logoutButton: {
    marginVertical: 16,
    paddingVertical: 12,
    paddingHorizontal: 30,
    backgroundColor: '#dc3545',
    borderRadius: 8,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  /* Full-screen modal styles */
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150,150,150,0.2)',
    backgroundColor: '#fff',
  },
  backButton: {
    paddingVertical: 4,
    paddingRight: 12,
  },
  backButtonText: {
    fontSize: 16,
    color: '#2f95dc',
    fontWeight: '600',
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 60,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    paddingBottom: 40,
  },
  /* Zoo info in modal */
  zooInfoSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150,150,150,0.15)',
  },
  zooDetailIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignSelf: 'center',
    marginBottom: 16,
  },
  detailCity: {
    fontSize: 16,
    color: '#888',
    marginBottom: 12,
  },
  detailDescription: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 8,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 15,
    color: '#333',
    marginBottom: 8,
  },
  /* Animals section */
  animalsSection: {
    padding: 16,
  },
  animalsSectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 16,
  },
  animalCard: {
    padding: 14,
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.2)',
    backgroundColor: '#fff',
  },
  animalIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginRight: 12,
  },
  animalName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#000',
  },
  animalKind: {
    fontSize: 13,
    color: '#888',
    marginBottom: 4,
  },
  animalDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: '#555',
  },
  /* Animal detail modal styles */
  animalModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  animalModalContent: {
    width: '90%',
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
  },
  animalDetailIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignSelf: 'center',
    marginBottom: 16,
  },
  animalDetailName: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#000',
    marginBottom: 4,
  },
  animalDetailKind: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    marginBottom: 16,
  },
  descriptionRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4,
  },
  descriptionKey: {
    fontSize: 14,
    fontWeight: '600',
    color: '#444',
    marginRight: 6,
  },
  descriptionValue: {
    fontSize: 14,
    color: '#555',
    flex: 1,
  },
  animalDetailDate: {
    fontSize: 13,
    color: '#aaa',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  closeAnimalButton: {
    marginTop: 12,
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 32,
    backgroundColor: '#2f95dc',
    borderRadius: 8,
  },
  closeAnimalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
