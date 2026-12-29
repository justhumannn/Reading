import { StyleSheet, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { DateField } from '@/components/DateField';
import { ErrorMessage } from '@/components/ErrorMessage';

import { type LibraryFilter, PERIOD_LABELS } from './libraryFilter';

type Props = { filter: LibraryFilter; error: string | null; onChange: (changes: Partial<LibraryFilter>) => void };

/** 책을 다 읽은 때로 거르는 칸. */
export function PeriodField({ filter, error, onChange }: Props) {
  return (
    <View style={styles.field}>
      <ChoiceGroup label="다 읽은 때" options={PERIOD_LABELS} value={filter.period} onChange={(period) => onChange({ period })} />
      <CustomPeriod filter={filter} error={error} onChange={onChange} />
    </View>
  );
}

/** 기간을 직접 정할 때만 나오는 날짜 칸. */
export function CustomPeriod({ filter, error, onChange }: Props) {
  if (filter.period !== 'custom') return null;
  return (
    <View style={styles.field}>
      <View style={styles.dates}>
        <DateField label="언제부터" value={filter.from} onChange={(from) => onChange({ from })} />
        <DateField label="언제까지" value={filter.to} onChange={(to) => onChange({ to })} />
      </View>
      <ErrorMessage message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
});
