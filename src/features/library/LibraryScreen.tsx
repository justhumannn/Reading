import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SourceCredit } from '@/features/search/SourceCredit';

import { EmptyMessage, NoMatch } from './EmptyLibrary';
import { EntryListStatus } from './EntryListStatus';
import { EntryRow } from './EntryRow';
import { describeFilter, type LibraryFilter, NO_FILTER, resolveFilter } from './libraryFilter';
import { LibraryHeader } from './LibraryHeader';
import { fetchStatusCounts } from './libraryService';
import { listStyles } from './listStyles';
import { toLocalDate } from './recordDraft';
import { useEntryList } from './useEntryList';

const EMPTY_TITLES: Record<LibraryFilter['status'], string> = {
  all: '아직 담은 책이 없어요',
  finished: '아직 다 읽은 책이 없어요',
  reading: '지금 읽는 책이 없어요',
  want: '읽고 싶은 책이 없어요',
};

/** 담은 책을 읽기 상태로 나누어 본다. */
export function LibraryScreen({ onOpenEntry }: { onOpenEntry: (entryId: string) => void }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const { query, error: filterError } = resolveFilter(filter, toLocalDate(new Date()));
  const filterText = describeFilter(query, filter);
  const counts = useQuery({ queryKey: ['library', 'counts'], queryFn: fetchStatusCounts });
  const { entries, total, hasLoaded, books, sources, loadMore, hasError, isLoading, hasBookError, retry, retryBooks } = useEntryList(query);
  const retryAll = () => {
    if (counts.isError) counts.refetch();
    retry();
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={listStyles.screen}>
      <FlatList
        testID="library-entries"
        data={entries}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={listStyles.body}
        onEndReached={loadMore}
        ListHeaderComponent={
          <LibraryHeader
            counts={counts.data}
            filter={filter}
            onChangeFilter={setFilter}
            filterError={filterError}
            result={filterText && total !== undefined ? `${filterText}: ${total}권` : filterText}
          />
        }
        ListEmptyComponent={!hasLoaded ? undefined : filterText
          ? <NoMatch hasPeriod={query.from !== null || query.to !== null} />
          : <EmptyMessage title={EMPTY_TITLES[filter.status]} hint="홈에서 책을 찾아 담을 수 있어요." />}
        renderItem={({ item, index }) => {
          const book = books[index];
          return book ? <EntryRow entry={item} book={book} onPress={() => onOpenEntry(item.id)} /> : null;
        }}
        ListFooterComponent={
          <View style={listStyles.section}>
            <EntryListStatus hasError={hasError || counts.isError} isLoading={isLoading} hasBookError={hasBookError} retry={retryAll} retryBooks={retryBooks} />
            {sources.length > 0 && <SourceCredit books={sources} />}
          </View>
        }
      />
    </SafeAreaView>
  );
}
