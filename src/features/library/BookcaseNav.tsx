import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

type Props = {
  index: number;
  count: number;
  /** 책을 다 불러와 책장이 모두 몇 개인지 아는지. 모르면 지금 몇 번째인지만 적는다. */
  isCountKnown: boolean;
  onGoTo: (index: number) => void;
};

/** 책장을 앞뒤로 넘기는 단추. 옆으로 밀기 어려운 사람도 쓸 수 있고, 책장이 더 있음을 알려준다. */
export function BookcaseNav({ index, count, isCountKnown, onGoTo }: Props) {
  return (
    <View style={styles.nav}>
      <NavButton label="이전 책장" icon="chevron-back" disabled={index === 0} onPress={() => onGoTo(index - 1)} />
      <Text
        accessibilityLabel={isCountKnown ? `책장 ${count}개 중 ${index + 1}번째` : `${index + 1}번째 책장`}
        accessibilityLiveRegion="polite"
        style={styles.position}
      >
        {isCountKnown ? `${index + 1}/${count}` : index + 1}
      </Text>
      <NavButton label="다음 책장" icon="chevron-forward" disabled={index >= count - 1} onPress={() => onGoTo(index + 1)} />
    </View>
  );
}

type ButtonProps = { label: string; icon: 'chevron-back' | 'chevron-forward'; disabled: boolean; onPress: () => void };

function NavButton({ label, icon, disabled, onPress }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 그림의 여백만큼 당겨 책장의 오른쪽 끝에 맞춘다.
  nav: { flexDirection: 'row', alignItems: 'center', marginRight: -11 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  pressed: { opacity: 0.6 },
  position: { color: colors.ink, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
