import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/Themed';
import { visitColors as color } from '@/components/VisitControls';
import { readVisits } from '@/utils/offlineVisit';

export function OfflineVisitLink({ iconOnly = false }: { iconOnly?: boolean }) {
  const router = useRouter();
  const [available, setAvailable] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    readVisits().then(items => { if (active) setAvailable(items.length > 0); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []));
  if (!available) return null;

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Офлайн-прогулки"
      onPress={() => router.push('/offline-walks')} style={iconOnly ? styles.icon : styles.button}>
      <Ionicons name="cloud-download-outline" size={20} color={color.green} />
      {!iconOnly && <Text style={styles.label}>Офлайн-прогулки</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  button: {
    backgroundColor: 'white', borderColor: color.border, borderWidth: 1, borderRadius: 8,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 44,
  },
  label: { color: color.green, fontFamily: 'SNPro-SemiBold', fontSize: 15 },
});
