import { Pressable, StyleSheet, View } from 'react-native';

import { BookSummary, ProductLink, type SummaryBook } from '@/features/search/BookSummary';

import { describeEntry, describeRecord } from './describeRecord';
import type { LibraryEntry } from './entry';

const COVER_WIDTH = 64;

export function EntryRow({ entry, book, onPress }: { entry: LibraryEntry; book: SummaryBook; onPress: () => void }) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={describeEntry(entry, book)}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <BookSummary key={book.coverUrl} book={{ ...book, publishedOn: null, pages: null }} coverWidth={COVER_WIDTH} note={describeRecord(entry)} />
      </Pressable>
      <ProductLink book={book} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  pressed: { opacity: 0.6 },
});
