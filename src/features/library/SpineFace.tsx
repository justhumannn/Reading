import { Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { type BookClass, bookClasses, colors, radius } from '@/theme';

import { fitTitleSize } from './shelf';

/** 글자를 이보다 크게 쓰면 갈래 이름이 제목 자리를 다 차지한다. */
const MAX_FONT_SCALE_WITH_CLASS = 1.3;
/** 책장의 책에서 라벨 바깥과 안쪽의 좌우 여백을 더한 길이. */
const COMPACT_PADDING = 28;

type Props = {
  title: string;
  bookClass: BookClass | null;
  /** 책등으로 쓸 사진. 없으면 라벨을 그린다. */
  imageUrl: string | null;
  isUpright: boolean;
  width: number;
  height: number;
  /** 책장의 책은 탑보다 훨씬 짧으므로, 여백을 줄이고 갈래 이름을 빼서 제목 자리를 남긴다. */
  isCompact?: boolean;
  onImageError: () => void;
};

/** 눕힌 책등의 겉면. 책의 위쪽이 왼쪽에 온다. 사진이 없으면 갈래 색 위에 라벨을 붙이고, 갈래도 모르면 색을 칠하지 않는다. */
export function SpineFace({ title, bookClass, imageUrl, isUpright, width, height, isCompact = false, onImageError }: Props) {
  // 돌린 뒤에 책등을 꽉 채우도록, 가로와 세로를 바꿔 가운데에 놓는다.
  const rotated = { width: height, height: width, left: (width - height) / 2, top: (height - width) / 2, transform: [{ rotate: '-90deg' }] };
  return (
    <>
      {imageUrl ? (
        <View style={[styles.photo, { height }]}>
          <Image
            testID="spine-photo"
            source={{ uri: imageUrl }}
            onError={onImageError}
            resizeMode="stretch"
            style={[styles.image, isUpright ? rotated : { width, height }]}
          />
        </View>
      ) : (
        <LabelledSpine title={title} bookClass={bookClass} width={width} height={height} isCompact={isCompact} />
      )}
      <View style={styles.seam} />
    </>
  );
}

function LabelledSpine({ title, bookClass, width, height, isCompact }: Pick<Props, 'title' | 'bookClass' | 'width' | 'height' | 'isCompact'>) {
  const { fontScale } = useWindowDimensions();
  const hasRoomForClass = fontScale <= MAX_FONT_SCALE_WITH_CLASS;
  return (
    <View style={[styles.plain, isCompact && styles.compact, { minHeight: height }, bookClass ? { backgroundColor: bookClasses[bookClass].color } : [styles.unknown, isCompact && styles.compactUnknown]]}>
      <View style={[styles.label, isCompact && styles.compactLabel, bookClass && styles.labelFilled]}>
        {bookClass && hasRoomForClass && !isCompact && <Text style={styles.className}>{bookClasses[bookClass].label}</Text>}
        <Text numberOfLines={1} style={[styles.title, isCompact && { fontSize: fitTitleSize(title, (width - COMPACT_PADDING) / fontScale) }]}>{title}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 책끼리 맞닿으므로, 색이 같은 책이 이어져도 나뉘어 보이게 한다.
  seam: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.ink, opacity: 0.35, pointerEvents: 'none' },
  photo: { overflow: 'hidden' },
  image: { position: 'absolute' },
  plain: { flexDirection: 'row', alignItems: 'stretch', paddingLeft: 24, paddingRight: 32, paddingVertical: 3, borderRadius: radius },
  compact: { paddingLeft: 8, paddingRight: 8 },
  // 책장에서도 속이 비치지 않게 바탕을 칠한다.
  unknown: { backgroundColor: colors.shelf, borderWidth: 1.5, borderColor: colors.fieldBorder },
  // 테두리 두께만큼 여백을 줄여, 가장 얇은 책에서도 테두리가 잘리지 않게 한다.
  compactUnknown: { paddingVertical: 1.5 },
  label: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  compactLabel: { paddingHorizontal: 6 },
  labelFilled: { backgroundColor: colors.label },
  className: { color: colors.inkMuted, fontSize: 13 },
  title: { flexShrink: 1, color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' },
});
