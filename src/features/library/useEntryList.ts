import { useInfiniteQuery } from '@tanstack/react-query';

import type { LibraryQuery } from './libraryFilter';
import { fetchEntries } from './libraryService';
import type { PhotoKind } from './photoService';
import { useLibraryBooks } from './useLibraryBooks';

/** 조건에 맞는 내 책과 그 책 정보. 홈, 서재, 기록이 함께 쓴다. books, isBookLoading, details, photoUrls는 entries와 같은 순서다. */
export function useEntryList(query: LibraryQuery, photoKind: PhotoKind = 'cover') {
  const list = useInfiniteQuery({
    queryKey: ['library', 'entries', query],
    queryFn: ({ pageParam }) => fetchEntries(pageParam, query),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _, lastPageParam) => (lastPage.hasMore ? lastPageParam + 1 : undefined),
  });
  // 보는 사이에 기록을 고치면 순서가 바뀌어 다음 쪽에 같은 책이 다시 올 수 있다.
  const entries = [...new Map((list.data?.pages ?? []).flatMap((page) => page.entries).map((entry) => [entry.id, entry])).values()];
  const { hasError: hasBookError, retry: retryBooks, ...library } = useLibraryBooks(entries, photoKind);
  return {
    ...library,
    entries,
    total: list.data?.pages[0]?.total,
    hasLoaded: list.data !== undefined,
    hasError: list.isError,
    isLoading: list.data === undefined || list.isFetchingNextPage,
    hasBookError,
    retryBooks,
    loadMore: () => {
      if (list.hasNextPage && !list.isFetching && !list.isError) list.fetchNextPage();
    },
    retry: () => {
      if (list.isFetchNextPageError) list.fetchNextPage();
      else if (list.isError) list.refetch();
    },
  };
}
