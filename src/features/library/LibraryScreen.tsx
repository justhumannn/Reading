import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { SourceCredit } from '@/features/search/SourceCredit';
import { colors } from '@/theme';

import { EmptyShelf, NoMatch } from './EmptyLibrary';
import { EntryRow } from './EntryRow';
import { describeFilter, type LibraryQuery, type LibraryView, NO_FILTER, resolveFilter } from './libraryFilter';
import { LibraryHeader } from './LibraryHeader';
import { fetchEntries, fetchStatusCounts } from './libraryService';
import { toLocalDate } from './recordDraft';
import { toSpine } from './spine';
import { TowerSpine } from './TowerSpine';
import { useLibraryBooks } from './useLibraryBooks';

const MAX_WIDTH = 640;

type Props = { onFindBook: () => void; onBrowsePlaces: () => void; onOpenAccount: () => void; onOpenEntry: (entryId: string) => void };

function useEntries(query: LibraryQuery) {
  const list = useInfiniteQuery({
    queryKey: ['library', 'entries', query],
    queryFn: ({ pageParam }) => fetchEntries(pageParam, query),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _, lastPageParam) => (lastPage.hasMore ? lastPageParam + 1 : undefined),
  });
  // 보는 사이에 기록을 고치면 순서가 바뀌어 다음 쪽에 같은 책이 다시 올 수 있다.
  const entries = [...new Map((list.data?.pages ?? []).flatMap((page) => page.entries).map((entry) => [entry.id, entry])).values()];
  return { list, entries, total: list.data?.pages[0]?.total };
}

export function LibraryScreen({ onFindBook, onBrowsePlaces, onOpenAccount, onOpenEntry }: Props) {
  const screenWidth = Math.min(useWindowDimensions().width, MAX_WIDTH);
  const [view, setView] = useState<LibraryView>('covers');
  const [filter, setFilter] = useState(NO_FILTER);
  const { query, error: filterError } = resolveFilter(filter, view, toLocalDate(new Date()));
  const filterText = describeFilter(query, filter);
  const isTower = view === 'tower';

  const { data: counts, isError: hasCountError, refetch: refetchCounts } = useQuery({ queryKey: ['library', 'counts'], queryFn: fetchStatusCounts });
  const { list, entries, total } = useEntries(query);
  const { books, details, photoUrls, sources, hasError: hasBookError, retry: retryBooks } = useLibraryBooks(entries, isTower ? 'spine' : 'cover');
  const hasLoaded = counts !== undefined && list.data !== undefined;
  const hasError = hasCountError || list.isError;
  const credit = sources.length > 0 && <View style={styles.section}><SourceCredit books={sources} /></View>;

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
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        onEndReached={hasError ? undefined : loadMore}
        // 책이 몇 권 없을 때도 탑은 화면 맨 아래에서부터 쌓인다.
        ListHeaderComponentStyle={isTower && entries.length > 0 && styles.aboveTower}
        ListHeaderComponent={
          <>
            <LibraryHeader
              counts={counts}
              view={view}
              onChangeView={setView}
              filter={filter}
              onChangeFilter={setFilter}
              filterError={filterError}
              result={filterText && total !== undefined ? `${filterText}: ${total}권` : filterText}
              onFindBook={onFindBook}
              onBrowsePlaces={onBrowsePlaces}
              onOpenAccount={onOpenAccount}
            />
            {isTower && credit}
          </>
        }
        ListEmptyComponent={!hasLoaded ? undefined : filterText ? <NoMatch hasPeriod={query.from !== null || query.to !== null} /> : <EmptyShelf />}
        renderItem={({ item, index }) => {
          const book = books[index];
          if (!book) return null;
          const open = () => onOpenEntry(item.id);
          if (!isTower) return <EntryRow entry={item} book={book} onPress={open} />;
          return <TowerSpine entry={item} book={book} spine={toSpine(item, details[index], photoUrls[index])} screenWidth={screenWidth} onPress={open} />;
        }}
        ListFooterComponent={
          <>
            <View style={styles.section}>
              {hasError ? (
                <>
                  <ErrorMessage message="서재를 불러오지 못했어요." />
                  <Button variant="plain" label="다시 시도" onPress={retry} />
                </>
              ) : (!hasLoaded || list.isFetchingNextPage) && <ActivityIndicator accessibilityLabel="서재를 불러오는 중" color={colors.ink} />}
              {hasBookError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retryBooks} />}
            </View>
            {!isTower && credit}
          </>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  body: { flexGrow: 1 },
  aboveTower: { marginBottom: 'auto' },
  section: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 8, paddingHorizontal: 24 },
});
