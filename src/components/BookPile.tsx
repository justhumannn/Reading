import { type DimensionValue, StyleSheet, Text, View } from 'react-native';

import { type BookClass, bookClasses, colors, radius } from '@/theme';

type Spine = { bookClass: BookClass; height: number; left: DimensionValue; right: DimensionValue };

/** 위에서 아래 순서. 음수 여백은 책이 화면 밖까지 이어져 보이게 한다. */
const SPINES: readonly Spine[] = [
  { bookClass: '예술', height: 26, left: '24%', right: '22%' },
  { bookClass: '문학', height: 44, left: '9%', right: '14%' },
  { bookClass: '언어', height: 30, left: '17%', right: '-4%' },
  { bookClass: '역사', height: 58, left: '-4%', right: '8%' },
  { bookClass: '종교', height: 34, left: '6%', right: '19%' },
  { bookClass: '사회과학', height: 50, left: '12%', right: '-4%' },
];

type Props = { isEmpty?: boolean };

/** 화면 맨 아래에서부터 쌓이는 책 더미. isEmpty면 책이 놓일 자리만 그린다. 장식이라 화면 읽기 프로그램에는 드러내지 않는다. */
export function BookPile({ isEmpty = false }: Props) {
  return (
    <View accessibilityElementsHidden aria-hidden importantForAccessibility="no-hide-descendants" style={styles.pile}>
      {isEmpty
        ? SPINES.map((spine, index) => <EmptySlot key={spine.bookClass} spine={spine} isFirst={index === SPINES.length - 1} />)
        : SPINES.map((spine) => <BookSpine key={spine.bookClass} spine={spine} />)}
    </View>
  );
}

function BookSpine({ spine: { bookClass, height, left, right } }: { spine: Spine }) {
  const { code, color } = bookClasses[bookClass];
  return (
    <View testID={`book-spine-${bookClass}`} style={[styles.spine, { height, marginLeft: left, marginRight: right, backgroundColor: color }]}>
      <View style={styles.label}>
        <Text allowFontScaling={false} style={styles.code}>{code}</Text>
        <Text allowFontScaling={false} style={styles.name}>{bookClass}</Text>
      </View>
    </View>
  );
}

function EmptySlot({ spine: { height, left, right }, isFirst }: { spine: Spine; isFirst: boolean }) {
  return (
    <View style={[styles.slot, { height, marginLeft: left, marginRight: right }]}>
      {isFirst && <Text allowFontScaling={false} style={styles.slotText}>첫 책이 놓일 자리</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  pile: { overflow: 'hidden' },
  spine: { borderRadius: radius, paddingLeft: 36, alignItems: 'flex-start' },
  // 도서관 청구기호 라벨. 위아래 책의 라벨과 이어져 보이지 않게 책등 안쪽에 붙인다.
  label: { flex: 1, marginVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, backgroundColor: colors.label },
  code: { color: colors.ink, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  name: { color: colors.ink, fontSize: 13 },
  slot: { justifyContent: 'center', marginTop: 4, paddingLeft: 36, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot, borderRadius: radius },
  slotText: { color: colors.inkMuted, fontSize: 14 },
});
