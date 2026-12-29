import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { isRealDate, shiftMonth, toCalendarDays, toLocalDate } from '@/lib/date';
import { colors, radius } from '@/theme';

import { Button } from './Button';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MONTHS_IN_YEAR = 12;
/** 일곱 칸이 좁은 화면에도 들어가도록, 달력 안의 글자는 이보다 더 키우지 않는다. */
const MAX_FONT_SCALE = 1.4;

const toMonth = (date: string): string => date.slice(0, 7);
const earlier = (a: string, b: string): string => (a < b ? a : b);

function describeDay(date: string, today: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일${date === today ? ', 오늘' : ''}`;
}

type Props = { label: string; value: string; onChoose: (date: string) => void; onClose: () => void };

/** 날짜 하나를 고르는 달력. 앱에 적는 날짜는 모두 지난 일이라 오늘까지만 고를 수 있다. */
export function CalendarDialog({ label, value, onChoose, onClose }: Props) {
  const today = toLocalDate(new Date());
  const lastMonth = toMonth(today);
  const [month, setMonth] = useState(() => toMonth(isRealDate(value) ? earlier(value, today) : today));
  const [year, monthOfYear] = month.split('-').map(Number);
  const move = (count: number) => setMonth(earlier(shiftMonth(month, count), lastMonth));

  return (
    <Modal transparent visible onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.screen}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 달력 닫기`} onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View accessibilityLabel={`${label} 달력`} style={styles.dialog}>
          <View style={styles.header}>
            <Stepper unit="해" text={`${year}년`} isLast={month.slice(0, 4) === lastMonth.slice(0, 4)} onStep={(step) => move(step * MONTHS_IN_YEAR)} />
            <Stepper unit="달" text={`${monthOfYear}월`} isLast={month === lastMonth} onStep={move} />
          </View>
          <View style={styles.grid}>
            {WEEKDAYS.map((weekday) => (
              <View key={weekday} style={styles.weekday}><Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.weekdayText}>{weekday}</Text></View>
            ))}
            {toCalendarDays(month).map((date, index) => date
              ? <Day key={date} date={date} today={today} isSelected={date === value} onPress={() => onChoose(date)} />
              : <View key={`empty-${index}`} style={styles.day} />)}
          </View>
          <View style={styles.footer}>
            <Button variant="plain" label="오늘" onPress={() => onChoose(today)} />
            {value !== '' && <Button variant="plain" label="지우기" onPress={() => onChoose('')} />}
          </View>
        </View>
      </View>
    </Modal>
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

function Day({ date, today, isSelected, onPress }: { date: string; today: string; isSelected: boolean; onPress: () => void }) {
  const isFuture = date > today;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={describeDay(date, today)}
      accessibilityState={{ selected: isSelected, disabled: isFuture }}
      aria-selected={isSelected}
      disabled={isFuture}
      onPress={onPress}
      style={({ pressed }) => [styles.day, date === today && styles.today, isSelected && styles.selected, pressed && styles.pressed]}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.dayText, isFuture && styles.futureText, isSelected && styles.selectedText]}>{Number(date.slice(8))}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  // 뒤의 화면을 서가 색으로 덮어, 그림자 없이도 달력이 앞에 보이게 한다.
  backdrop: { backgroundColor: colors.shelf, opacity: 0.85 },
  dialog: { width: '100%', maxWidth: 360, padding: 10, backgroundColor: colors.label, borderWidth: 1.5, borderColor: colors.ink, borderRadius: radius },
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepDisabled: { opacity: 0.3 },
  stepperText: { minWidth: 36, color: colors.ink, fontSize: 17, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  weekdayText: { color: colors.inkMuted, fontSize: 13 },
  day: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius },
  today: { borderWidth: 1.5, borderColor: colors.fieldBorder },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  pressed: { opacity: 0.6 },
  dayText: { color: colors.ink, fontSize: 17, fontVariant: ['tabular-nums'] },
  futureText: { color: colors.emptySlot },
  selectedText: { color: colors.label, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
});
