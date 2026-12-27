import { StyleSheet, Text, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { colors } from '@/theme';

import type { ReadingStatus } from './entry';
import { GENRE_OPTIONS, genreColor } from './genreOptions';
import { type GenreFilter, type LibraryFilter, type LibraryView, PERIOD_LABELS } from './libraryFilter';
import { formatDateInput } from './recordDraft';
import { STATUS_LABELS } from './statusLabels';

const STATUS_OPTIONS: readonly (readonly [ReadingStatus | 'all', string])[] = [['all', '전체'], ...STATUS_LABELS];
const GENRE_FILTERS: readonly (readonly [GenreFilter | 'all', string])[] = [['all', '전체'], ...GENRE_OPTIONS, ['none', '갈래 없음']];

type Props = { filter: LibraryFilter; view: LibraryView; error: string | null; onChange: (changes: Partial<LibraryFilter>) => void };

export function FilterPanel({ filter, view, error, onChange }: Props) {
  // 탑과 기간은 다 읽은 책만 다루므로, 골라도 소용없는 상태는 감춘다.
  const canChooseStatus = view === 'covers' && filter.period === 'all';
  return (
    <View style={styles.panel}>
      {canChooseStatus && (
        <View style={styles.field}>
          <Text style={styles.label}>읽기 상태</Text>
          <ChoiceGroup label="읽기 상태" options={STATUS_OPTIONS} value={filter.status} onChange={(status) => onChange({ status })} />
        </View>
      )}
      <View style={styles.field}>
        <Text style={styles.label}>갈래</Text>
        <ChoiceGroup label="갈래" options={GENRE_FILTERS} value={filter.genre} onChange={(genre) => onChange({ genre })} colorOf={genreColor} />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>다 읽은 때</Text>
        <ChoiceGroup label="다 읽은 때" options={PERIOD_LABELS} value={filter.period} onChange={(period) => onChange({ period })} />
        {filter.period === 'custom' && (
          <View style={styles.dates}>
            <DateField label="언제부터" value={filter.from} onChange={(from) => onChange({ from })} />
            <DateField label="언제까지" value={filter.to} onChange={(to) => onChange({ to })} />
          </View>
        )}
        <ErrorMessage message={error} />
      </View>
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
  panel: { gap: 18, paddingBottom: 8 },
  field: { gap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingTop: 4 },
  date: { flexGrow: 1, flexBasis: 120 },
});
