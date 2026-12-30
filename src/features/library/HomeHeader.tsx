import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DropdownChoice } from '@/components/DropdownChoice';
import { colors, fonts, radius } from '@/theme';

import { canChoosePeriod, type LibraryFilter, type Period, PERIOD_LABELS } from './libraryFilter';
import { listStyles } from './listStyles';
import { CustomPeriod } from './PeriodField';
import { STATUS_LABELS } from './statusLabels';

export type HomeTab = 'books' | 'calendar';
export type HomeView = 'tower' | 'shelf' | 'covers';
const VIEW_LABELS: readonly (readonly [HomeView, string])[] = [['tower', '책 탑'], ['shelf', '책장'], ['covers', '표지']];
const STATUS_FILTERS: readonly (readonly [LibraryFilter['status'], string])[] = [['all', '전체'], ...STATUS_LABELS];
/** 옆의 읽기 상태도 ‘전체’일 수 있으므로, 무엇의 전체인지 적는다. */
const PERIOD_FILTERS = PERIOD_LABELS.map(([period, label]): [Period, string] => [period, period === 'all' ? '전체 기간' : label]);
const ICON_SIZE = 24;

type Props = {
  tab: HomeTab;
  onChangeTab: (tab: HomeTab) => void;
  view: HomeView;
  onChangeView: (view: HomeView) => void;
  filter: LibraryFilter;
  onChangeFilter: (changes: Partial<LibraryFilter>) => void;
  filterError: string | null;
  onFindBook: () => void;
  onScan: () => void;
  /** 탭 옆에 두는, 책장을 넘기는 단추. */
  bookcaseNav?: ReactNode;
};

export function HomeHeader({ tab, onChangeTab, view, onChangeView, filter, onChangeFilter, filterError, onFindBook, onScan, bookcaseNav }: Props) {
  // 캘린더는 읽은 날을 모두 보여주므로, 책을 고르고 늘어놓는 방식을 묻지 않는다.
  const isBooks = tab === 'books';
  const hasPeriod = isBooks && canChoosePeriod(filter);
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
      <View style={styles.heading}>
        <View accessibilityRole="tablist" style={styles.tabs}>
          <Tab title="내 책" isSelected={isBooks} onPress={() => onChangeTab('books')} />
          <Tab title="캘린더" isSelected={!isBooks} onPress={() => onChangeTab('calendar')} />
        </View>
        {bookcaseNav}
      </View>
      {isBooks && (
        <View style={styles.choices}>
          <DropdownChoice label="읽기 상태" options={STATUS_FILTERS} value={filter.status} onChange={(status) => onChangeFilter({ status })} />
          {hasPeriod && <DropdownChoice label="다 읽은 때" options={PERIOD_FILTERS} value={filter.period} onChange={(period) => onChangeFilter({ period })} />}
          <DropdownChoice label="보기 방식" options={VIEW_LABELS} value={view} onChange={onChangeView} />
        </View>
      )}
      {hasPeriod && <CustomPeriod filter={filter} error={filterError} onChange={onChangeFilter} />}
    </View>
  );
}

type TabProps = { title: string; isSelected: boolean; onPress: () => void };

function Tab({ title, isSelected, onPress }: TabProps) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, isSelected && styles.selectedTab, pressed && styles.pressed]}
    >
      <Text style={[styles.tabText, !isSelected && styles.otherTabText]}>{title}</Text>
    </Pressable>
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
  // 단추가 생겨도 책장이 아래로 밀리지 않게 탭과 한 줄에 두고, 좁거나 글자가 크면 다음 줄로 넘긴다.
  heading: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  tabs: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  // 고른 탭은 색만이 아니라 밑줄로도 구별한다.
  tab: { flexShrink: 1, minHeight: 48, justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  selectedTab: { borderColor: colors.ink },
  tabText: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  otherTabText: { color: colors.inkMuted },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
