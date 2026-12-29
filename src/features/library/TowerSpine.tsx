import { Pressable, StyleSheet, View } from 'react-native';

import type { SummaryBook } from '@/features/search/BookSummary';
import { radius } from '@/theme';

import { describeSpine } from './describeRecord';
import type { LibraryEntry } from './entry';
import { layOutSpine, type Spine } from './spine';
import { SpineFace } from './SpineFace';
import { useSpineImage } from './useSpineImage';

type Props = { entry: LibraryEntry; book: SummaryBook; spine: Spine; screenWidth: number; onPress: () => void };

/** 탑에 눕혀 쌓은 책 한 권. */
export function TowerSpine({ entry, book, spine, screenWidth, onPress }: Props) {
  const { url, size, onError } = useSpineImage(spine.imageUrl);
  const { width, height, left, isUpright, hasImage } = layOutSpine(spine, entry.id, screenWidth, size);

  return (
    <View style={[styles.row, { width: screenWidth }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={describeSpine(entry, book, spine.bookClass)}
        onPress={onPress}
        style={({ pressed }) => [styles.book, { width, marginLeft: left }, pressed && styles.pressed]}
      >
        <SpineFace title={book.title} bookClass={spine.bookClass} imageUrl={hasImage ? url : null} isUpright={isUpright} width={width} height={height} onImageError={onError} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'center' },
  book: { borderRadius: radius, overflow: 'hidden' },
  pressed: { opacity: 0.6 },
});
