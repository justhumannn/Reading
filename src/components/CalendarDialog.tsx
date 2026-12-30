import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { describeDay, isRealDate, toLocalDate, toMonth } from '@/lib/date';
import { colors, radius } from '@/theme';

import { Button } from './Button';
import { CalendarMonth, MAX_FONT_SCALE } from './CalendarMonth';

const DAY_HEIGHT = 44;

type Props = { label: string; value: string; onChoose: (date: string) => void; onClose: () => void };

/** 날짜 하나를 고르는 달력. 앱에 적는 날짜는 모두 지난 일이라 오늘까지만 고를 수 있다. */
export function CalendarDialog({ label, value, onChoose, onClose }: Props) {
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(() => toMonth(isRealDate(value) && value < today ? value : today));

  return (
    <Modal transparent visible onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.screen}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 달력 닫기`} onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View accessibilityLabel={`${label} 달력`} style={styles.dialog}>
          <CalendarMonth
            month={month}
            today={today}
            cellHeight={DAY_HEIGHT}
            onChangeMonth={setMonth}
            renderDay={(date) => <Day date={date} today={today} isSelected={date === value} onPress={() => onChoose(date)} />}
          />
          <View style={styles.footer}>
            <Button variant="plain" label="오늘" onPress={() => onChoose(today)} />
            {value !== '' && <Button variant="plain" label="지우기" onPress={() => onChoose('')} />}
          </View>
        </View>
      </View>
    </Modal>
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
  day: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius },
  today: { borderWidth: 1.5, borderColor: colors.fieldBorder },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  pressed: { opacity: 0.6 },
  dayText: { color: colors.ink, fontSize: 17, fontVariant: ['tabular-nums'] },
  futureText: { color: colors.emptySlot },
  selectedText: { color: colors.label, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
});
