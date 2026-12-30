import { useQueries } from '@tanstack/react-query';

import type { SummaryBook } from '@/features/search/BookSummary';
import { fetchBookDetails } from '@/features/search/bookService';
import { type Book, MAX_DETAIL_REFS } from '@/features/search/contract';
import { createBatchLoader } from '@/lib/batchLoader';

import { toDetailRef, toDisplayBook } from './displayBook';
import type { LibraryEntry, ShelfBook } from './entry';
import { fetchPhotoUrls, type PhotoKind, photoTime } from './photoService';

const DETAIL_STALE_MS = 60 * 60 * 1000;
/** 사진 주소는 한 시간만 열리므로 그 전에 새로 받는다. */
const PHOTO_STALE_MS = 50 * 60 * 1000;
const MAX_PHOTOS = 100;

const loadDetail = createBatchLoader(fetchBookDetails, MAX_DETAIL_REFS);

const createPhotoLoader = (kind: PhotoKind) => createBatchLoader(async (entries: LibraryEntry[]) => {
  const urls = await fetchPhotoUrls(entries, kind);
  return entries.map(({ id }) => urls[id] ?? new Error('사진 주소를 받지 못했다'));
}, MAX_PHOTOS);
const loadPhotoUrl = { cover: createPhotoLoader('cover'), spine: createPhotoLoader('spine'), place: createPhotoLoader('place') };

/** 내가 찍은 사진의 주소. 사진이 없거나 아직 받지 못했으면 data가 undefined다. */
export function usePhotoUrls(entries: LibraryEntry[], kind: PhotoKind) {
  return useQueries({
    queries: entries.map((entry) => ({
      queryKey: ['photos', kind, entry.id, photoTime(entry, kind)],
      queryFn: () => loadPhotoUrl[kind](entry),
      enabled: photoTime(entry, kind) !== null,
      staleTime: PHOTO_STALE_MS,
      refetchInterval: PHOTO_STALE_MS,
    })),
  });
}

type BookDetails = {
  /** details와 isLoading은 entries와 같은 순서다. */
  details: (Book | null | undefined)[];
  isLoading: boolean[];
  hasError: boolean;
  retry: () => void;
};

/** 책 정보는 약관에 따라 저장하지 않으므로 볼 때마다 서점에 묻는다. */
export function useBookDetails(entries: ShelfBook[]): BookDetails {
  const details = useQueries({
    queries: entries.map(({ edition }) => {
      const ref = toDetailRef(edition);
      return {
        queryKey: ['books', 'detail', ref ?? edition.id],
        queryFn: () => (ref ? loadDetail(ref) : null),
        enabled: ref !== null,
        staleTime: DETAIL_STALE_MS,
        retry: false,
      };
    }),
  });
  return {
    details: details.map(({ data }) => data),
    isLoading: details.map((detail) => detail.isLoading),
    hasError: details.some(({ isError }) => isError),
    retry: () => details.filter(({ isError }) => isError).forEach(({ refetch }) => refetch()),
  };
}

/** books, isBookLoading, photoUrls도 entries와 같은 순서다. */
type LibraryBooks = Omit<BookDetails, 'isLoading'> & { books: SummaryBook[]; isBookLoading: boolean[]; photoUrls: (string | undefined)[] };

export function useLibraryBooks(entries: LibraryEntry[], photoKind: PhotoKind = 'cover'): LibraryBooks {
  const photoUrls = usePhotoUrls(entries, photoKind).map(({ data }) => data);
  const { isLoading: isBookLoading, ...info } = useBookDetails(entries);
  return {
    ...info,
    isBookLoading,
    photoUrls,
    books: entries.map((entry, index) => toDisplayBook(entry, info.details[index], isBookLoading[index] ?? false, photoKind === 'cover' ? photoUrls[index] : undefined)),
  };
}
