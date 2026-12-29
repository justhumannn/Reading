import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, radius } from '@/theme';

type Props<T extends string> = {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
};

/** 버튼과 목록 사이의 틈. */
const GAP = 4;
/** 목록과 화면 끝 사이에 남기는 자리. */
const EDGE = 8;

/** 몇 개 중 하나를 고르는 버튼. 고른 것만 보이고, 누르면 바로 아래로 목록이 내려온다. */
export function DropdownChoice<T extends string>({ label, options, value, onChange }: Props<T>) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const { width: windowWidth } = useWindowDimensions();
  const [isOpen, setIsOpen] = useState(false);
  const [menuWidth, setMenuWidth] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0, minWidth: 0 });
  // 목록은 버튼보다 넓어서, 오른쪽 끝에 있는 버튼이면 화면 밖으로 나갈 수 있다.
  const left = Math.max(EDGE, Math.min(position.left, windowWidth - menuWidth - EDGE));
  const selectedLabel = options.find(([option]) => option === value)?.[1] ?? '';

  const open = () => {
    button.current?.measureInWindow((left, y, minWidth, height) => setPosition({ top: y + height + GAP, left, minWidth }));
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const choose = (option: T) => {
    close();
    onChange(option);
  };

  return (
    <>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${selectedLabel}`}
        accessibilityState={{ expanded: isOpen }}
        aria-expanded={isOpen}
        onPress={open}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={[styles.text, styles.selectedText]}>{selectedLabel}</Text>
        <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.ink} />
      </Pressable>
      {/* 아래에 있는 목록에 가리거나 눌리지 않게, 화면 맨 위에 따로 띄운다. */}
      <Modal transparent visible={isOpen} onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 닫기`} onPress={close} style={StyleSheet.absoluteFill} />
        <View accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={({ nativeEvent }) => setMenuWidth(nativeEvent.layout.width)} style={[styles.menu, position, { left }]}>
          {options.map(([option, optionLabel]) => {
            const isSelected = option === value;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={optionLabel}
                accessibilityState={{ checked: isSelected }}
                aria-checked={isSelected}
                onPress={() => choose(option)}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Text style={[styles.text, isSelected && styles.selectedText]}>{optionLabel}</Text>
                {isSelected && <Ionicons name="checkmark" size={20} color={colors.ink} />}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: colors.label, borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: radius },
  menu: { position: 'absolute', backgroundColor: colors.label, borderWidth: 1.5, borderColor: colors.ink, borderRadius: radius },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, paddingHorizontal: 14 },
  pressed: { opacity: 0.6 },
  text: { color: colors.inkMuted, fontSize: 16 },
  selectedText: { color: colors.ink, fontWeight: '700' },
});
