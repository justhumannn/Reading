import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { colors } from '@/theme';

import { searchBooks } from './bookService';
import { BookSummary, describeBook, ProductLink } from './BookSummary';
import { type Book, type BookCategory, MAX_QUERY_LENGTH, toIsbn13 } from './contract';
import { SourceCredit } from './SourceCredit';

const COVER_WIDTH = 64;
const STALE_MS = 5 * 60 * 1000;
const CATEGORIES: readonly (readonly [BookCategory, string])[] = [['BOOK', '국내도서'], ['FOREIGN', '외국도서'], ['EBOOK', '전자책']];

const bookKey = (book: Book) => `${book.source}:${book.sourceItemId}`;

type Props = {
  initialQuery?: string;
  onSelectBook: (book: Book) => void;
  onSelectIsbn: (isbn13: string) => void;
  onScan: () => void;
  onRegister: (title: string) => void;
};

export function SearchScreen({ initialQuery = '', onSelectBook, onSelectIsbn, onScan, onRegister }: Props) {
  const [text, setText] = useState(initialQuery);
  const [query, setQuery] = useState(initialQuery.trim());
  const [category, setCategory] = useState<BookCategory>('BOOK');
  const { data, error, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: ['books', 'search', query, category],
    queryFn: ({ pageParam }) => searchBooks({ query, category, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _, lastPageParam) => (lastPage.hasMore ? lastPageParam + 1 : undefined),
    enabled: query !== '',
    retry: false,
    staleTime: STALE_MS,
  });
  // 서점 순위가 바뀌면 다음 쪽에 같은 책이 다시 나올 수 있다.
  const books = [...new Map((data?.pages ?? []).flatMap((page) => page.items).map((book) => [bookKey(book), book])).values()];
  const isIncomplete = !error && books.length === 0 && data?.pages.some((page) => !page.isComplete) === true;

  const submit = () => {
    const isbn13 = toIsbn13(text);
    if (isbn13) onSelectIsbn(isbn13);
    else setQuery(text.trim());
  };
  const loadMore = () => {
    if (hasNextPage && !isFetching) fetchNextPage();
  };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <FlatList
        testID="search-results"
        data={books}
        keyExtractor={bookKey}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        onEndReached={error ? undefined : loadMore}
        ListHeaderComponent={
          <View style={styles.form}>
            <TextField
              label="제목, 저자 또는 ISBN"
              value={text}
              onChangeText={setText}
              onSubmitEditing={submit}
              autoCorrect={false}
              autoFocus={initialQuery === ''}
              maxLength={MAX_QUERY_LENGTH}
              returnKeyType="search"
            />
            <View style={styles.actions}>
              <Button label="찾기" onPress={submit} />
              <Button variant="plain" label="바코드로 찾기" onPress={onScan} />
            </View>
            {query !== '' && <ChoiceGroup label="책 종류" options={CATEGORIES} value={category} onChange={setCategory} />}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.result}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={describeBook(item)}
              onPress={() => onSelectBook(item)}
              style={({ pressed }) => pressed && styles.resultPressed}
            >
              <BookSummary book={item} coverWidth={COVER_WIDTH} />
            </Pressable>
            <ProductLink book={item} />
          </View>
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            {isFetching && (books.length === 0 || isFetchingNextPage) && <ActivityIndicator accessibilityLabel="책을 찾는 중" color={colors.ink} />}
            {error && !isFetching && (
              <>
                <ErrorMessage message={error.message} />
                <Button variant="plain" label="다시 시도" onPress={() => (books.length > 0 ? fetchNextPage() : refetch())} />
              </>
            )}
            {isIncomplete && !isFetching && (
              <>
                <Text style={styles.hint}>지금은 책을 모두 찾아보지 못했어요. 잠시 후 다시 시도해 주세요.</Text>
                <Button variant="plain" label="다시 시도" onPress={() => refetch()} />
              </>
            )}
            {data && books.length === 0 && !isIncomplete && !isFetching && (
              <Text style={styles.hint}>{`‘${query}’에 맞는 책이 없어요.\n띄어쓰기를 바꾸거나 책 뒤표지의 ISBN으로 찾아보세요.`}</Text>
            )}
            {query !== '' && !isFetching && <Button variant="plain" label="찾는 책이 없으면 직접 등록하기" onPress={() => onRegister(query)} />}
            <SourceCredit books={books} />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 8 },
  form: { gap: 14, paddingBottom: 16 },
  actions: { gap: 4 },
  result: { paddingVertical: 12 },
  resultPressed: { opacity: 0.6 },
  footer: { gap: 8, paddingVertical: 8 },
  hint: { color: colors.inkMuted, fontSize: 16, lineHeight: 24 },
});
