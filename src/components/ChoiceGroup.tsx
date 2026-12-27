import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/theme';

type Props<T extends string> = {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
};

/** 몇 개 중 하나를 고르는 단추 묶음. */
export function ChoiceGroup<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map(([option, optionLabel]) => {
        const isSelected = option === value;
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
            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>{optionLabel}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius },
  optionSelected: { borderColor: colors.ink, backgroundColor: colors.label },
  optionLabel: { color: colors.inkMuted, fontSize: 15 },
  optionLabelSelected: { color: colors.ink, fontWeight: '700' },
});
