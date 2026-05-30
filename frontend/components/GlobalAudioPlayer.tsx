import React, { useEffect } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  View as RNView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, View } from '@/components/Themed';
import { useAudioPlayer } from '@/context/AudioPlayerContext';

const UI_TEXT = {
  audioGuide: '\u0410\u0443\u0434\u0438\u043e\u0433\u0438\u0434',
  animal: '\u0416\u0438\u0432\u043e\u0442\u043d\u043e\u0435',
};

const AUTH_PATHS = new Set(['/welcome', '/login', '/register']);

const formatTime = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;

  return `${minutes}:${String(remainder).padStart(2, '0')}`;
};

export function GlobalAudioPlayer() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const {
    currentGuide,
    currentAnimal,
    isPlaying,
    isLoading,
    duration,
    position,
    error,
    togglePlayback,
    stop,
    seekBy,
  } = useAudioPlayer();

  const isAuthPath = AUTH_PATHS.has(pathname);

  useEffect(() => {
    if (isAuthPath && currentGuide) {
      stop();
    }
  }, [currentGuide, isAuthPath, stop]);

  if (!currentGuide || isAuthPath) {
    return null;
  }

  const progress = duration > 0 ? Math.min(position / duration, 1) : 0;

  return (
    <View
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom, 12) + 62,
        },
      ]}
      lightColor="transparent"
    >
      <View style={styles.card}>
        <RNView style={styles.topRow}>
          <RNView style={styles.meta}>
            <Text style={styles.kicker}>{UI_TEXT.audioGuide}</Text>
            <Text numberOfLines={1} style={styles.title}>
              {currentGuide.name}
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {currentAnimal?.name ?? UI_TEXT.animal}
            </Text>
            {error ? (
              <Text numberOfLines={1} style={styles.errorText}>
                {error}
              </Text>
            ) : null}
          </RNView>

          <RNView style={styles.actions}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => seekBy(-10)}
              activeOpacity={0.8}
            >
              <Ionicons name="play-back" size={18} color="#1f2937" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, styles.primaryButton]}
              onPress={togglePlayback}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isPlaying && !isLoading ? 'pause' : 'play'}
                size={20}
                color="#fff"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => seekBy(10)}
              activeOpacity={0.8}
            >
              <Ionicons name="play-forward" size={18} color="#1f2937" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={stop}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={18} color="#6b7280" />
            </TouchableOpacity>
          </RNView>
        </RNView>

        <RNView style={styles.progressTrack}>
          <RNView style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </RNView>

        <RNView style={styles.timeRow}>
          <Text style={styles.timeText}>{formatTime(position)}</Text>
          <Text style={styles.timeText}>
            {duration > 0 ? formatTime(duration) : '--:--'}
          </Text>
        </RNView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 100,
    elevation: 10,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  meta: {
    flex: 1,
  },
  kicker: {
    fontSize: 12,
    color: '#2DB744',
    fontFamily: 'SNPro-SemiBold',
    marginBottom: 2,
  },
  title: {
    fontSize: 16,
    color: '#111827',
    fontFamily: 'SNPro-SemiBold',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: '#6b7280',
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: '#dc3545',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  primaryButton: {
    backgroundColor: '#2DB744',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e5e7eb',
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#2DB744',
  },
  timeRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    color: '#6b7280',
  },
});
