import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Platform } from 'react-native';
import type { NativeTabOptions } from 'expo-router/unstable-native-tabs';
import type { SFSymbol } from 'sf-symbols-typescript';

import Colors from '@/constants/Colors';
import { GlobalAudioPlayer } from '@/components/GlobalAudioPlayer';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useLoading } from '@/context/LoadingContext';
import { useEffect } from 'react';

interface TabIconProps {
  title: string;
  sf: SFSymbol;
  name: React.ComponentProps<typeof Ionicons>['name'];
  selectedName?: React.ComponentProps<typeof Ionicons>['name'];
}

const TAB_ICON_COLOR = '#3e4852';
const TAB_ICON_SIZE = 24;
const tabIconSourceCache = new Map<string, ReturnType<typeof Ionicons.getImageSource>>();

function getTabIconSource(
  name: React.ComponentProps<typeof Ionicons>['name'],
  color: string
): ReturnType<typeof Ionicons.getImageSource> {
  const cacheKey = `${name}:${color}`;
  const cachedSource = tabIconSourceCache.get(cacheKey);

  if (cachedSource) {
    return cachedSource;
  }

  const source = Ionicons.getImageSource(name, TAB_ICON_SIZE, color);
  tabIconSourceCache.set(cacheKey, source);
  return source;
}

function getTabOptions({ title, sf, name, selectedName = name }: TabIconProps): NativeTabOptions {
  if (Platform.OS === 'ios') {
    return {
      title,
      icon: { sf },
      selectedIcon: { sf },
      selectedIconColor: Colors.light.tint,
    };
  }

  return {
    title,
    icon: { src: getTabIconSource(name, TAB_ICON_COLOR) },
    selectedIcon: { src: getTabIconSource(selectedName, Colors.light.tint) },
  };
}

export default function TabLayout() {
  const { hideLoading } = useLoading();
  const { stop: stopAudioPlayer } = useAudioPlayer();

  useEffect(() => {
    // Safety hide when tabs are mounted
    const timer = setTimeout(() => {
      hideLoading();
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPlayer();
    };
  }, [stopAudioPlayer]);

  return (
    <>
      <NativeTabs
        tintColor={Colors.light.tint}
        iconColor={{ default: '#3e4852', selected: Colors.light.tint }}
        labelStyle={{
          default: {
            color: '#3e4852',
            fontFamily: 'SNPro-Medium',
            fontSize: 11,
          },
          selected: {
            color: Colors.light.tint,
            fontFamily: 'SNPro-SemiBold',
            fontSize: 11,
          },
        }}
        backgroundColor={Platform.OS === 'ios' ? 'rgba(255,255,255,0.72)' : '#ffffff'}
        blurEffect={Platform.OS === 'ios' ? 'systemUltraThinMaterialLight' : undefined}
        shadowColor={Platform.OS === 'ios' ? 'rgba(0,0,0,0.08)' : undefined}
        minimizeBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        disableTransparentOnScrollEdge
        disableIndicator={Platform.OS === 'android'}
        labelVisibilityMode="labeled"
      >
        <NativeTabs.Trigger
          name="index"
          options={getTabOptions({
            title: 'Животные',
            sf: 'pawprint',
            name: 'paw-outline',
          })}
        />
        <NativeTabs.Trigger
          name="zoos"
          options={getTabOptions({
            title: 'Зоопарки',
            sf: 'map',
            name: 'map-outline',
          })}
        />
        <NativeTabs.Trigger
          name="two"
          options={getTabOptions({
            title: 'Профиль',
            sf: 'person.crop.circle',
            name: 'person-circle-outline',
          })}
        />
        <NativeTabs.Trigger
          name="favorites"
          options={getTabOptions({
            title: 'Избранное',
            sf: 'heart',
            name: 'heart-outline',
          })}
        />
        <NativeTabs.Trigger
          name="quiz"
          options={getTabOptions({
            title: 'Викторины',
            sf: 'questionmark.circle',
            name: 'help-circle-outline',
          })}
        />
      </NativeTabs>
      <GlobalAudioPlayer />
    </>
  );
}
