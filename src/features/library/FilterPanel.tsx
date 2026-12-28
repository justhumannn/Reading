import { StyleSheet, Text, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { colors } from '@/theme';

import { GENRE_OPTIONS, genreColor } from './genreOptions';
import { canChoosePeriod, type GenreFilter, type LibraryFilter } from './libraryFilter';
import { PeriodField } from './PeriodField';

const GENRE_FILTERS: readonly (readonly [GenreFilter | 'all', string])[] = [['all', '전체'], ...GENRE_OPTIONS, ['none', '갈래 없음']];

type Props = { filter: LibraryFilter; error: string | null; onChange: (changes: Partial<LibraryFilter>) => void };

export function FilterPanel({ filter, error, onChange }: Props) {
  return (
    <View style={styles.panel}>
      <View style={styles.field}>
        <Text style={styles.label}>갈래</Text>
        <ChoiceGroup label="갈래" options={GENRE_FILTERS} value={filter.genre} onChange={(genre) => onChange({ genre })} colorOf={genreColor} />
      </View>
      {canChoosePeriod(filter) && (
        <View style={styles.field}>
          <Text style={styles.label}>다 읽은 때</Text>
          <PeriodField filter={filter} error={error} onChange={onChange} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 18, paddingBottom: 8 },
  field: { gap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
});
