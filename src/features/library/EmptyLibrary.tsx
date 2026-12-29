import { StyleSheet, Text, View } from 'react-native';

import { BookPile } from '@/components/BookPile';
import { colors, fonts, radius } from '@/theme';

import { Bookcase } from './Bookcase';
import type { LibraryFilter } from './libraryFilter';
import { SCREEN_PADDING } from './listStyles';
import { toBookcase } from './shelf';

/** 읽기 상태마다, 그런 책이 없을 때의 안내. */
export const EMPTY_TITLES: Record<LibraryFilter['status'], string> = {
  all: '아직 담은 책이 없어요',
  finished: '아직 다 읽은 책이 없어요',
  reading: '지금 읽는 책이 없어요',
  owned: '갖고만 있는 책이 없어요',
  want: '읽고 싶은 책이 없어요',
};

export function EmptyShelf() {
  return (
    <View style={styles.empty}>
      <View style={styles.message}>
        <Text style={styles.title}>아직 쌓은 책이 없어요</Text>
        <Text style={styles.hint}>다 읽은 책이 아래에서부터 한 권씩 쌓여요.</Text>
      </View>
      <BookPile isEmpty />
    </View>
  );
}

/** 책장 보기에서 아직 꽂은 책이 없을 때. 첫 책이 놓일 자리만 점선으로 그린다. */
export function EmptyBookcase() {
  return (
    <View style={styles.bookcase}>
      <EmptyMessage title="아직 꽂은 책이 없어요" hint="다 읽은 책이 왼쪽부터 한 권씩 꽂혀요." />
      <View accessibilityElementsHidden aria-hidden importantForAccessibility="no-hide-descendants" style={styles.shelf}>
        <Bookcase shelves={toBookcase([['slot']])} keyOf={(slot) => slot} renderBook={() => <View style={styles.slot} />} />
      </View>
    </View>
  );
}

/** 보여줄 책이 없을 때의 안내. */
export function EmptyMessage({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={[styles.message, styles.alone]}>
      <Text style={styles.title}>{title}</Text>
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

export function NoMatch({ hasPeriod }: { hasPeriod: boolean }) {
  return <EmptyMessage title="조건에 맞는 책이 없어요" hint={hasPeriod ? '다 읽은 날을 적은 책만 기간으로 찾을 수 있어요.' : undefined} />;
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1, justifyContent: 'flex-end', gap: 28, paddingTop: 32 },
  message: { gap: 6, paddingHorizontal: 24 },
  alone: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingTop: 24 },
  bookcase: { gap: 28 },
  shelf: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: SCREEN_PADDING },
  slot: { width: 32, height: 105, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.fieldBorder, borderRadius: radius },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  hint: { color: colors.inkMuted, fontSize: 16, lineHeight: 24 },
});
