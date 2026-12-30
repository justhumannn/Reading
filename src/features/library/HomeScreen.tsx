import { useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReadingCalendar } from '@/features/calendar/ReadingCalendar';
import { toLocalDate } from '@/lib/date';

import { BookcaseNav } from './BookcaseNav';
import { BookcasePager } from './BookcasePager';
import { CoverCell } from './CoverCell';
import { layOutGrid, toRows } from './coverGrid';
import { EMPTY_TITLES, EmptyBookcase, EmptyMessage, EmptyShelf, NoMatch } from './EmptyLibrary';
import { EntryListStatus } from './EntryListStatus';
import { HomeHeader, type HomeTab, type HomeView } from './HomeHeader';
import { type LibraryFilter, type LibraryQuery, NO_FILTER, resolveFilter } from './libraryFilter';
import { listStyles, MAX_WIDTH, SCREEN_PADDING } from './listStyles';
import { layOutShelfBook, SIDE_PANEL, toBookcases, toShelves } from './shelf';
import { ShelfSpine } from './ShelfSpine';
import { toSpine } from './spine';
import { TowerSpine } from './TowerSpine';
import { useEntryList } from './useEntryList';

/** 홈은 다 읽은 책부터 보여준다. */
const FINISHED: LibraryFilter = { ...NO_FILTER, status: 'finished' };
/** 가장 얇은 책으로도 휴대폰 한 화면이 차는 권수. 나눠 그리면 맨 아래 책이 나중에 끼어들어 탑이 튀어 오른다. */
const INITIAL_SPINES = 20;

type Props = { onFindBook: () => void; onScan: () => void; onOpenEntry: (entryId: string) => void };

export function HomeScreen({ onFindBook, onScan, onOpenEntry }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const screenWidth = Math.min(width, MAX_WIDTH);
  const [tab, setTab] = useState<HomeTab>('books');
  const [view, setView] = useState<HomeView>('tower');
  const [filter, setFilter] = useState(FINISHED);
  const [bookcaseIndex, setBookcaseIndex] = useState(0);
  const pager = useRef<FlatList>(null);
  const { query, error: filterError } = resolveFilter(filter, toLocalDate(new Date()));
  const hasPeriod = query.from !== null || query.to !== null;
  const isTower = view === 'tower';
  const isShelf = view === 'shelf';
  const isCalendar = tab === 'calendar';

  const listQuery: LibraryQuery = isShelf ? { ...query, isOldestFirst: true } : query;
  const { entries, total, hasLoaded, books, isBookLoading, details, photoUrls, loadMore, isLoading, ...status } = useEntryList(listQuery, view === 'covers' ? 'cover' : 'spine');
  const contentWidth = screenWidth - SCREEN_PADDING * 2;
  const grid = layOutGrid(contentWidth, fontScale);
  const items = entries.flatMap((entry, index) => {
    const book = books[index];
    const spine = toSpine(entry, details[index], photoUrls[index]);
    return book ? [{ entry, book, spine, ...layOutShelfBook(spine, fontScale), open: () => onOpenEntry(entry.id) }] : [];
  });
  // 두께를 모른 채 꽂으면 정보가 올 때 책이 다른 칸으로 튄다. 기다리는 책 앞까지만 꽂는다.
  const firstWaiting = isShelf ? isBookLoading.indexOf(true) : -1;
  const isWaiting = firstWaiting !== -1;
  const shelves = isShelf ? toShelves(items.slice(0, isWaiting ? firstWaiting : undefined), contentWidth - SIDE_PANEL * 2) : [];
  const bookcases = toBookcases(shelves);
  // 책을 지우면 보고 있던 책장이 없어질 수 있다.
  const currentIndex = Math.max(0, Math.min(bookcaseIndex, bookcases.length - 1));
  const rows = isShelf || isCalendar ? [] : toRows(items, isTower ? 1 : grid.columns);
  const empty = hasPeriod ? <NoMatch hasPeriod />
    : filter.status !== 'finished' ? <EmptyMessage title={EMPTY_TITLES[filter.status]} hint="책을 찾아 담을 수 있어요." />
    : isShelf ? <EmptyBookcase /> : <EmptyShelf />;

  // 다른 탭을 보고 오면 책장은 첫 책장부터 다시 그려진다.
  const changeTab = (next: HomeTab) => {
    setTab(next);
    setBookcaseIndex(0);
  };
  const changeView = (next: HomeView) => {
    setView(next);
    setBookcaseIndex(0);
  };
  const changeFilter = (changes: Partial<LibraryFilter>) => {
    setFilter({ ...filter, ...changes });
    setBookcaseIndex(0);
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={listStyles.screen}>
      <FlatList
        testID="home-entries"
        data={rows}
        // 책을 더 불러와 마지막 줄이 차도 그 줄을 새로 그리지 않게, 첫 책으로 줄을 구별한다.
        keyExtractor={(row, index) => row[0]?.entry.id ?? String(index)}
        contentContainerStyle={[listStyles.body, styles.aboveFloor]}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={isTower ? INITIAL_SPINES : undefined}
        onEndReached={isShelf || isCalendar ? undefined : loadMore}
        // 책이 몇 권 없을 때도 탑은 화면 아래쪽에서부터 쌓인다.
        ListHeaderComponentStyle={isTower && !isCalendar && entries.length > 0 && styles.aboveTower}
        ListHeaderComponent={
          <HomeHeader
            tab={tab}
            onChangeTab={changeTab}
            view={view}
            onChangeView={changeView}
            filter={filter}
            onChangeFilter={changeFilter}
            filterError={filterError}
            onFindBook={onFindBook}
            onScan={onScan}
            bookcaseNav={!isCalendar && bookcases.length > 1 && (
              <BookcaseNav
                index={currentIndex}
                count={bookcases.length}
                isCountKnown={!isWaiting && total !== undefined && entries.length >= total}
                onGoTo={(index) => pager.current?.scrollToIndex({ index })}
              />
            )}
          />
        }
        // 캘린더와 옆으로 넘기는 책장은 세로 목록의 줄로 두지 않고, 줄이 없는 자리에 통째로 놓는다.
        ListEmptyComponent={isCalendar ? (
          <View style={listStyles.section}><ReadingCalendar onOpenEntry={onOpenEntry} /></View>
        ) : bookcases.length > 0 ? (
          <BookcasePager
            // 분류를 바꾸면 첫 책장부터 다시 보여준다.
            key={JSON.stringify(query)}
            ref={pager}
            bookcases={bookcases}
            width={screenWidth}
            index={currentIndex}
            onChangeIndex={setBookcaseIndex}
            onNearEnd={loadMore}
            keyOf={({ entry }) => entry.id}
            renderBook={({ entry, book, spine, length, thickness, open }) => <ShelfSpine entry={entry} book={book} spine={spine} length={length} thickness={thickness} onPress={open} />}
          />
        ) : hasLoaded && !isWaiting ? empty : undefined}
        renderItem={({ item: row }) => {
          if (isTower) return <>{row.map(({ entry, book, spine, open }) => <TowerSpine key={entry.id} entry={entry} book={book} spine={spine} screenWidth={screenWidth} onPress={open} />)}</>;
          return (
            <View style={[listStyles.section, styles.row, { gap: grid.gap }]}>
              {row.map(({ entry, book, open }) => <CoverCell key={entry.id} entry={entry} book={book} width={grid.cellWidth} onPress={open} />)}
            </View>
          );
        }}
        ListFooterComponent={isCalendar ? undefined : <View style={listStyles.section}><EntryListStatus {...status} isLoading={isLoading || isWaiting} /></View>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  aboveTower: { marginBottom: 'auto' },
  aboveFloor: { paddingBottom: 24 },
  row: { flexDirection: 'row', paddingBottom: 12 },
});
