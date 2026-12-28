import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { signOut } from '@/features/auth/authService';
import { colors, fonts } from '@/theme';

import type { ReadingStatus } from './entry';
import { FilterPanel } from './FilterPanel';
import { type LibraryFilter, type LibraryView, NO_FILTER } from './libraryFilter';
import { STATUS_LABELS } from './statusLabels';

const VIEW_LABELS: readonly (readonly [LibraryView, string])[] = [['covers', '표지'], ['tower', '책 탑']];

type Props = {
  counts: Record<ReadingStatus, number> | undefined;
  view: LibraryView;
  onChangeView: (view: LibraryView) => void;
  filter: LibraryFilter;
  onChangeFilter: (filter: LibraryFilter) => void;
  filterError: string | null;
  /** 걸어 둔 조건과 맞는 권수. 조건이 없으면 null이다. */
  result: string | null;
  onFindBook: () => void;
  onBrowsePlaces: () => void;
};

export function LibraryHeader({ counts, view, onChangeView, filter, onChangeFilter, filterError, result, onFindBook, onBrowsePlaces }: Props) {
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [isFiltering, setIsFiltering] = useState(false);
  const handleSignOut = async () => {
    const signedOut = await signOut();
    setSignOutError(signedOut.ok ? null : signedOut.message);
  };
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>내 서재</Text>
        <Button variant="plain" label="로그아웃" onPress={handleSignOut} />
      </View>
      <ErrorMessage message={signOutError} />
      <Button label="책 찾기" onPress={onFindBook} />
      <View style={styles.links}><Button variant="plain" label="장소 둘러보기" onPress={onBrowsePlaces} /></View>
      {counts && <StatusCounts counts={counts} />}
      <View style={styles.controls}>
        <ChoiceGroup label="보기 방식" options={VIEW_LABELS} value={view} onChange={onChangeView} />
        <Button variant="plain" label={isFiltering ? '거르기 닫기' : '거르기'} onPress={() => setIsFiltering(!isFiltering)} />
      </View>
      {isFiltering
        ? <FilterPanel filter={filter} view={view} error={filterError} onChange={(changes) => onChangeFilter({ ...filter, ...changes })} />
        : <ErrorMessage message={filterError} />}
      {result && (
        <View style={styles.controls}>
          <Text accessibilityLiveRegion="polite" style={styles.result}>{result}</Text>
          <Button variant="plain" label="모두 보기" onPress={() => onChangeFilter(NO_FILTER)} />
        </View>
      )}
    </View>
  );
}

function StatusCounts({ counts }: { counts: Record<ReadingStatus, number> }) {
  return (
    <View style={styles.counts}>
      {STATUS_LABELS.map(([status, label]) => (
        <View key={status} accessible accessibilityLabel={`${label} ${counts[status]}권`} style={styles.countItem}>
          <Text style={styles.countLabel}>{label}</Text>
          <Text style={styles.count}>{counts[status]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 14, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  links: { alignItems: 'flex-start', marginLeft: -12, marginVertical: -8 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 4 },
  countItem: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  count: { color: colors.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  countLabel: { color: colors.inkMuted, fontSize: 16 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  result: { flexShrink: 1, color: colors.ink, fontSize: 16, lineHeight: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
