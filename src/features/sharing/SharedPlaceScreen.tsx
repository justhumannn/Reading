import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { toDisplayBook } from '@/features/library/displayBook';
import { useBookDetails } from '@/features/library/useLibraryBooks';
import { placeStyles } from '@/features/places/placeStyles';
import { BookSummary, type SummaryBook } from '@/features/search/BookSummary';
import { colors } from '@/theme';

import { ReportScreen } from './ReportScreen';
import { describeSharedPlace, type SharedBook } from './sharedPlace';
import { SharedPlacePhoto } from './SharedPlacePhoto';
import { fetchPlaceBooks, fetchSharedPhoto, fetchSharedPlace } from './sharingService';
import { SHARED_PHOTO_STALE_MS } from './usePinPhotos';

const COVER_WIDTH = 64;

function usePlaceBooks(placeId: string) {
  const list = useInfiniteQuery({
    queryKey: ['sharing', 'books', placeId],
    queryFn: ({ pageParam }) => fetchPlaceBooks(placeId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _, lastPageParam) => (lastPage.hasMore ? lastPageParam + 1 : undefined),
  });
  // 보는 사이에 누가 책을 더 놓으면 다음 쪽에 같은 책이 다시 올 수 있다.
  const shared = [...new Map((list.data?.pages ?? []).flatMap(({ books }) => books).map((book) => [book.id, book])).values()];
  return { list, shared };
}

function useSharedBooks(shared: SharedBook[]) {
  const covers = useQueries({
    queries: shared.map(({ id, hasCover }) => ({
      queryKey: ['shared-photo', 'cover', id], queryFn: () => fetchSharedPhoto(id, 'cover'), enabled: hasCover, staleTime: SHARED_PHOTO_STALE_MS, retry: 1,
    })),
  });
  const { details, isLoading, hasError, retry } = useBookDetails(shared);
  return {
    books: shared.map((entry, index) => toDisplayBook(entry, details[index], isLoading[index] ?? false, covers[index]?.data)),
    hasError: hasError || covers.some(({ isError }) => isError),
    retry: () => {
      retry();
      covers.filter(({ isError }) => isError).forEach(({ refetch }) => refetch());
    },
  };
}

/** 한 장소에 놓인 책. 누가 언제 읽었는지는 보여주지 않는다. */
export function SharedPlaceScreen({ placeId, onBrowse }: { placeId: string; onBrowse: () => void }) {
  const place = useQuery({ queryKey: ['sharing', 'place', placeId], queryFn: () => fetchSharedPlace(placeId) });
  const { list, shared } = usePlaceBooks(placeId);
  const { books, hasError: hasBookError, retry: retryBooks } = useSharedBooks(shared);
  const [reporting, setReporting] = useState<{ id: string; title: string } | null>(null);
  const hasError = place.isError || list.isError;
  const isLoading = place.isPending || list.isPending;
  const retry = () => {
    if (place.isError) place.refetch();
    if (list.isFetchNextPageError) list.fetchNextPage();
    else if (list.isError) list.refetch();
  };
  const loadMore = () => {
    if (list.hasNextPage && !list.isFetching && !hasError) list.fetchNextPage();
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={placeStyles.screen}>
      <FlatList
        testID="place-books"
        data={shared}
        keyExtractor={({ id }) => id}
        contentContainerStyle={placeStyles.content}
        onEndReached={loadMore}
        ListHeaderComponent={place.data ? (
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.name}>{place.data.name}</Text>
            <Text style={placeStyles.hint}>{describeSharedPlace(place.data)}</Text>
          </View>
        ) : undefined}
        ListEmptyComponent={hasError || isLoading ? undefined : (
          <View style={styles.header}>
            <Text accessibilityRole="header" style={placeStyles.title}>지금은 놓인 책이 없어요</Text>
            <Text style={placeStyles.hint}>공개를 그만두었거나, 내가 신고하거나 차단한 책만 있을 수 있어요.</Text>
            <Button label="다른 장소 둘러보기" onPress={onBrowse} />
          </View>
        )}
        renderItem={({ item, index }) => {
          const book = books[index];
          return book ? <SharedBookRow shared={item} book={book} onReport={() => setReporting({ id: item.id, title: book.title })} /> : null;
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            {hasError ? (
              <>
                <ErrorMessage message="이곳에 놓인 책을 불러오지 못했어요." />
                <Button variant="plain" label="다시 시도" onPress={retry} />
              </>
            ) : (isLoading || list.isFetchingNextPage) && <ActivityIndicator accessibilityLabel="책을 불러오는 중" color={colors.ink} />}
            {hasBookError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retryBooks} />}
          </View>
        }
      />
      {reporting && <ReportScreen entryId={reporting.id} title={reporting.title} onClose={() => setReporting(null)} />}
    </SafeAreaView>
  );
}

function SharedBookRow({ shared, book, onReport }: { shared: SharedBook; book: SummaryBook; onReport: () => void }) {
  return (
    <View style={styles.row}>
      <BookSummary key={book.coverUrl} book={{ ...book, publishedOn: null, pages: null }} coverWidth={COVER_WIDTH} note={shared.isMine ? '내가 놓은 책' : undefined} />
      {shared.hasPlacePhoto && <SharedPlacePhoto entryId={shared.id} title={book.title} />}
      {!shared.isMine && <View style={styles.report}><Button variant="plain" label="신고하거나 차단하기" accessibilityLabel={`${book.title}, 신고하거나 차단하기`} onPress={onReport} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12, paddingBottom: 12 },
  // 이용자가 지은 이름일 수 있으므로 시스템 글꼴로 보여준다.
  name: { color: colors.ink, fontSize: 24, fontWeight: '700', lineHeight: 34 },
  row: { paddingVertical: 12 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  report: { alignSelf: 'flex-start', marginLeft: -12 },
  footer: { gap: 8, paddingTop: 12 },
});
