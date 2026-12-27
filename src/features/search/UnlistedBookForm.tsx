import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import type { ReadingStatus } from '@/features/library/libraryService';
import { colors, fonts } from '@/theme';

import { AddFooter } from './AddFooter';
import { addCustomEditionToLibrary } from './bookService';
import { IncompleteNotice } from './IncompleteNotice';
import { useAddToLibrary } from './useAddToLibrary';

type Props = { isbn13: string | undefined; isComplete: boolean; onRetry: () => void; onAdded: (entryId: string) => void; onSearchTitle: (title: string) => void };

/** 어느 서점에서도 찾지 못한 ISBN. 제목만 적으면 담을 수 있다. */
export function UnlistedBookForm({ isbn13, isComplete, onRetry, onAdded, onSearchTitle }: Props) {
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<ReadingStatus>('finished');
  const { add, isAdding, error } = useAddToLibrary(onAdded);

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>이 ISBN의 책을 찾지 못했어요</Text>
        {!isComplete && <IncompleteNotice onRetry={onRetry} />}
        {isbn13 && (
          <>
            <Text style={styles.hint}>{`서점에 없는 책이라면 제목을 적어 담을 수 있어요.\nISBN ${isbn13}`}</Text>
            <TextField label="책 제목" value={title} onChangeText={setTitle} maxLength={100} />
          </>
        )}
        <Button variant="plain" label="제목으로 찾기" disabled={isAdding} onPress={() => onSearchTitle('')} />
      </ScrollView>
      {isbn13 && (
        <AddFooter
          status={status}
          onChangeStatus={setStatus}
          error={error}
          disabled={title.trim() === ''}
          isAdding={isAdding}
          onAdd={() => add(() => addCustomEditionToLibrary({ isbn13, title }, status))}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
