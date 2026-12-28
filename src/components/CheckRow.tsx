import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

type Props = { label: string; isChecked: boolean; onChange: (isChecked: boolean) => void };

/** 켜고 끄는 한 줄. 색 대신 체크 표시로 알려준다. */
export function CheckRow({ label, isChecked, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: isChecked }}
      aria-checked={isChecked}
      onPress={() => onChange(!isChecked)}
      style={styles.row}
    >
      <View style={[styles.box, isChecked && styles.boxChecked]}>{isChecked && <View style={styles.mark} />}</View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius, backgroundColor: colors.label },
  boxChecked: { borderColor: colors.ink, backgroundColor: colors.ink },
  mark: { width: 7, height: 13, marginTop: -3, borderRightWidth: 2.5, borderBottomWidth: 2.5, borderColor: colors.label, transform: [{ rotate: '45deg' }] },
  label: { flexShrink: 1, color: colors.ink, fontSize: 16, lineHeight: 24 },
});
