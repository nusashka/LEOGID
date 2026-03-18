import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,

  ActivityIndicator,
  FlatList,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { isAuthenticated } from '@/api/auth';
import { useRouter } from 'expo-router';
import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
    let hasCachedData = false;
    try {
      const cached = await AsyncStorage.getItem('zoos_cache');
      if (cached) {
        setZoos(JSON.parse(cached));
        hasCachedData = true;
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await apiRequest<Zoo[]>('/zoo/');
      setZoos(data);
      await AsyncStorage.setItem('zoos_cache', JSON.stringify(data));
    } catch (e: any) {
      if (!hasCachedData) {
        setError(e.message || 'Не удалось загрузить зоопарки');
      }
    } finally {
      if (!hasCachedData || loading) {
        setLoading(false);
      }
    }
  };

  const handleSelectZoo = (zoo: Zoo) => {
    router.push({
      pathname: "/zoo/[id]",
      params: { id: zoo.id.toString(), zooData: JSON.stringify(zoo) }
    });
  };



  const getZooIconUrl = (filename: string | null) => {
    if (!filename) return null;
    return `${API_URL}/uploads/zoo_icons/${filename}`;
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

  return (
    <View style={styles.container}>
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

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 16,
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

});
