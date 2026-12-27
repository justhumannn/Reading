import { type AccessibilityActionEvent, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors } from '@/theme';

const STARS = [1, 2, 3, 4, 5] as const;
const STEP = 0.5;
const MAX_RATING = 5;
const STAR_SIZE = 48;

type Props = { value: number | null; onChange: (value: number | null) => void };

/** 별 하나의 왼쪽 절반은 반 개, 오른쪽 절반은 한 개다. */
export function RatingInput({ value, onChange }: Props) {
  const rating = value ?? 0;
  const handleAction = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    const next = rating + (actionName === 'increment' ? STEP : -STEP);
    onChange(Math.min(MAX_RATING, Math.max(STEP, next)));
  };

  return (
    <View>
      <Text style={styles.label}>별점</Text>
      <View style={styles.row}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="별점"
          accessibilityValue={{ text: value === null ? '매기지 않음' : `5점 만점에 ${value}점` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={handleAction}
          style={styles.stars}
        >
          {STARS.map((star) => <Star key={star} star={star} fill={Math.min(1, Math.max(0, rating - star + 1))} onChange={onChange} />)}
        </View>
        {value !== null && <Text accessibilityElementsHidden aria-hidden importantForAccessibility="no" style={styles.value}>{value}</Text>}
      </View>
      {value !== null && <View style={styles.clear}><Button variant="plain" label="별점 지우기" onPress={() => onChange(null)} /></View>}
    </View>
  );
}

function Star({ star, fill, onChange }: { star: number; fill: number; onChange: (value: number) => void }) {
  return (
    <View style={styles.star}>
      <Text allowFontScaling={false} style={[styles.glyph, styles.glyphEmpty]}>☆</Text>
      <View style={[styles.filled, { width: STAR_SIZE * fill }]}>
        <Text allowFontScaling={false} style={styles.glyph}>★</Text>
      </View>
      <View style={styles.halves}>
        {[star - STEP, star].map((half) => <Pressable key={half} accessible={false} testID={`rating-${half}`} onPress={() => onChange(half)} style={styles.half} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  // 별 글자의 양옆 여백만큼 당겨 라벨과 왼쪽을 맞춘다.
  stars: { flexDirection: 'row', marginLeft: -6 },
  star: { width: STAR_SIZE, height: STAR_SIZE },
  glyph: { width: STAR_SIZE, color: colors.ink, fontSize: 36, lineHeight: STAR_SIZE, textAlign: 'center' },
  glyphEmpty: { color: colors.fieldBorder },
  filled: { position: 'absolute', height: STAR_SIZE, overflow: 'hidden' },
  halves: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  half: { flex: 1 },
  value: { color: colors.ink, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  clear: { alignItems: 'flex-start', marginLeft: -12 },
});
