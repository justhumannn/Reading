import { StyleSheet } from 'react-native';

import { colors } from '@/theme';

export const MAX_WIDTH = 640;
export const SCREEN_PADDING = 24;

/** 책 목록을 보여주는 화면이 함께 쓰는 모양. */
export const listStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  body: { flexGrow: 1 },
  section: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: SCREEN_PADDING },
});
