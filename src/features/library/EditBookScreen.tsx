import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { useLeaveGuard } from '@/lib/useLeaveGuard';
import { colors } from '@/theme';

import { type BookInfo, bookInfoSchema } from './bookInfo';
import { type BookInfoDraft, BookInfoFields } from './BookInfoFields';
import type { LibraryEntry } from './entry';
import { fetchEntry, updateCustomBook } from './libraryService';

type Props = { entryId: string; onDone: () => void };

export function EditBookScreen({ entryId, onDone }: Props) {
  const { data: entry, isFetching, refetch } = useQuery({ queryKey: ['library', 'entry', entryId], queryFn: () => fetchEntry(entryId) });
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {entry?.edition.source === 'user' ? (
            <EditBookForm edition={entry.edition} onDone={onDone} />
          ) : entry !== undefined ? (
            <Text style={styles.text}>직접 등록한 책만 정보를 고칠 수 있어요.</Text>
          ) : isFetching ? (
            <ActivityIndicator accessibilityLabel="책 정보를 불러오는 중" color={colors.ink} />
          ) : (
            <>
              <ErrorMessage message="책 정보를 불러오지 못했어요." />
              <Button label="다시 시도" onPress={() => refetch()} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function EditBookForm({ edition, onDone }: { edition: LibraryEntry['edition']; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [saved] = useState<BookInfoDraft>({ title: edition.title ?? '', author: edition.author ?? '', publisher: edition.publisher ?? '' });
  const [draft, setDraft] = useState(saved);
  const info = bookInfoSchema.safeParse(draft).data;
  const leave = useLeaveGuard(draft.title !== saved.title || draft.author !== saved.author || draft.publisher !== saved.publisher);
  const { mutate, isPending, error } = useMutation({
    mutationFn: (changes: BookInfo) => updateCustomBook(edition.id, changes),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['library'] }); },
  });

  return (
    <>
      <BookInfoFields value={draft} onChange={(value) => { if (!isPending) setDraft(value); }} />
      <ErrorMessage message={error?.message ?? null} />
      <Button label="저장" disabled={!info} isBusy={isPending} onPress={() => info && mutate(info, { onSuccess: () => leave(onDone) })} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  text: { color: colors.ink, fontSize: 16, lineHeight: 24 },
});
