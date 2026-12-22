import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Platform, Text } from 'react-native';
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
const ANDROID_TAB_LABEL_MARGIN_TOP = -4;
const tabIconSourceCache = new Map<string, ReturnType<typeof Ionicons.getImageSource>>();

const TAB_ITEMS: TabIconProps[] = [
  {
    title: 'Животные',
    sf: 'pawprint',
    name: 'paw-outline',
  },
  {
    title: 'Зоопарки',
    sf: 'map',
    name: 'map-outline',
  },
  {
    title: 'Профиль',
    sf: 'person.crop.circle',
    name: 'person-circle-outline',
  },
  {
    title: 'Избранное',
    sf: 'heart',
    name: 'heart-outline',
  },
  {
    title: 'Викторины',
    sf: 'questionmark.circle',
    name: 'help-circle-outline',
  },
];

const TAB_ROUTES = ['index', 'zoos', 'two', 'favorites', 'quiz'] as const;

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

function renderAndroidTabLabel(title: string) {
  return ({ focused, color }: { focused: boolean; color: string }) => (
    <Text
      style={{
        color,
        fontFamily: focused ? 'SNPro-SemiBold' : 'SNPro-Medium',
        fontSize: 11,
        marginTop: ANDROID_TAB_LABEL_MARGIN_TOP,
      }}
    >
      {title}
    </Text>
  );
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

  if (Platform.OS === 'android' || Platform.OS === 'web') {
    return (
      <>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: Colors.light.tint,
            tabBarInactiveTintColor: TAB_ICON_COLOR,
            tabBarLabelPosition: 'below-icon',
            tabBarStyle: {
              backgroundColor: '#ffffff',
            },
          }}
        >
          {TAB_ROUTES.map((routeName, index) => {
            const item = TAB_ITEMS[index];

            return (
              <Tabs.Screen
                key={routeName}
                name={routeName}
                options={{
                  title: item.title,
                  tabBarLabel: renderAndroidTabLabel(item.title),
                  tabBarIcon: ({ color, focused, size }) => (
                    <Ionicons
                      name={focused ? item.selectedName ?? item.name : item.name}
                      size={size}
                      color={color}
                    />
                  ),
                }}
              />
            );
          })}
        </Tabs>
        <GlobalAudioPlayer />
      </>
    );
  }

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
        labelVisibilityMode="labeled"
      >
        <NativeTabs.Trigger
          name="index"
          options={getTabOptions(TAB_ITEMS[0])}
        />
        <NativeTabs.Trigger
          name="zoos"
          options={getTabOptions(TAB_ITEMS[1])}
        />
        <NativeTabs.Trigger
          name="two"
          options={getTabOptions(TAB_ITEMS[2])}
        />
        <NativeTabs.Trigger
          name="favorites"
          options={getTabOptions(TAB_ITEMS[3])}
        />
        <NativeTabs.Trigger
          name="quiz"
          options={getTabOptions(TAB_ITEMS[4])}
        />
      </NativeTabs>
      <GlobalAudioPlayer />
    </>
  );
}
