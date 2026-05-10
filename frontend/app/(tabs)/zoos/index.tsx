import React, { useEffect, useState, useMemo } from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,

  ActivityIndicator,
  FlatList,
  ScrollView,
} from 'react-native';

import { Text, View } from '@/components/Themed';
import { isAuthenticated } from '@/api/auth';
import { useRouter } from 'expo-router';
import { apiRequest } from '@/api/apiClient';
import { API_URL } from '@/constants/Config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '@/constants/Colors';
import { TabAppBar } from '@/components/TabAppBar';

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

export default function ZoosScreen() {
  const router = useRouter();
  const [zoos, setZoos] = useState<Zoo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);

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

  const cities = useMemo(() => {
    const uniqueCities = new Map<number, Classifier>();
    zoos.forEach(z => {
      if (z.city && z.city.id) {
        uniqueCities.set(z.city.id, z.city);
      }
    });
    return Array.from(uniqueCities.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [zoos]);

  const filteredZoos = useMemo(() => {
    return zoos.filter(z => {
      return selectedCityId ? z.city.id === selectedCityId : true;
    });
  }, [zoos, selectedCityId]);

  const handleSelectZoo = (zoo: Zoo) => {
    router.push({
      pathname: "/zoos/[id]",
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
      <TabAppBar title="Зоопарки" />
      <View style={styles.header}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity 
            style={[styles.filterChip, selectedCityId === null && styles.filterChipActive]}
            onPress={() => setSelectedCityId(null)}
          >
            <Text style={[styles.filterChipText, selectedCityId === null && styles.filterChipTextActive]}>Все города</Text>
          </TouchableOpacity>
          {cities.map(c => (
            <TouchableOpacity 
              key={c.id}
              style={[styles.filterChip, selectedCityId === c.id && styles.filterChipActive]}
              onPress={() => setSelectedCityId(c.id)}
            >
              <Text style={[styles.filterChipText, selectedCityId === c.id && styles.filterChipTextActive]}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading && zoos.length === 0 ? (
        <ActivityIndicator size="large" style={styles.loader} color={Colors.light.tint} />
      ) : error && zoos.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchZoos}>
            <Text style={styles.retryButtonText}>Повторить</Text>
          </TouchableOpacity>
        </View>
      ) : filteredZoos.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.emptyText}>Зоопарков не найдено</Text>
        </View>
      ) : (
        <FlatList
          data={filteredZoos}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderZooItem}
          contentContainerStyle={styles.list}
          style={styles.flatList}
          onRefresh={fetchZoos}
          refreshing={loading}
        />
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  filterScroll: {
    paddingHorizontal: 12,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterChipActive: {
    backgroundColor: 'rgba(45, 183, 68, 0.12)',
    borderColor: Colors.light.tint,
  },
  filterChipText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: Colors.light.tint,
    fontWeight: '700',
  },
  flatList: {
    width: '100%',
  },
  list: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.1)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  cardRow: {
    flexDirection: 'row',
  },
  cardInfo: {
    flex: 1,
  },
  zooIcon: {
    width: 60,
    height: 60,
    borderRadius: 15,
    marginRight: 16,
  },
  iconPlaceholder: {
    backgroundColor: '#f0f0f0',
  },
  zooName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#000',
  },
  zooCity: {
    fontSize: 14,
    color: '#888',
    marginBottom: 6,
  },
  zooDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: '#555',
  },
  loader: {
    marginTop: 40,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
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
    backgroundColor: Colors.light.tint,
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
