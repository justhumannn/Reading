import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors, fonts, radius } from '@/theme';

import type { LibraryFilter } from './libraryFilter';
import { listStyles } from './listStyles';
import { PeriodField } from './PeriodField';

export type HomeView = 'tower' | 'covers';
const VIEW_LABELS: readonly (readonly [HomeView, string])[] = [['tower', '책 탑'], ['covers', '표지']];
const ICON_SIZE = 24;

type Props = {
  view: HomeView;
  onChangeView: (view: HomeView) => void;
  filter: LibraryFilter;
  onChangeFilter: (changes: Partial<LibraryFilter>) => void;
  filterError: string | null;
  /** 걸어 둔 기간. 전체 기간이면 null이다. */
  period: string | null;
  total: number | undefined;
  onFindBook: () => void;
  onScan: () => void;
};

export function HomeHeader({ view, onChangeView, filter, onChangeFilter, filterError, period, total, onFindBook, onScan }: Props) {
  const [isChoosing, setIsChoosing] = useState(false);
  return (
    <View style={[listStyles.section, styles.header]}>
      <View style={styles.finder}>
        <Pressable accessibilityRole="button" accessibilityLabel="책 찾기" onPress={onFindBook} style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
          <Ionicons name="search" size={ICON_SIZE} color={colors.inkMuted} />
          <Text style={styles.searchText}>책 찾기</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="바코드로 찾기" onPress={onScan} style={({ pressed }) => [styles.scan, pressed && styles.pressed]}>
          <Ionicons name="barcode-outline" size={28} color={colors.ink} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`다 읽은 때 고르기, ${period ?? '전체'}${total === undefined ? '' : `, ${total}권`}`}
        accessibilityState={{ expanded: isChoosing }}
        aria-expanded={isChoosing}
        onPress={() => setIsChoosing(!isChoosing)}
        style={({ pressed }) => [styles.period, pressed && styles.pressed]}
      >
        <Text style={styles.periodText}>{period ?? '전체 보기'}</Text>
        {total !== undefined && <Text style={styles.total}>{total}권</Text>}
        <Ionicons name={isChoosing ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
      </Pressable>
      {isChoosing ? <PeriodField filter={filter} error={filterError} onChange={onChangeFilter} /> : <ErrorMessage message={filterError} />}
      <ChoiceGroup label="보기 방식" options={VIEW_LABELS} value={view} onChange={onChangeView} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12, paddingTop: 12, paddingBottom: 16 },
  finder: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.label, borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius },
  searchText: { flexShrink: 1, color: colors.inkMuted, fontSize: 17 },
  // 그림의 여백만큼 당겨 오른쪽 끝을 맞춘다.
  scan: { width: 48, height: 48, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  period: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignSelf: 'flex-start', columnGap: 8 },
  periodText: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  total: { color: colors.inkMuted, fontSize: 18, fontVariant: ['tabular-nums'] },
});
