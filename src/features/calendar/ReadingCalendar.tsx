import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { CalendarMonth, MAX_FONT_SCALE } from '@/components/CalendarMonth';
import { ErrorMessage } from '@/components/ErrorMessage';
import type { LibraryEntry } from '@/features/library/entry';
import { MAX_WIDTH, SCREEN_PADDING } from '@/features/library/listStyles';
import { useLibraryBooks } from '@/features/library/useLibraryBooks';
import { BookCover, COVER_RATIO, type SummaryBook } from '@/features/search/BookSummary';
import { DAYS_IN_WEEK, describeDay, toLocalDate, toMonth } from '@/lib/date';
import { colors, radius } from '@/theme';

import { fetchReadingDays } from './readingDays';

/** 이웃한 표지 사이의 틈. */
const COVER_GAP = 6;
const MAX_COVER_WIDTH = 64;
const DAY_NUMBER_HEIGHT = 20;

type DayBook = { entry: LibraryEntry; book: SummaryBook };

function useReadingMonth(month: string) {
  const days = useQuery({ queryKey: ['library', 'calendar', month], queryFn: () => fetchReadingDays(month) });
  // 같은 책을 여러 날 읽었어도 책 정보는 한 번만 묻는다.
  const entries = [...new Map((days.data ?? []).map(({ entry }) => [entry.id, entry])).values()];
  const { books, hasError: hasBookError, retry: retryBooks } = useLibraryBooks(entries);
  const bookOf = new Map(entries.map((entry, index) => [entry.id, books[index]]));
  const byDate = new Map((days.data ?? []).flatMap(({ readOn, entry }): [string, DayBook][] => {
    const book = bookOf.get(entry.id);
    return book ? [[readOn, { entry, book }]] : [];
  }));
  return { byDate, hasLoaded: days.data !== undefined, hasError: days.isError, retry: days.refetch, hasBookError, retryBooks };
}

/** 책을 읽은 날마다, 그날 가장 먼저 읽은 책의 표지를 띄운 달력. */
export function ReadingCalendar({ onOpenEntry }: { onOpenEntry: (entryId: string) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(() => toMonth(today));
  const { byDate, hasLoaded, hasError, retry, hasBookError, retryBooks } = useReadingMonth(month);

  const cellWidth = (Math.min(width, MAX_WIDTH) - SCREEN_PADDING * 2) / DAYS_IN_WEEK;
  const coverWidth = Math.min(Math.floor(cellWidth) - COVER_GAP, MAX_COVER_WIDTH);
  const numberHeight = DAY_NUMBER_HEIGHT * Math.min(Math.max(1, fontScale), MAX_FONT_SCALE);
  const cellHeight = numberHeight + coverWidth * COVER_RATIO + COVER_GAP;

  return (
    <View style={styles.calendar}>
      <CalendarMonth
        month={month}
        today={today}
        cellHeight={cellHeight}
        hidesEmptyWeeks
        onChangeMonth={setMonth}
        renderDay={(date) => <Day date={date} today={today} read={byDate.get(date)} coverWidth={coverWidth} onOpenEntry={onOpenEntry} />}
      />
      {hasError ? (
        <>
          <ErrorMessage message="읽은 날을 불러오지 못했어요." />
          <Button variant="plain" label="다시 시도" onPress={() => retry()} />
        </>
      ) : !hasLoaded && <ActivityIndicator accessibilityLabel="읽은 날을 불러오는 중" color={colors.ink} />}
      {hasBookError && <Button variant="plain" label="책 정보 다시 불러오기" onPress={retryBooks} />}
    </View>
  );
}

type DayProps = { date: string; today: string; read: DayBook | undefined; coverWidth: number; onOpenEntry: (entryId: string) => void };

function Day({ date, today, read, coverWidth, onOpenEntry }: DayProps) {
  const label = describeDay(date, today);
  const number = (
    <Text
      accessibilityLabel={label}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[styles.number, date > today && styles.futureNumber, date === today && styles.todayNumber]}
    >
      {Number(date.slice(8))}
    </Text>
  );
  if (!read) return <View style={styles.day}>{number}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${read.book.title}`}
      onPress={() => onOpenEntry(read.entry.id)}
      style={({ pressed }) => [styles.day, pressed && styles.pressed]}
    >
      {number}
      <BookCover key={read.book.coverUrl} url={read.book.coverUrl} width={coverWidth} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 8 },
  day: { flex: 1, alignItems: 'center', gap: 2 },
  pressed: { opacity: 0.6 },
  number: { minWidth: 24, color: colors.ink, fontSize: 13, lineHeight: 18, textAlign: 'center', fontVariant: ['tabular-nums'] },
  futureNumber: { color: colors.emptySlot },
  todayNumber: { fontWeight: '700', color: colors.label, backgroundColor: colors.ink, borderRadius: radius, overflow: 'hidden' },
});
