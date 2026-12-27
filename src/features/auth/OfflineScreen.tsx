import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, fonts } from '@/theme';

export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>인터넷에 연결되지 않았어요</Text>
      <Text style={styles.hint}>로그인은 유지되고 있어요. 연결을 확인한 뒤 다시 시도해 주세요.</Text>
      <Button label="다시 시도" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 16, paddingHorizontal: 28, backgroundColor: colors.shelf },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 28, lineHeight: 40 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
