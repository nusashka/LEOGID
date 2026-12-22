import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Text } from '@/components/Themed';
import Colors from '@/constants/Colors';

const palette = Colors.light;
export const visitColors = {
  green: palette.actionText,
  accent: palette.action,
  mint: palette.actionSurface,
  ink: '#111111',
  muted: palette.muted,
  border: palette.border,
  surface: palette.surface,
  danger: palette.danger,
};

type Props = {
  title: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  accent?: boolean;
  iconOnly?: boolean;
  busy?: boolean;
};

export function VisitAction({
  title, icon, onPress, disabled = false, secondary = false, accent = false,
  iconOnly = false, busy = false,
}: Props) {
  const reduceMotion = useReducedMotion();
  const sweep = useRef(new Animated.Value(0)).current;
  const animated = accent && !secondary && !disabled && !busy;
  const ink = disabled ? palette.muted : secondary ? palette.actionText : palette.actionInk;

  useEffect(() => () => sweep.stopAnimation(), [sweep]);

  function shimmer() {
    if (!animated || reduceMotion) return;
    sweep.stopAnimation();
    sweep.setValue(0);
    Animated.timing(sweep, {
      toValue: 1, duration: 580, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={shimmer}
      onHoverIn={shimmer}
      onFocus={shimmer}
      style={(state) => [
        styles.action, secondary && styles.secondary, iconOnly && styles.iconOnly,
        disabled && styles.disabled, state.pressed && styles.pressed,
        'focused' in state && state.focused === true && styles.focus,
      ]}>
      {animated && <>
        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
          colors={[palette.tint, palette.action]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        {!reduceMotion && <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.sweep, {
            opacity: sweep.interpolate({ inputRange: [0, .28, .76, 1], outputRange: [0, 1, .9, 0] }),
            transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-100, 520] }) }],
          }]}>
            <LinearGradient style={StyleSheet.absoluteFill}
              colors={['#FFFFFF00', '#FFFFFF32', '#FFFFFF00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
          </Animated.View>
        </View>}
      </>}
      {busy ? <ActivityIndicator size="small" color={ink} />
        : icon ? <Ionicons name={icon} size={20} color={ink} /> : null}
      {!iconOnly && <Text style={[styles.label, { color: ink }]}>{title}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    minHeight: 48, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: 8, borderRadius: 24,
    backgroundColor: palette.action, overflow: 'hidden',
  },
  iconOnly: { width: 48, height: 48, padding: 0 },
  secondary: { backgroundColor: palette.actionSurface },
  disabled: { backgroundColor: '#EBEFEC' },
  pressed: { opacity: .78, transform: [{ scale: .988 }] },
  focus: { outlineColor: palette.actionText, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
  label: { fontFamily: 'SNPro-Bold', fontSize: 16, lineHeight: 20, flexShrink: 1, textAlign: 'center' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 96 },
});
