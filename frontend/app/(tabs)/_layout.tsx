import React from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Link, Tabs } from 'expo-router';
import { Pressable } from 'react-native';

import Colors from '@/constants/Colors';
import { GlobalAudioPlayer } from '@/components/GlobalAudioPlayer';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useLoading } from '@/context/LoadingContext';
import { useEffect } from 'react';

// You can explore the built-in icon families and icons on the web at https://icons.expo.fyi/
function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={28} style={{ marginBottom: -3 }} {...props} />;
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
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors.light.tint,

          // Disable the static render of the header on web
          // to prevent a hydration error in React Navigation v6.
          headerShown: useClientOnlyValue(false, true),
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Животные',
            tabBarIcon: ({ color }) => <TabBarIcon name="paw" color={color} />,
          }}
        />
        <Tabs.Screen
          name="zoos"
          options={{
            title: 'Зоопарки',
            tabBarIcon: ({ color }) => <TabBarIcon name="university" color={color} />,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="two"
          options={{
            title: 'Личный кабинет',
            tabBarIcon: ({ color }) => <TabBarIcon name="user" color={color} />,
            headerShown: false,
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Избранное',
            tabBarIcon: ({ color }) => <TabBarIcon name="heart" color={color} />,
          }}
        />
        <Tabs.Screen
          name="quiz"
          options={{
            title: 'Викторины',
            tabBarIcon: ({ color }) => <TabBarIcon name="question-circle" color={color} />,
          }}
        />
      </Tabs>
      <GlobalAudioPlayer />
    </>
  );
}
