import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

/** 같은 문구의 링크가 여러 개면 accessibilityLabel로 무엇의 링크인지 구별해 준다. */
type Props = { label: string; url: string; accessibilityLabel?: string };

export function ExternalLink({ label, url, accessibilityLabel = label }: Props) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={accessibilityLabel} onPress={() => Linking.openURL(url)} style={styles.link}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  label: { color: colors.ink, fontSize: 14, textDecorationLine: 'underline' },
});
