import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

type Props<T extends string> = {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
  /** 책등처럼 왼쪽에 세우는 색. 갈래를 고를 때만 쓴다. */
  colorOf?: (value: T) => string | undefined;
};

/** 몇 개 중 하나를 고르는 단추 묶음. */
export function ChoiceGroup<T extends string>({ label, options, value, onChange, colorOf }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map(([option, optionLabel]) => {
        const isSelected = option === value;
        const color = colorOf?.(option);
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={optionLabel}
            accessibilityState={{ checked: isSelected }}
            aria-checked={isSelected}
            onPress={() => onChange(option)}
            style={[styles.option, isSelected && styles.optionSelected]}
          >
            {color && <View style={[styles.color, { backgroundColor: color }]} />}
            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>{optionLabel}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius },
  color: { width: 8, height: 24, borderRadius: radius },
  optionSelected: { borderColor: colors.ink, backgroundColor: colors.label },
  optionLabel: { color: colors.inkMuted, fontSize: 15 },
  optionLabelSelected: { color: colors.ink, fontWeight: '700' },
});
