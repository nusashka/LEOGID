import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  Alert,
  FlatList,
  ActivityIndicator,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { removeToken, isAuthenticated } from '@/api/auth';
import { useRouter } from 'expo-router';
import { apiRequest } from '@/api/apiClient';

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
  icon_filename: string | null;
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

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const auth = await isAuthenticated();
    if (!auth) {
      router.replace('/login');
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
            router.replace('/login');
          },
        },
      ]
    );
  };

  const renderZooItem = ({ item }: { item: Zoo }) => (
    <TouchableOpacity onPress={() => setSelectedZoo(item)} activeOpacity={0.7}>
      <View style={styles.card}>
        <Text style={styles.zooName}>{item.name}</Text>
        <Text style={styles.zooCity}>{item.city.name}</Text>
        {item.description ? (
          <Text style={styles.zooDescription}>
            {truncateDescription(item.description)}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );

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

      {/* Zoo Detail Modal */}
      <Modal
        visible={selectedZoo !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedZoo(null)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSelectedZoo(null)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            {selectedZoo && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.detailName}>{selectedZoo.name}</Text>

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

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setSelectedZoo(null)}
                >
                  <Text style={styles.closeButtonText}>Закрыть</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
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
  /* Modal styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
  },
  detailName: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#000',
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
  closeButton: {
    marginTop: 20,
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 32,
    backgroundColor: '#2f95dc',
    borderRadius: 8,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
