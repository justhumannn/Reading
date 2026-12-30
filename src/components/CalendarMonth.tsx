import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DAYS_IN_WEEK, shiftMonth, toCalendarDays, toMonth } from '@/lib/date';
import { colors } from '@/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MONTHS_IN_YEAR = 12;
/** 일곱 칸이 좁은 화면에도 들어가도록, 달력 안의 글자는 이보다 더 키우지 않는다. */
export const MAX_FONT_SCALE = 1.4;

type Props = {
  month: string;
  today: string;
  cellHeight: number;
  /** 칸이 크면 빈 주가 화면을 많이 차지하므로, 달의 크기가 달라지더라도 끝의 빈 주를 접는다. */
  hidesEmptyWeeks?: boolean;
  onChangeMonth: (month: string) => void;
  renderDay: (date: string) => ReactNode;
};

/** 해와 달을 넘기는 한 달 치 달력. 앱의 날짜는 모두 지난 일이라 이번 달까지만 넘긴다. */
export function CalendarMonth({ month, today, cellHeight, hidesEmptyWeeks = false, onChangeMonth, renderDay }: Props) {
  const lastMonth = toMonth(today);
  const [year, monthOfYear] = month.split('-').map(Number);
  const days = toCalendarDays(month);
  const weekCount = Math.ceil((days.findLastIndex((date) => date !== null) + 1) / DAYS_IN_WEEK);
  const move = (count: number) => {
    const next = shiftMonth(month, count);
    onChangeMonth(next < lastMonth ? next : lastMonth);
  };

  return (
    <View>
      <View style={styles.header}>
        <Stepper unit="해" text={`${year}년`} isLast={month.slice(0, 4) === lastMonth.slice(0, 4)} onStep={(step) => move(step * MONTHS_IN_YEAR)} />
        <Stepper unit="달" text={`${monthOfYear}월`} isLast={month === lastMonth} onStep={move} />
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map((weekday) => (
          <View key={weekday} style={styles.weekday}><Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.weekdayText}>{weekday}</Text></View>
        ))}
        {(hidesEmptyWeeks ? days.slice(0, weekCount * DAYS_IN_WEEK) : days).map((date, index) => (
          <View key={date ?? `empty-${index}`} style={[styles.cell, { height: cellHeight }]}>{date && renderDay(date)}</View>
        ))}
      </View>
    </View>
  );
}

type StepperProps = { unit: '해' | '달'; text: string; isLast: boolean; onStep: (step: 1 | -1) => void };

function Stepper({ unit, text, isLast, onStep }: StepperProps) {
  return (
    <View style={styles.stepper}>
      <StepButton label={`이전 ${unit}`} icon="chevron-back" onPress={() => onStep(-1)} />
      <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.stepperText}>{text}</Text>
      <StepButton label={`다음 ${unit}`} icon="chevron-forward" disabled={isLast} onPress={() => onStep(1)} />
    </View>
  );
}

type StepButtonProps = { label: string; icon: 'chevron-back' | 'chevron-forward'; disabled?: boolean; onPress: () => void };

function StepButton({ label, icon, disabled = false, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.step, disabled && styles.stepDisabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepDisabled: { opacity: 0.3 },
  stepperText: { minWidth: 36, color: colors.ink, fontSize: 17, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / DAYS_IN_WEEK}%`, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  weekdayText: { color: colors.inkMuted, fontSize: 13 },
  cell: { width: `${100 / DAYS_IN_WEEK}%` },
  pressed: { opacity: 0.6 },
});
