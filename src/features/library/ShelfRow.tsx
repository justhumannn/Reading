import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { bookcase, radius } from '@/theme';

import { SHELF_HEIGHT, SIDE_PANEL } from './shelf';

type Props = { isTop: boolean; isBottom: boolean; children?: ReactNode };

/** 흰 책장 한 칸. 책을 왼쪽부터 선반 위에 세운다. 칸을 이어 놓으면 옆판이 이어지고, 맨 위에는 윗판을, 맨 아래에는 받침을 더한다. */
export function ShelfRow({ isTop, isBottom, children }: Props) {
  return (
    <View>
      {isTop && <View style={styles.cap} />}
      <View style={styles.row}>
        <View style={[styles.side, styles.leftSide]} />
        <View style={styles.inside}>
          <View testID="shelf" style={styles.cell}>{children}</View>
          <View style={styles.board} />
        </View>
        <View style={[styles.side, styles.rightSide]} />
      </View>
      {isBottom && <View style={styles.base} />}
    </View>
  );
}

/** 윗판과 받침은 옆판보다 조금 튀어나온다. */
const OVERHANG = 5;

const styles = StyleSheet.create({
  cap: {
    height: 10, marginHorizontal: -OVERHANG, borderRadius: radius, backgroundColor: bookcase.front,
    backgroundImage: `linear-gradient(to bottom, ${bookcase.light} 0%, ${bookcase.light} 30%, ${bookcase.front} 45%, ${bookcase.front} 88%, ${bookcase.edge} 100%)`,
  },
  row: { flexDirection: 'row' },
  side: { width: SIDE_PANEL, backgroundColor: bookcase.front },
  // 바깥 모서리는 빛을 받고, 책이 있는 안쪽 모서리는 그늘진다.
  leftSide: { backgroundImage: `linear-gradient(to right, ${bookcase.light} 0%, ${bookcase.front} 35%, ${bookcase.front} 85%, ${bookcase.edge} 100%)` },
  rightSide: { backgroundImage: `linear-gradient(to left, ${bookcase.light} 0%, ${bookcase.front} 35%, ${bookcase.front} 85%, ${bookcase.edge} 100%)` },
  inside: { flex: 1 },
  cell: {
    height: SHELF_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: bookcase.back,
    // 위 선반과 옆판이 뒤판에 드리운 그늘.
    boxShadow: 'inset 0 10px 12px -4px rgba(22, 25, 26, 0.26), inset 0 0 10px rgba(22, 25, 26, 0.16)',
  },
  board: {
    height: 8, backgroundColor: bookcase.front,
    backgroundImage: `linear-gradient(to bottom, ${bookcase.light} 0%, ${bookcase.light} 25%, ${bookcase.front} 40%, ${bookcase.front} 88%, ${bookcase.edge} 100%)`,
  },
  base: {
    height: 14, marginHorizontal: -OVERHANG, borderRadius: radius, backgroundColor: bookcase.front,
    backgroundImage: `linear-gradient(to bottom, ${bookcase.edge} 0%, ${bookcase.light} 8%, ${bookcase.front} 25%, ${bookcase.front} 90%, ${bookcase.edge} 100%)`,
  },
});
