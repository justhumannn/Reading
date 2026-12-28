import { StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/theme';

/** 아래 탭에서 여는 화면의 큰 제목. */
export function ScreenTitle({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={styles.title}>{children}</Text>;
}

const styles = StyleSheet.create({ title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 } });
