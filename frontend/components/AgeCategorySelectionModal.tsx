import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import type { AgeCategory } from '@/api/classifiers';
import { PlatformModal } from '@/components/PlatformModal';

interface AgeCategorySelectionModalProps {
  visible: boolean;
  categories: AgeCategory[];
  selectedId: number | null;
  loading?: boolean;
  error?: string | null;
  submitting?: boolean;
  closeAnimationDisabled?: boolean;
  confirmLabel?: string;
  helperText?: string;
  onSelect: (id: number) => void;
  onConfirm: () => void;
  onRequestClose: () => void;
  onRetry?: () => void;
}

export function AgeCategorySelectionModal({
  visible,
  categories,
  selectedId,
  loading = false,
  error = null,
  submitting = false,
  closeAnimationDisabled = false,
  confirmLabel = 'Продолжить',
  helperText = 'Выбор можно изменить в настройках',
  onSelect,
  onConfirm,
  onRequestClose,
  onRetry,
}: AgeCategorySelectionModalProps) {
  const insets = useSafeAreaInsets();
  const canConfirm = selectedId != null && !loading && !error && !submitting;
  const contentTopPadding = Math.max(insets.top + 40, 76);
  const footerBottomPadding = 28 + insets.bottom;
  const backGesture = Gesture.Pan()
    .hitSlop({ left: 0, width: 32 })
    .activeOffsetX(18)
    .failOffsetY([-18, 18])
    .onEnd((event) => {
      if (event.translationX > 72 || event.velocityX > 650) {
        runOnJS(onRequestClose)();
      }
    });

  return (
    <PlatformModal
      visible={visible}
      animationType={closeAnimationDisabled ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={onRequestClose}
    >
      <GestureDetector gesture={backGesture}>
        <View style={styles.safeArea}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
          <View style={[styles.content, { paddingTop: contentTopPadding }]}>
            <Text style={styles.title}>Укажите возраст</Text>

            {loading ? (
              <View style={styles.stateContainer}>
                <ActivityIndicator color="#0AB64F" size="large" />
                <Text style={styles.stateText}>Загружаем категории...</Text>
              </View>
            ) : error ? (
              <View style={styles.stateContainer}>
                <Text style={styles.errorText}>Не удалось загрузить возрастные категории</Text>
                {!!onRetry && (
                  <Pressable style={styles.retryButton} onPress={onRetry}>
                    <Text style={styles.retryButtonText}>Повторить</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              <FlatList
                data={categories}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => {
                  const selected = selectedId === item.id;

                  return (
                    <View style={styles.cardShadow}>
                      <Pressable
                        style={({ pressed }) => [
                          styles.card,
                          selected && styles.cardSelected,
                          pressed && styles.cardPressed,
                        ]}
                        onPress={() => onSelect(item.id)}
                      >
                        <View style={styles.thumbnail} />
                        <View style={styles.cardText}>
                          <Text style={styles.cardTitle}>{item.label}</Text>
                          {!!item.description && (
                            <Text style={styles.cardDescription}>{item.description}</Text>
                          )}
                        </View>
                        <View style={[styles.radio, selected && styles.radioSelected]}>
                          {selected && <FontAwesome name="check" size={12} color="#FFFFFF" />}
                        </View>
                      </Pressable>
                    </View>
                  );
                }}
              />
            )}
          </View>

          <View style={[styles.footer, { paddingBottom: footerBottomPadding }]}>
            <Text style={styles.helperText}>{helperText}</Text>
            <Pressable
              style={({ pressed }) => [
                styles.confirmButton,
                canConfirm ? styles.confirmButtonActive : styles.confirmButtonDisabled,
                pressed && canConfirm && styles.confirmButtonPressed,
              ]}
              onPress={onConfirm}
              disabled={!canConfirm}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmButtonText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </GestureDetector>
    </PlatformModal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 6,
  },
  title: {
    color: '#000000',
    fontFamily: 'SNPro-Bold',
    fontSize: 26,
    lineHeight: 32,
    marginBottom: 26,
    marginHorizontal: 8,
  },
  listContent: {
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 14,
  },
  cardShadow: {
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.08)',
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2.5,
  },
  card: {
    minHeight: 106,
    backgroundColor: '#FFFFFF',
    borderColor: 'transparent',
    borderRadius: 12,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  cardSelected: {
    borderColor: '#08B54E',
  },
  cardPressed: {
    opacity: 0.92,
  },
  thumbnail: {
    width: 86,
    height: 86,
    backgroundColor: '#D9D9D9',
    borderRadius: 8,
  },
  cardText: {
    flex: 1,
    justifyContent: 'center',
    marginLeft: 18,
    paddingRight: 10,
  },
  cardTitle: {
    color: '#000000',
    fontFamily: 'SNPro-Bold',
    fontSize: 19,
    lineHeight: 23,
    marginBottom: 4,
  },
  cardDescription: {
    color: '#000000',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 14,
    lineHeight: 17,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#D1D7DE',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
    marginRight: 18,
  },
  radioSelected: {
    backgroundColor: '#08B54E',
    borderColor: '#08B54E',
  },
  footer: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    paddingTop: 4,
    backgroundColor: '#FFFFFF',
  },
  helperText: {
    color: '#D2D2D2',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 27,
  },
  confirmButton: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonActive: {
    backgroundColor: '#08B54E',
  },
  confirmButtonDisabled: {
    backgroundColor: '#82D8A1',
  },
  confirmButtonPressed: {
    backgroundColor: '#007333',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 14,
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
  stateText: {
    color: '#777777',
    fontFamily: 'SNPro-Regular',
    fontSize: 15,
    marginTop: 14,
  },
  errorText: {
    color: '#DC3545',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#0AB64F',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 14,
  },
});
