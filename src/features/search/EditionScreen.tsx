import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors } from '@/theme';

import { type EditionTarget, lookupEditions } from './bookService';
import { EditionPicker } from './EditionPicker';
import { UnlistedBookForm } from './UnlistedBookForm';

const STALE_MS = 5 * 60 * 1000;

type Props = { target: EditionTarget; onAdded: (entryId: string) => void; onSearchTitle: (title: string) => void };

export function EditionScreen({ target, onAdded, onSearchTitle }: Props) {
  const { data: list, error, isFetching, refetch } = useQuery({
    queryKey: ['books', 'editions', target],
    queryFn: () => lookupEditions(target),
    retry: false,
    staleTime: STALE_MS,
  });
  const actions = { onRetry: () => { refetch(); }, onAdded, onSearchTitle };

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        {list && list.items.length > 0 ? (
          <EditionPicker list={list} target={target} {...actions} />
        ) : list ? (
          <UnlistedBookForm isbn13={target.isbn13} isComplete={list.isComplete} {...actions} />
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            {isFetching || !error ? (
              <ActivityIndicator accessibilityLabel="판본을 찾는 중" color={colors.ink} />
            ) : (
              <>
                <ErrorMessage message={error.message} />
                <Button label="다시 시도" onPress={actions.onRetry} />
              </>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 8 },
});
