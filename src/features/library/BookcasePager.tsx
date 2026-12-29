import { type Key, type ReactNode, type RefObject, useEffect } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Bookcase } from './Bookcase';
import { listStyles } from './listStyles';

type Props<T> = {
  ref: RefObject<FlatList | null>;
  bookcases: T[][][];
  /** 책장 하나를 보여주는 폭. */
  width: number;
  index: number;
  onChangeIndex: (index: number) => void;
  /** 다음 책장이 마지막이면, 넘기기 전에 책을 더 불러온다. */
  onNearEnd: () => void;
  keyOf: (book: T) => Key;
  renderBook: (book: T) => ReactNode;
};

/** 책장을 옆으로 넘겨 본다. 네 칸이 차면 그다음 책은 새 책장에 꽂힌다. */
export function BookcasePager<T>({ ref, bookcases, width, index, onChangeIndex, onNearEnd, keyOf, renderBook }: Props<T>) {
  const isNearEnd = index >= bookcases.length - 2;
  // 책을 더 불러와도 책장 수가 그대로일 수 있어, 목록의 onEndReached로는 다시 불리지 않는다. 그릴 때마다 살핀다.
  useEffect(() => {
    if (isNearEnd) onNearEnd();
  });
  return (
    <FlatList
      ref={ref}
      testID="bookcases"
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      data={bookcases}
      // 책은 뒤에만 더 꽂히므로 책장의 순서는 바뀌지 않는다.
      keyExtractor={(_, caseIndex) => String(caseIndex)}
      initialNumToRender={1}
      windowSize={3}
      getItemLayout={(_, caseIndex) => ({ length: width, offset: width * caseIndex, index: caseIndex })}
      scrollEventThrottle={32}
      onScroll={({ nativeEvent }) => onChangeIndex(Math.min(bookcases.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / width))))}
      style={[styles.pager, { width }]}
      renderItem={({ item: shelves }) => (
        <View style={[listStyles.section, { width }]}>
          <Bookcase shelves={shelves} keyOf={keyOf} renderBook={renderBook} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({ pager: { flexGrow: 0, alignSelf: 'center' } });
