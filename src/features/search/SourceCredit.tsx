import { StyleSheet, Text, View } from 'react-native';

import { ExternalLink } from '@/components/ExternalLink';
import { colors } from '@/theme';

import type { Book } from './contract';

/** 예스24 약관에 따라 책 정보를 보여주는 화면에는 출처와 링크를 반드시 둔다. */
export function SourceCredit({ books }: { books: readonly Book[] }) {
  const sources = new Set(books.map((book) => book.source));
  return (
    <View style={styles.credit}>
      {sources.has('yes24') && <ExternalLink label="책 정보 제공: 예스24" url="https://www.yes24.com" />}
      {sources.has('nl') && <Text style={styles.text}>책 정보 제공: 국립중앙도서관</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  credit: { paddingVertical: 12 },
  text: { color: colors.inkMuted, fontSize: 14 },
});
