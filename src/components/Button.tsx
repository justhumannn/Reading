import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius } from '@/theme';

type Props = {
  label: string;
  /** 같은 이름의 버튼이 여럿일 때, 화면 읽기 프로그램이 구별해 읽을 이름. */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'filled' | 'plain';
  disabled?: boolean;
  isBusy?: boolean;
};

export function Button({ label, accessibilityLabel = label, onPress, variant = 'filled', disabled = false, isBusy = false }: Props) {
  const isFilled = variant === 'filled';
  const isInactive = disabled || isBusy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isInactive, busy: isBusy }}
      disabled={isInactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isFilled && styles.filled,
        isFilled && disabled && styles.filledDisabled,
        pressed && (isFilled ? styles.filledPressed : styles.plainPressed),
      ]}
    >
      {isBusy ? (
        <ActivityIndicator color={isFilled ? colors.label : colors.ink} />
      ) : (
        <Text style={[isFilled ? styles.filledLabel : styles.plainLabel, disabled && !isFilled && styles.plainLabelDisabled]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, borderRadius: radius },
  filled: { minHeight: 54, backgroundColor: colors.ink },
  filledPressed: { backgroundColor: colors.inkPressed },
  filledDisabled: { backgroundColor: colors.inkMuted },
  plainPressed: { opacity: 0.6 },
  filledLabel: { color: colors.label, fontSize: 17, fontWeight: '700' },
  plainLabel: { color: colors.ink, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  plainLabelDisabled: { color: colors.inkMuted, textDecorationLine: 'none' },
});
