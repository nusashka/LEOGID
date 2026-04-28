import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Icon, Label, NativeTabs, VectorIcon } from 'expo-router/unstable-native-tabs';
import { Platform } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import Colors from '@/constants/Colors';
import { GlobalAudioPlayer } from '@/components/GlobalAudioPlayer';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useLoading } from '@/context/LoadingContext';
import { useEffect } from 'react';

interface TabIconProps {
  sf: SFSymbol;
  selectedSf: SFSymbol;
  android: React.ComponentProps<typeof Ionicons>['name'];
  androidSelected: React.ComponentProps<typeof Ionicons>['name'];
}

function TabIcon(props: TabIconProps) {
  return (
    <Icon
      selectedColor={Colors.light.tint}
      sf={{ default: props.sf, selected: props.selectedSf }}
      androidSrc={{
        default: <VectorIcon family={Ionicons} name={props.android} />,
        selected: <VectorIcon family={Ionicons} name={props.androidSelected} />,
      }}
    />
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
        >
          <TabIcon
            sf="pawprint"
            selectedSf="pawprint.fill"
            android="paw-outline"
            androidSelected="paw"
          />
          <Label>Животные</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger
          name="zoos"
        >
          <TabIcon
            sf="building.columns"
            selectedSf="building.columns.fill"
            android="business-outline"
            androidSelected="business"
          />
          <Label>Зоопарки</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger
          name="two"
        >
          <TabIcon
            sf="person"
            selectedSf="person.fill"
            android="person-outline"
            androidSelected="person"
          />
          <Label>Личный кабинет</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger
          name="favorites"
        >
          <TabIcon
            sf="heart"
            selectedSf="heart.fill"
            android="heart-outline"
            androidSelected="heart"
          />
          <Label>Избранное</Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger
          name="quiz"
        >
          <TabIcon
            sf="questionmark.circle"
            selectedSf="questionmark.circle.fill"
            android="help-circle-outline"
            androidSelected="help-circle"
          />
          <Label>Викторины</Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <GlobalAudioPlayer />
    </>
  );
}
