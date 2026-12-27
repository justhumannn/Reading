import { ScrollView, StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import type { ReadingStatus } from '@/features/library/libraryService';
import { STATUS_LABELS } from '@/features/library/statusLabels';
import { colors } from '@/theme';

type Props = {
  status: ReadingStatus;
  onChangeStatus: (status: ReadingStatus) => void;
  error: Error | null;
  disabled?: boolean;
  isAdding: boolean;
  onAdd: () => void;
};

/** 화면 아래에 고정한 담기 영역. 글자를 크게 써도 위쪽 목록을 절반 넘게 가리지 않는다. */
export function AddFooter({ status, onChangeStatus, error, disabled, isAdding, onAdd }: Props) {
  return (
    <ScrollView style={styles.footer} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ErrorMessage message={error?.message ?? null} />
      <ChoiceGroup label="읽기 상태" options={STATUS_LABELS} value={status} onChange={onChangeStatus} />
      <Button label="서재에 담기" disabled={disabled} isBusy={isAdding} onPress={onAdd} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  footer: { flexGrow: 0, flexShrink: 0, maxHeight: '50%', borderTopWidth: 1, borderTopColor: colors.emptySlot },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 12 },
});
