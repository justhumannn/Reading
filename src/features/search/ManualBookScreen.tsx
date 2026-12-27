import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bookInfoSchema } from '@/features/library/bookInfo';
import { type BookInfoDraft, BookInfoFields } from '@/features/library/BookInfoFields';
import type { ReadingStatus } from '@/features/library/libraryService';
import { colors } from '@/theme';

import { AddFooter } from './AddFooter';
import { addCustomEditionToLibrary } from './bookService';
import { useAddToLibrary } from './useAddToLibrary';

type Props = { initialTitle: string; onAdded: (entryId: string) => void };

/** ISBN이 없거나 서점에 없는 책(독립출판, 오래된 책)을 직접 적어 담는다. */
export function ManualBookScreen({ initialTitle, onAdded }: Props) {
  const [draft, setDraft] = useState<BookInfoDraft>({ title: initialTitle, author: '', publisher: '' });
  const [status, setStatus] = useState<ReadingStatus>('finished');
  const { add, isAdding, error } = useAddToLibrary(onAdded);
  const info = bookInfoSchema.safeParse(draft).data;

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.hint}>독립출판물처럼 서점에 없는 책을 직접 적어 담아요. 표지는 담은 뒤에 찍을 수 있어요.</Text>
          <BookInfoFields value={draft} onChange={setDraft} />
        </ScrollView>
        <AddFooter
          status={status}
          onChangeStatus={setStatus}
          error={error}
          disabled={!info}
          isAdding={isAdding}
          onAdd={() => info && add(() => addCustomEditionToLibrary(info, status))}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
