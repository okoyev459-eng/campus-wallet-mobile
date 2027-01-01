import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';
import { colors } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';

export default function AppLayout() {
  const { session, isHydrating } = useAuth();

  if (isHydrating) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }
  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    />
  );
}
