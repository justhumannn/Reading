import { Pressable, StyleSheet, View } from 'react-native';

import type { SummaryBook } from '@/features/search/BookSummary';
import { radius } from '@/theme';

import { describeSpine } from './describeRecord';
import type { LibraryEntry } from './entry';
import type { ShelfBookSize } from './shelf';
import { readSpineImage, type Spine } from './spine';
import { SpineFace } from './SpineFace';
import { useSpineImage } from './useSpineImage';

type Props = { entry: LibraryEntry; book: SummaryBook; spine: Spine; onPress: () => void } & ShelfBookSize;

/** 책장에 세워 꽂은 책 한 권. 탑에 눕힌 책등을 그대로 돌려 세운다. */
export function ShelfSpine({ entry, book, spine, length, thickness, onPress }: Props) {
  const { url, size, onError } = useSpineImage(spine.imageUrl);
  const { hasImage, isUpright } = readSpineImage(spine, size);
  // 눕힌 책등은 책의 위쪽이 왼쪽에 있다. 오른쪽으로 돌리면 위쪽이 위로 온다.
  const standing = { width: length, height: thickness, left: (thickness - length) / 2, top: (length - thickness) / 2 };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={describeSpine(entry, book, spine.bookClass)}
      onPress={onPress}
      style={({ pressed }) => [styles.book, { width: thickness, height: length }, pressed && styles.pressed]}
    >
      <View style={[styles.standing, standing]}>
        <SpineFace isCompact title={book.title} bookClass={spine.bookClass} imageUrl={hasImage ? url : null} isUpright={isUpright} width={length} height={thickness} onImageError={onError} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  book: { borderRadius: radius, overflow: 'hidden' },
  pressed: { opacity: 0.6 },
  standing: { position: 'absolute', transform: [{ rotate: '90deg' }] },
});
