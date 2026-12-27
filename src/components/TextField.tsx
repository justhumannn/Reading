import { useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, radius } from '@/theme';

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel'> & {
  label: string;
  /** 한 자리씩 확인하는 숫자 코드는 크게, 자간을 띄워 보여준다. */
  isCode?: boolean;
};

export function TextField({ label, isCode = false, ...inputProps }: Props) {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholderTextColor={colors.inkMuted}
        style={[styles.input, isCode && styles.code, inputProps.multiline && styles.multiline, isFocused && styles.inputFocused]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.ink, fontSize: 15, fontWeight: '600', marginBottom: 8 },
  input: {
    minHeight: 54,
    paddingHorizontal: 14,
    fontSize: 18,
    color: colors.ink,
    backgroundColor: colors.label,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius,
  },
  inputFocused: { borderColor: colors.ink, outlineColor: colors.ink },
  multiline: { minHeight: 180, paddingVertical: 14, lineHeight: 28, textAlignVertical: 'top' },
  code: { minHeight: 64, fontSize: 30, fontWeight: '700', letterSpacing: 10, fontVariant: ['tabular-nums'] },
});
