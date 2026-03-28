import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Image,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { useLoading } from '@/context/LoadingContext';

const { width, height } = Dimensions.get('window');

export const LoadingOverlay = () => {
  const { isLoading } = useLoading();
  const [visible, setVisible] = React.useState(isLoading);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isLoading) {
      setVisible(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }
  }, [isLoading, fadeAnim]);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        { opacity: fadeAnim },
      ]}
      pointerEvents={isLoading ? 'auto' : 'none'}
    >
      <View style={styles.content}>
        <Image
          source={require('../assets/images/leogid_logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color="#2DB744" style={styles.loader} />
      </View>
    </Animated.View>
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
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 200,
    height: 80,
    marginBottom: 20,
  },
  loader: {
    marginTop: 10,
  },
});
