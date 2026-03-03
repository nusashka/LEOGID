import React, { useEffect, useState, useCallback } from 'react';
import { StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Text, View } from '@/components/Themed';
import { fetchMe, fetchAgeCategoryName, UserProfile } from '@/api/user';
import { getRefreshToken } from '@/api/auth';

export default function ProfileScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [ageCategoryName, setAgeCategoryName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);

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
        <View style={styles.card}>
          <Text style={styles.label}>Никнейм</Text>
          <Text style={styles.value}>Гость</Text>
        </View>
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

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>Никнейм</Text>
        <Text style={styles.value}>{profile?.username}</Text>

        <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />

        <Text style={styles.label}>Почта</Text>
        <Text style={styles.value}>{profile?.email}</Text>

        <View style={styles.separator} lightColor="#eee" darkColor="rgba(255,255,255,0.1)" />

        <Text style={styles.label}>Возрастная категория</Text>
        <Text style={styles.value}>{ageCategoryName}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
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
});
