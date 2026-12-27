import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookPile } from '@/components/BookPile';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { signOut } from '@/features/auth/authService';
import { BookSummary, describeBook, ProductLink, type SummaryBook } from '@/features/search/BookSummary';
import { SourceCredit } from '@/features/search/SourceCredit';
import { colors, fonts } from '@/theme';

import { describeRecord } from './describeRecord';
import type { LibraryEntry, ReadingStatus } from './entry';
import { fetchEntries, fetchStatusCounts } from './libraryService';
import { STATUS_LABELS } from './statusLabels';
import { useLibraryBooks } from './useLibraryBooks';

const COVER_WIDTH = 64;

type Props = { onFindBook: () => void; onOpenEntry: (entryId: string) => void };

export function LibraryScreen({ onFindBook, onOpenEntry }: Props) {
  const { data: counts, isError: hasCountError, refetch: refetchCounts } = useQuery({ queryKey: ['library', 'counts'], queryFn: fetchStatusCounts });
  const list = useInfiniteQuery({
    queryKey: ['library', 'entries'],
    queryFn: ({ pageParam }) => fetchEntries(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _, lastPageParam) => (lastPage.hasMore ? lastPageParam + 1 : undefined),
  });
  // 보는 사이에 기록을 고치면 순서가 바뀌어 다음 쪽에 같은 책이 다시 올 수 있다.
  const entries = [...new Map((list.data?.pages ?? []).flatMap((page) => page.entries).map((entry) => [entry.id, entry])).values()];
  const { books, sources, hasError: hasBookError, retry: retryBooks } = useLibraryBooks(entries);
  const hasLoaded = counts !== undefined && list.data !== undefined;
  const hasError = hasCountError || list.isError;

  const loadMore = () => {
    if (list.hasNextPage && !list.isFetching) list.fetchNextPage();
  };
  const retry = () => {
    if (hasCountError) refetchCounts();
    if (list.isFetchNextPageError) list.fetchNextPage();
    else if (list.isError) list.refetch();
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        testID="library-entries"
        data={entries}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.body}
        onEndReached={hasError ? undefined : loadMore}
        ListHeaderComponent={<LibraryHeader counts={counts} onFindBook={onFindBook} />}
        ListEmptyComponent={hasLoaded ? EmptyShelf : undefined}
        renderItem={({ item, index }) => {
          const book = books[index];
          return book ? <EntryRow entry={item} book={book} onPress={() => onOpenEntry(item.id)} /> : null;
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            {hasError ? (
              <>
                <ErrorMessage message="서재를 불러오지 못했어요." />
                <Button variant="plain" label="다시 시도" onPress={retry} />
              </>
            ) : (!hasLoaded || list.isFetchingNextPage) && <ActivityIndicator accessibilityLabel="서재를 불러오는 중" color={colors.ink} />}
            {hasBookError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retryBooks} />}
            {sources.length > 0 && <SourceCredit books={sources} />}
          </View>
        }
      />
    </SafeAreaView>
  );
}

function LibraryHeader({ counts, onFindBook }: { counts: Record<ReadingStatus, number> | undefined; onFindBook: () => void }) {
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const handleSignOut = async () => {
    const result = await signOut();
    setSignOutError(result.ok ? null : result.message);
  };
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>내 서재</Text>
        <Button variant="plain" label="로그아웃" onPress={handleSignOut} />
      </View>
      <ErrorMessage message={signOutError} />
      <Button label="책 찾기" onPress={onFindBook} />
      {counts && (
        <View style={styles.counts}>
          {STATUS_LABELS.map(([status, label]) => (
            <View key={status} accessible accessibilityLabel={`${label} ${counts[status]}권`} style={styles.countItem}>
              <Text style={styles.countLabel}>{label}</Text>
              <Text style={styles.count}>{counts[status]}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function EntryRow({ entry, book, onPress }: { entry: LibraryEntry; book: SummaryBook; onPress: () => void }) {
  const record = describeRecord(entry);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${describeBook({ ...book, publishedOn: null, pages: null })}, ${record}`}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.rowPressed}
      >
        <BookSummary key={book.coverUrl} book={{ ...book, publishedOn: null, pages: null }} coverWidth={COVER_WIDTH} note={record} />
      </Pressable>
      <ProductLink book={book} />
    </View>
  );
}

function EmptyShelf() {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMessage}>
        <Text style={styles.emptyTitle}>아직 쌓은 책이 없어요</Text>
        <Text style={styles.emptyHint}>다 읽은 책이 아래에서부터 한 권씩 쌓여요.</Text>
      </View>
      <BookPile isEmpty />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  body: { flexGrow: 1 },
  header: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 4 },
  countItem: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  count: { color: colors.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  countLabel: { color: colors.inkMuted, fontSize: 16 },
  row: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  rowPressed: { opacity: 0.6 },
  footer: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8, paddingHorizontal: 24 },
  empty: { flexGrow: 1, justifyContent: 'flex-end', gap: 28, paddingTop: 32 },
  emptyMessage: { gap: 6, paddingHorizontal: 24 },
  emptyTitle: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  emptyHint: { color: colors.inkMuted, fontSize: 16, lineHeight: 24 },
});
