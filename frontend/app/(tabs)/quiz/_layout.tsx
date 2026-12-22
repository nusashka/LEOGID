import { Stack } from 'expo-router';

export default function QuizLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="personal" options={{ title: 'Моя викторина', headerBackButtonDisplayMode: 'minimal' }} />
      <Stack.Screen
        name="[id]"
        options={{
          title: 'Викторина',
          headerShown: true,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      <Stack.Screen
        name="results"
        options={{
          title: 'Результаты викторины',
          headerShown: true,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
    </Stack>
  );
}
