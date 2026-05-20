import { Stack } from 'expo-router';

export default function FavoritesLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: 'Избранное',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="zoos/[id]"
        options={{
          title: 'Зоопарк',
          headerShown: true,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
    </Stack>
  );
}
