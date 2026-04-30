import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  Animated,
} from 'react-native';
import { useLoading } from '@/context/LoadingContext';

export const LoadingOverlay = () => {
  const { isLoading } = useLoading();
  const [visible, setVisible] = React.useState(isLoading);
  const fadeAnim = useRef(new Animated.Value(isLoading ? 1 : 0)).current;

  useEffect(() => {
    if (isLoading) {
      setVisible(true);
      fadeAnim.stopAnimation();
      fadeAnim.setValue(1);
    } else {
      fadeAnim.stopAnimation();
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }
  }, [isLoading, fadeAnim]);

  if (!isLoading && !visible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { opacity: isLoading ? 1 : fadeAnim },
      ]}
      pointerEvents={isLoading ? 'auto' : 'none'}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    zIndex: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
