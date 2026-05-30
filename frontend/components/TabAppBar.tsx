import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Themed';

interface TabAppBarProps {
  title: string;
  right?: React.ReactNode;
}

export const TabAppBar: React.FC<TabAppBarProps> = ({ title, right }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.12)',
  },
  content: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  title: {
    color: '#111',
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'SNPro-SemiBold',
    textAlign: 'center',
  },
  right: {
    position: 'absolute',
    right: 16,
    bottom: 10,
    backgroundColor: 'transparent',
  },
});
