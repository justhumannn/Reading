import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenTitle } from '@/components/ScreenTitle';
import { BookSummary, ProductLink, type SummaryBook } from '@/features/search/BookSummary';
import { SourceCredit } from '@/features/search/SourceCredit';
import { colors } from '@/theme';

import { describeEntry, describeRecord } from './describeRecord';
import { EmptyMessage } from './EmptyLibrary';
import type { LibraryEntry } from './entry';
import { EntryListStatus } from './EntryListStatus';
import type { LibraryQuery } from './libraryFilter';
import { listStyles } from './listStyles';
import { useEntryList } from './useEntryList';

const REVIEWED: LibraryQuery = { status: null, genre: null, from: null, to: null, hasReview: true };
const COVER_WIDTH = 56;
/** 긴 독후감은 앞부분만 보여주고, 누르면 기록에서 모두 읽는다. */
const PREVIEW_LINES = 5;
const SPOKEN_LENGTH = 100;

const toSpoken = (review: string) => (review.length > SPOKEN_LENGTH ? `${review.slice(0, SPOKEN_LENGTH)}…` : review);

/** 내가 쓴 독후감을 모아 본다. */
export function ReviewsScreen({ onOpenEntry }: { onOpenEntry: (entryId: string) => void }) {
  const { entries, total, hasLoaded, books, sources, loadMore, hasError, isLoading, hasBookError, retry, retryBooks } = useEntryList(REVIEWED);
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={listStyles.screen}>
      <FlatList
        testID="review-entries"
        data={entries}
        keyExtractor={({ id }) => id}
        contentContainerStyle={listStyles.body}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={[listStyles.section, styles.header]}>
            <ScreenTitle>기록</ScreenTitle>
            {total !== undefined && total > 0 && <Text style={styles.total}>{`독후감 ${total}편`}</Text>}
          </View>
        }
        ListEmptyComponent={hasLoaded ? <EmptyMessage title="아직 쓴 독후감이 없어요" hint="서재에서 책을 골라 독후감을 쓰면 여기에 모여요." /> : undefined}
        renderItem={({ item, index }) => {
          const book = books[index];
          return book ? <ReviewRow entry={item} book={book} onPress={() => onOpenEntry(item.id)} /> : null;
        }}
        ListFooterComponent={
          <View style={listStyles.section}>
            <EntryListStatus hasError={hasError} isLoading={isLoading} hasBookError={hasBookError} retry={retry} retryBooks={retryBooks} />
            {sources.length > 0 && <SourceCredit books={sources} />}
          </View>
        }
      />
    </SafeAreaView>
  );
}

function ReviewRow({ entry, book, onPress }: { entry: LibraryEntry; book: SummaryBook; onPress: () => void }) {
  return (
    <View style={[listStyles.section, styles.row]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${describeEntry(entry, book)}, 독후감: ${toSpoken(entry.review ?? '')}`} onPress={onPress} style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
        <BookSummary key={book.coverUrl} book={{ ...book, publisher: '', publishedOn: null, pages: null }} coverWidth={COVER_WIDTH} note={describeRecord(entry)} />
        <Text numberOfLines={PREVIEW_LINES} style={styles.review}>{entry.review}</Text>
      </Pressable>
      <ProductLink book={book} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, paddingTop: 16, paddingBottom: 8 },
  total: { color: colors.inkMuted, fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  row: { paddingVertical: 12 },
  entry: { gap: 10 },
  pressed: { opacity: 0.6 },
  review: { color: colors.ink, fontSize: 16, lineHeight: 26 },
});
