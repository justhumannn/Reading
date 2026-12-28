import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors } from '@/theme';

type Props = { hasError: boolean; isLoading: boolean; hasBookError: boolean; retry: () => void; retryBooks: () => void };

/** 책 목록 끝에서 불러오는 중이거나 실패했음을 알린다. */
export function EntryListStatus({ hasError, isLoading, hasBookError, retry, retryBooks }: Props) {
  return (
    <View style={styles.status}>
      {hasError ? (
        <>
          <ErrorMessage message="서재를 불러오지 못했어요." />
          <Button variant="plain" label="다시 시도" onPress={retry} />
        </>
      ) : isLoading && <ActivityIndicator accessibilityLabel="서재를 불러오는 중" color={colors.ink} />}
      {hasBookError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retryBooks} />}
    </View>
  );
}

const styles = StyleSheet.create({ status: { gap: 8 } });
