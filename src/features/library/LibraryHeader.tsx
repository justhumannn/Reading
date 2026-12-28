import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { ScreenTitle } from '@/components/ScreenTitle';
import { colors } from '@/theme';

import type { ReadingStatus } from './entry';
import { FilterPanel } from './FilterPanel';
import { type LibraryFilter, NO_FILTER } from './libraryFilter';
import { listStyles } from './listStyles';
import { STATUS_LABELS } from './statusLabels';

type Counts = Record<ReadingStatus, number>;

type Props = {
  counts: Counts | undefined;
  filter: LibraryFilter;
  onChangeFilter: (filter: LibraryFilter) => void;
  filterError: string | null;
  /** 걸어 둔 갈래와 기간, 맞는 권수. 조건이 없으면 null이다. */
  result: string | null;
};

/** 읽기 상태마다 몇 권인지 함께 적는다. */
function toStatusOptions(counts: Counts | undefined): [LibraryFilter['status'], string][] {
  const total = counts && Object.values(counts).reduce((sum, count) => sum + count, 0);
  const withCount = (label: string, count: number | undefined) => (count === undefined ? label : `${label} ${count}`);
  return [['all', withCount('전체', total)], ...STATUS_LABELS.map(([status, label]): [ReadingStatus, string] => [status, withCount(label, counts?.[status])])];
}

export function LibraryHeader({ counts, filter, onChangeFilter, filterError, result }: Props) {
  const [isFiltering, setIsFiltering] = useState(false);
  return (
    <View style={[listStyles.section, styles.header]}>
      <View style={styles.titleRow}>
        <ScreenTitle>서재</ScreenTitle>
        <Button variant="plain" label={isFiltering ? '거르기 닫기' : '거르기'} onPress={() => setIsFiltering(!isFiltering)} />
      </View>
      <ChoiceGroup label="읽기 상태" options={toStatusOptions(counts)} value={filter.status} onChange={(status) => onChangeFilter({ ...filter, status })} />
      {isFiltering
        ? <FilterPanel filter={filter} error={filterError} onChange={(changes) => onChangeFilter({ ...filter, ...changes })} />
        : <ErrorMessage message={filterError} />}
      {result && (
        <View style={styles.controls}>
          <Text accessibilityLiveRegion="polite" style={styles.result}>{result}</Text>
          <Button variant="plain" label="모두 보기" onPress={() => onChangeFilter({ ...NO_FILTER, status: filter.status })} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 14, paddingTop: 16, paddingBottom: 8 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 오른쪽 끝에 맞춘다.
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  result: { flexShrink: 1, color: colors.ink, fontSize: 16, lineHeight: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
