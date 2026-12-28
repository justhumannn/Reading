import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { OfflineScreen } from '@/features/auth/OfflineScreen';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import { watchAppFocus } from '@/lib/watchAppFocus';
import { colors, fonts } from '@/theme';

import pretendardExtraBold from '../../assets/fonts/Pretendard-ExtraBold.otf';

const queryClient = new QueryClient();
const clearCachedData = () => queryClient.clear();

export default function RootLayout() {
  const [isFontLoaded, fontError] = useFonts({ [fonts.heading]: pretendardExtraBold });
  useEffect(watchAppFocus, []);
  // 글꼴을 못 불러와도 시스템 글꼴로 앱을 쓸 수 있게 한다.
  if (!isFontLoaded && !fontError) return <View style={styles.loading} />;
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider onSignedOut={clearCachedData}>
        <StatusBar style="dark" />
        <RootNavigator />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { state: { status }, retry } = useSession();
  if (status === 'offline') return <OfflineScreen onRetry={retry} />;
  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.ink} />
      </View>
    );
  }
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ title: '책 찾기' }} />
        <Stack.Screen name="scan" options={{ title: '바코드로 찾기' }} />
        <Stack.Screen name="editions" options={{ title: '판본 고르기' }} />
        <Stack.Screen name="register" options={{ title: '직접 등록하기' }} />
        <Stack.Screen name="entry/[id]" options={{ title: '독서 기록' }} />
        <Stack.Screen name="edit-book/[id]" options={{ title: '책 정보 고치기' }} />
        <Stack.Screen name="places" options={{ title: '장소 둘러보기' }} />
        <Stack.Screen name="place/[id]" options={{ title: '이곳에서 읽은 책' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', backgroundColor: colors.shelf },
});

const screenOptions = {
  contentStyle: { backgroundColor: colors.shelf },
  headerBackButtonDisplayMode: 'minimal',
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.shelf },
  headerTintColor: colors.ink,
} as const;
