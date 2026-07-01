import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type FadeInTrigger = string | number | boolean | null | undefined;

interface FadeInContentProps {
  children: React.ReactNode;
  triggerKey?: FadeInTrigger;
  duration?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}

export function FadeInContent({
  children,
  triggerKey,
  duration = 220,
  offsetY = 8,
  style,
}: FadeInContentProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(offsetY);

    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        useNativeDriver: true,
      }),
    ]);

    animation.start();

    return () => {
      animation.stop();
    };
  }, [duration, offsetY, opacity, translateY, triggerKey]);

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
