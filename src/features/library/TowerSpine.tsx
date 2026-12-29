import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { SummaryBook } from '@/features/search/BookSummary';
import { useImageSize } from '@/lib/useImageSize';
import { bookClasses, colors, radius } from '@/theme';

import { describeRecord } from './describeRecord';
import type { LibraryEntry } from './entry';
import { layOutSpine, type Spine } from './spine';

/** 글자를 이보다 크게 쓰면 갈래 이름이 제목 자리를 다 차지한다. */
const MAX_FONT_SCALE_WITH_CLASS = 1.3;

type Props = { entry: LibraryEntry; book: SummaryBook; spine: Spine; screenWidth: number; onPress: () => void };

/** 탑에 눕혀 쌓은 책 한 권. 책등 사진이 없으면 갈래 색 위에 라벨을 붙이고, 갈래도 모르면 색을 칠하지 않는다. */
export function TowerSpine({ entry, book, spine, screenWidth, onPress }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = spine.imageUrl === failedUrl ? null : spine.imageUrl;
  const { width, height, left, isUpright, hasImage } = layOutSpine(spine, entry.id, screenWidth, useImageSize(imageUrl));
  const className = spine.bookClass && bookClasses[spine.bookClass].label;
  const label = [book.title, book.author, className, describeRecord(entry)].filter(Boolean).join(', ');
  const box = { width, marginLeft: left };
  // 돌린 뒤에 책등을 꽉 채우도록, 가로와 세로를 바꿔 가운데에 놓는다.
  const rotated = { width: height, height: width, left: (width - height) / 2, top: (height - width) / 2, transform: [{ rotate: '-90deg' }] };

  return (
    <View style={[styles.row, { width: screenWidth }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.book, box, pressed && styles.pressed]}>
        {hasImage && imageUrl ? (
          <View style={[styles.photo, { height }]}>
            <Image
              testID="spine-photo"
              source={{ uri: imageUrl }}
              onError={() => setFailedUrl(imageUrl)}
              resizeMode="stretch"
              style={[styles.image, isUpright ? rotated : { width, height }]}
            />
          </View>
        ) : (
          <LabelledSpine title={book.title} bookClass={spine.bookClass} height={height} />
        )}
        <View style={styles.seam} />
      </Pressable>
    </View>
  );
}

function LabelledSpine({ title, bookClass, height }: { title: string; bookClass: Spine['bookClass']; height: number }) {
  const hasRoomForClass = useWindowDimensions().fontScale <= MAX_FONT_SCALE_WITH_CLASS;
  return (
    <View style={[styles.plain, { minHeight: height }, bookClass ? { backgroundColor: bookClasses[bookClass].color } : styles.unknown]}>
      <View style={[styles.label, bookClass && styles.labelFilled]}>
        {bookClass && hasRoomForClass && <Text style={styles.className}>{bookClasses[bookClass].label}</Text>}
        <Text numberOfLines={1} style={styles.title}>{title}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'center' },
  book: { borderRadius: radius, overflow: 'hidden' },
  // 책끼리 맞닿으므로, 색이 같은 책이 이어져도 나뉘어 보이게 한다.
  seam: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.ink, opacity: 0.35, pointerEvents: 'none' },
  pressed: { opacity: 0.6 },
  photo: { overflow: 'hidden' },
  image: { position: 'absolute' },
  plain: { flexDirection: 'row', alignItems: 'stretch', paddingLeft: 24, paddingRight: 32, paddingVertical: 3, borderRadius: radius },
  unknown: { borderWidth: 1.5, borderColor: colors.fieldBorder },
  label: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  labelFilled: { backgroundColor: colors.label },
  className: { color: colors.inkMuted, fontSize: 13 },
  title: { flexShrink: 1, color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' },
});
