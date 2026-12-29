import { useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SourceCredit } from '@/features/search/SourceCredit';

import { CoverCell } from './CoverCell';
import { layOutGrid, toRows } from './coverGrid';
import { EmptyShelf, NoMatch } from './EmptyLibrary';
import { EntryListStatus } from './EntryListStatus';
import { HomeHeader, type HomeView } from './HomeHeader';
import { describePeriod, type LibraryFilter, NO_FILTER, resolveFilter } from './libraryFilter';
import { listStyles, MAX_WIDTH, SCREEN_PADDING } from './listStyles';
import { toLocalDate } from './recordDraft';
import { toSpine } from './spine';
import { TowerSpine } from './TowerSpine';
import { useEntryList } from './useEntryList';

/** 홈에는 다 읽은 책만 쌓는다. */
const FINISHED: LibraryFilter = { ...NO_FILTER, status: 'finished' };
/** 가장 얇은 책으로도 휴대폰 한 화면이 차는 권수. 나눠 그리면 맨 아래 책이 나중에 끼어들어 탑이 튀어 오른다. */
const INITIAL_SPINES = 20;

type Props = { onFindBook: () => void; onScan: () => void; onOpenEntry: (entryId: string) => void };

export function HomeScreen({ onFindBook, onScan, onOpenEntry }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const screenWidth = Math.min(width, MAX_WIDTH);
  const [view, setView] = useState<HomeView>('tower');
  const [filter, setFilter] = useState(FINISHED);
  const { query, error: filterError } = resolveFilter(filter, toLocalDate(new Date()));
  const period = describePeriod(query, filter.period);
  const isTower = view === 'tower';

  const { entries, total, hasLoaded, books, details, photoUrls, sources, loadMore, ...status } = useEntryList(query, isTower ? 'spine' : 'cover');
  const grid = layOutGrid(screenWidth - SCREEN_PADDING * 2, fontScale);
  const columns = isTower ? 1 : grid.columns;
  const credit = sources.length > 0 && <View style={listStyles.section}><SourceCredit books={sources} /></View>;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={listStyles.screen}>
      <FlatList
        testID="home-entries"
        data={toRows(entries, columns)}
        // 책을 더 불러와 마지막 줄이 차도 그 줄을 새로 그리지 않게, 첫 책으로 줄을 구별한다.
        keyExtractor={(row, index) => row[0]?.id ?? String(index)}
        contentContainerStyle={[listStyles.body, isTower && styles.aboveFloor]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={isTower ? INITIAL_SPINES : undefined}
        onEndReached={loadMore}
        // 책이 몇 권 없을 때도 탑은 화면 아래쪽에서부터 쌓인다.
        ListHeaderComponentStyle={isTower && entries.length > 0 && styles.aboveTower}
        ListHeaderComponent={
          <>
            <HomeHeader
              view={view}
              onChangeView={setView}
              filter={filter}
              onChangeFilter={(changes) => setFilter({ ...filter, ...changes })}
              filterError={filterError}
              period={period}
              total={total}
              onFindBook={onFindBook}
              onScan={onScan}
            />
            {isTower && credit}
          </>
        }
        ListEmptyComponent={!hasLoaded ? undefined : period ? <NoMatch hasPeriod /> : <EmptyShelf />}
        renderItem={({ item: row, index: rowIndex }) => {
          const cells = row.map((entry, column) => {
            const index = rowIndex * columns + column;
            const book = books[index];
            if (!book) return null;
            const open = () => onOpenEntry(entry.id);
            if (!isTower) return <CoverCell key={entry.id} entry={entry} book={book} width={grid.cellWidth} onPress={open} />;
            return <TowerSpine key={entry.id} entry={entry} book={book} spine={toSpine(entry, details[index], photoUrls[index])} screenWidth={screenWidth} onPress={open} />;
          });
          return isTower ? <>{cells}</> : <View style={[listStyles.section, styles.row, { gap: grid.gap }]}>{cells}</View>;
        }}
        ListFooterComponent={
          <>
            <View style={listStyles.section}><EntryListStatus {...status} /></View>
            {!isTower && credit}
          </>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  aboveTower: { marginBottom: 'auto' },
  aboveFloor: { paddingBottom: 24 },
  row: { flexDirection: 'row', paddingBottom: 12 },
});
