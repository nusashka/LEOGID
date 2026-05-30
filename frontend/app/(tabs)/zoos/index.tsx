import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { isAuthenticated } from '@/api/auth';
import { ZooPicker } from '@/components/ZooPicker';
import { TabAppBar } from '@/components/TabAppBar';
import { View } from '@/components/Themed';
import type { Zoo } from '@/types/animal';

export default function ZoosScreen() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      const auth = await isAuthenticated();
      if (!auth) {
        router.replace('/welcome');
        return;
      }

      setReady(true);
    };

    checkAuth();
  }, [router]);

  const handleOpenZoo = (zoo: Zoo) => {
    router.push({
      pathname: '/zoos/[id]',
      params: { id: zoo.id.toString(), zooData: JSON.stringify(zoo) },
    });
  };

  if (!ready) {
    return (
      <View style={styles.container}>
        <TabAppBar title="Зоопарки" />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" />
        </View>
      </View>
    );
  }

  return <ZooPicker mode="browse" onOpenZoo={handleOpenZoo} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
