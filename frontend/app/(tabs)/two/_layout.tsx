import React from 'react';
import { Stack } from 'expo-router';

export default function ProfileLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'Личный кабинет',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="my-quizzes"
        options={{
          title: 'Мои викторины',
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
    </Stack>
  );
}
