import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, radius } from '@/theme';

/** 칸 안 오른쪽에 두는 단추의 폭. */
export const ACCESSORY_WIDTH = 44;

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel'> & {
  label: string;
  /** 한 자리씩 확인하는 숫자 코드는 크게, 자간을 띄워 보여준다. */
  isCode?: boolean;
  /** 칸 안 오른쪽에 겹쳐 두는 단추. 폭은 ACCESSORY_WIDTH에 맞춘다. */
  accessory?: ReactNode;
};

export function TextField({ label, isCode = false, accessory, ...inputProps }: Props) {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          // 긴 글은 칸이 글만큼 늘어난다. 칸 안에서 스크롤하지 않아야 iOS가 쓰는 줄을 따라 화면을 올린다.
          scrollEnabled={!inputProps.multiline}
          {...inputProps}
          accessibilityLabel={label}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholderTextColor={colors.inkMuted}
          style={[styles.input, isCode && styles.code, inputProps.multiline && styles.multiline, accessory !== undefined && styles.inputWithAccessory, isFocused && styles.inputFocused]}
        />
        {accessory !== undefined && <View style={styles.accessory}>{accessory}</View>}
      </View>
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
  inputWithAccessory: { paddingRight: ACCESSORY_WIDTH },
  accessory: { position: 'absolute', top: 0, right: 0, bottom: 0 },
  inputFocused: { borderColor: colors.ink, outlineColor: colors.ink },
  multiline: { minHeight: 180, paddingVertical: 14, lineHeight: 28, textAlignVertical: 'top' },
  code: { minHeight: 64, fontSize: 30, fontWeight: '700', letterSpacing: 10, fontVariant: ['tabular-nums'] },
});
