import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { formatDateInput } from '@/lib/date';
import { colors } from '@/theme';

import { CalendarDialog } from './CalendarDialog';
import { ACCESSORY_WIDTH, TextField } from './TextField';

/** 날짜 열 글자와 달력 단추가 함께 들어가는 폭. 둘이 나란히 설 수 없으면 다음 줄로 내린다. */
const MIN_WIDTH = 168;

type Props = { label: string; value: string; onChange: (value: string) => void };

/** 날짜 칸. 숫자로 적거나, 오른쪽 단추를 눌러 달력에서 고른다. */
export function DateField({ label, value, onChange }: Props) {
  const { fontScale } = useWindowDimensions();
  const [isOpen, setIsOpen] = useState(false);

  const open = () => {
    Keyboard.dismiss();
    setIsOpen(true);
  };
  const choose = (date: string) => {
    setIsOpen(false);
    onChange(date);
  };

  return (
    <View style={[styles.field, { flexBasis: MIN_WIDTH * Math.max(1, fontScale) }]}>
      <TextField
        label={label}
        value={value}
        onChangeText={(text) => onChange(formatDateInput(text))}
        keyboardType="number-pad"
        placeholder="연-월-일"
        accessory={
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}, 달력에서 고르기`} onPress={open} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Ionicons name="calendar-outline" size={22} color={colors.ink} />
          </Pressable>
        }
      />
      {isOpen && <CalendarDialog label={label} value={value} onChoose={choose} onClose={() => setIsOpen(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexGrow: 1, maxWidth: '100%' },
  button: { width: ACCESSORY_WIDTH, flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
