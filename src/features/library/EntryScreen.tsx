import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { BookSummary, ProductLink } from '@/features/search/BookSummary';
import { SourceCredit } from '@/features/search/SourceCredit';
import { colors, fonts } from '@/theme';

import type { LibraryEntry } from './entry';
import { fetchEntry } from './libraryService';
import { PhotoSection } from './PhotoSection';
import { RecordForm } from './RecordForm';
import { useLibraryBooks } from './useLibraryBooks';

const COVER_WIDTH = 96;

type Props = { entryId: string; onDone: () => void; onEditInfo: () => void };

export function EntryScreen({ entryId, onDone, onEditInfo }: Props) {
  const { data: entry, isFetching, refetch } = useQuery({ queryKey: ['library', 'entry', entryId], queryFn: () => fetchEntry(entryId) });
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {entry ? (
            <EntryDetail entry={entry} onDone={onDone} onEditInfo={onEditInfo} />
          ) : entry === null ? (
            <>
              <Text accessibilityRole="header" style={styles.title}>서재에 없는 책이에요</Text>
              <Button label="서재로 가기" onPress={onDone} />
            </>
          ) : isFetching ? (
            <ActivityIndicator accessibilityLabel="기록을 불러오는 중" color={colors.ink} />
          ) : (
            <>
              <ErrorMessage message="기록을 불러오지 못했어요." />
              <Button label="다시 시도" onPress={() => refetch()} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function EntryDetail({ entry, onDone, onEditInfo }: { entry: LibraryEntry; onDone: () => void; onEditInfo: () => void }) {
  const { books: [book], sources, hasError, retry } = useLibraryBooks([entry]);
  if (!book) return null;
  return (
    <>
      <View>
        <BookSummary key={book.coverUrl} book={book} coverWidth={COVER_WIDTH} />
        <ProductLink book={book} />
        <View style={styles.bookActions}>
          {hasError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retry} />}
          {entry.edition.source === 'user' && entry.edition.title !== null && <Button variant="plain" label="책 정보 고치기" onPress={onEditInfo} />}
        </View>
      </View>
      <RecordForm entry={entry} bookPages={book.pages} onDone={onDone} />
      <Text accessibilityRole="header" style={styles.title}>내 책의 모습</Text>
      <PhotoSection entry={entry} />
      <SourceCredit books={sources} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 20, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  bookActions: { alignItems: 'flex-start', marginLeft: -12 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
});
