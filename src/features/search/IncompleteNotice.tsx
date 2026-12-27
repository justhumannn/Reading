import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors } from '@/theme';

/** 서점 조회가 일부 실패했을 때. 리커버가 빠졌을 수 있는데 이것뿐이라고 믿게 하면 안 된다. */
export function IncompleteNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <View>
      <Text style={styles.text}>서점 연결이 불안정해서 빠진 판본이 있을 수 있어요.</Text>
      <Button variant="plain" label="다시 시도" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({ text: { color: colors.ink, fontSize: 15, lineHeight: 22 } });
