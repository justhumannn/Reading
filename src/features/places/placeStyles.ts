import { StyleSheet } from 'react-native';

import { colors, fonts } from '@/theme';

/** 장소를 고르고, 만들고, 둘러보는 화면이 함께 쓰는 모양. */
export const placeStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 },
  credit: { color: colors.inkMuted, fontSize: 14, lineHeight: 20, marginTop: 12 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
