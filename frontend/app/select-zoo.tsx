import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ZooPicker } from '@/components/ZooPicker';
import { useZooSelection } from '@/context/ZooSelectionContext';
import type { Zoo } from '@/types/animal';

export default function SelectZooScreen() {
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { selectedZoo, selectZoo } = useZooSelection();

  const handleConfirmSelection = async (zoo: Zoo) => {
    await selectZoo(zoo);

    router.replace(returnTo === 'profile' ? '/(tabs)/two' : '/(tabs)');
  };

  return (
    <ZooPicker
      mode="select"
      selectedZoo={selectedZoo}
      onConfirmSelection={handleConfirmSelection}
    />
  );
}
