import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BookCover, ProductLink, type SummaryBook } from '@/features/search/BookSummary';
import { colors } from '@/theme';

import { describeEntry } from './describeRecord';
import type { LibraryEntry } from './entry';

type Props = { entry: LibraryEntry; book: SummaryBook; width: number; onPress: () => void };

/** 표지를 늘어놓을 때의 책 한 권. */
export function CoverCell({ entry, book, width, onPress }: Props) {
  return (
    <View style={{ width }}>
      <Pressable accessibilityRole="button" accessibilityLabel={describeEntry(entry, book)} onPress={onPress} style={({ pressed }) => [styles.book, pressed && styles.pressed]}>
        <BookCover key={book.coverUrl} url={book.coverUrl} width={width} />
        <Text numberOfLines={2} style={styles.title}>{book.title}</Text>
        {book.author !== '' && <Text numberOfLines={1} style={styles.detail}>{book.author}</Text>}
        {entry.rating !== null && <Text style={styles.rating}>{`★ ${entry.rating}`}</Text>}
      </Pressable>
      <ProductLink book={book} label="예스24" />
    </View>
  );
}

const styles = StyleSheet.create({
  book: { gap: 2 },
  pressed: { opacity: 0.6 },
  title: { marginTop: 6, color: colors.ink, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  detail: { color: colors.inkMuted, fontSize: 13, lineHeight: 18 },
  rating: { color: colors.ink, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
});
