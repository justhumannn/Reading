import { StyleSheet, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';

import { type LibraryFilter, PERIOD_LABELS } from './libraryFilter';
import { formatDateInput } from './recordDraft';

type Props = { filter: LibraryFilter; error: string | null; onChange: (changes: Partial<LibraryFilter>) => void };

/** 책을 다 읽은 때로 거르는 칸. */
export function PeriodField({ filter, error, onChange }: Props) {
  return (
    <View style={styles.field}>
      <ChoiceGroup label="다 읽은 때" options={PERIOD_LABELS} value={filter.period} onChange={(period) => onChange({ period })} />
      {filter.period === 'custom' && (
        <View style={styles.dates}>
          <DateField label="언제부터" value={filter.from} onChange={(from) => onChange({ from })} />
          <DateField label="언제까지" value={filter.to} onChange={(to) => onChange({ to })} />
        </View>
      )}
      <ErrorMessage message={error} />
    </View>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <View style={styles.date}>
      <TextField label={label} value={value} onChangeText={(text) => onChange(formatDateInput(text))} keyboardType="number-pad" placeholder="연-월-일" />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
  date: { flexGrow: 1, flexBasis: 120 },
});
