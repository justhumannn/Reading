import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { ExternalLink } from '@/components/ExternalLink';
import { colors, radius } from '@/theme';

import type { Book } from './contract';
import { formatMonth } from './formatMonth';

const COVER_RATIO = 1.5;

export type SummaryBook = Pick<Book, 'title' | 'author' | 'publisher' | 'publishedOn' | 'pages' | 'coverUrl' | 'productUrl'>;

/** 화면 읽기 프로그램이 한 번에 읽을 책 설명. 판본을 구별할 수 있게 출간월까지 넣는다. */
export function describeBook({ title, author, publisher, publishedOn, pages }: SummaryBook): string {
  return [title, author, publisher, publishedOn && formatMonth(publishedOn), pages && `${pages}쪽`].filter(Boolean).join(', ');
}

/** 예스24 약관에 따라 책마다 상품 페이지로 가는 링크를 둔다. */
export function ProductLink({ book, label = '예스24에서 보기' }: { book: SummaryBook; label?: string }) {
  if (!book.productUrl) return null;
  return <ExternalLink label={label} accessibilityLabel={`${book.title}, 예스24에서 보기`} url={book.productUrl} />;
}

/** 같은 ISBN의 리커버는 표지로만 구별되므로 표지를 자르지 않고 보여준다. 표지가 바뀔 수 있으면 key에 주소를 준다. */
export function BookCover({ url, width }: { url: string | null; width: number }) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const size = { width, height: width * COVER_RATIO };
  if (!url || hasError) return <View style={[styles.noCover, size]}><Text style={styles.noCoverText}>표지 없음</Text></View>;
  return (
    <Image
      testID="cover"
      source={{ uri: url }}
      onLoad={() => setIsLoaded(true)}
      onError={() => setHasError(true)}
      resizeMode="contain"
      style={[size, !isLoaded && styles.coverLoading]}
    />
  );
}

/** 표지와 서지 정보. */
export function BookSummary({ book, coverWidth, note }: { book: SummaryBook; coverWidth: number; note?: string }) {
  const publishing = [book.publisher, book.publishedOn && formatMonth(book.publishedOn)].filter(Boolean).join(', ');
  return (
    <View style={styles.row}>
      <BookCover url={book.coverUrl} width={coverWidth} />
      <View style={styles.text}>
        <Text style={styles.title}>{book.title}</Text>
        {book.author !== '' && <Text style={styles.detail}>{book.author}</Text>}
        {publishing !== '' && <Text style={styles.detail}>{publishing}</Text>}
        {book.pages !== null && <Text style={styles.detail}>{book.pages}쪽</Text>}
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 16 },
  text: { flex: 1, gap: 4, justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 17, fontWeight: '700', lineHeight: 24 },
  detail: { color: colors.inkMuted, fontSize: 15, lineHeight: 21 },
  note: { color: colors.ink, fontSize: 15, lineHeight: 21, fontVariant: ['tabular-nums'] },
  coverLoading: { backgroundColor: colors.emptySlot, borderRadius: radius },
  noCover: { justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot, borderRadius: radius },
  noCoverText: { color: colors.inkMuted, fontSize: 12 },
});
