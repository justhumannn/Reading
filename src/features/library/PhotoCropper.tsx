import { useRef, useState } from 'react';
import { type AccessibilityActionEvent, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors, fonts } from '@/theme';

import { type CropArea, type Edge, FULL_AREA, moveEdge, type Size } from './cropArea';
import type { Photo } from './photoPicker';

const EDGES: readonly (readonly [Edge, string])[] = [['left', '왼쪽'], ['top', '위쪽'], ['right', '오른쪽'], ['bottom', '아래쪽']];
/** 손잡이가 가장자리 바깥과 안쪽으로 차지하는 폭. 좁은 책등에서도 양쪽 손잡이가 겹치지 않게 바깥을 넓게 둔다. */
const OUTER = 32;
const INNER = 12;
const STAGE_HEIGHT_RATIO = 0.6;
const STEP = 0.02;

export type PhotoCropperProps = {
  title: string;
  /** 무엇을 남길지 알려주는 말. */
  hint: string;
  photo: Photo;
  isSaving: boolean;
  error: Error | null;
  onConfirm: (area: CropArea) => void;
  onCancel: () => void;
};

/** 책은 비율이 저마다 달라 네 가장자리를 따로 옮긴다. */
export function PhotoCropper({ title, hint, photo, isSaving, error, onConfirm, onCancel }: PhotoCropperProps) {
  const window = useWindowDimensions();
  const [area, setArea] = useState(FULL_AREA);
  const maxWidth = window.width - OUTER * 2;
  const maxHeight = window.height * STAGE_HEIGHT_RATIO - OUTER * 2;
  const scale = Math.min(maxWidth / photo.width, maxHeight / photo.height);
  const size = { width: photo.width * scale, height: photo.height * scale };
  const frame = toFrame(area, size);

  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <View style={[styles.stage, { width: size.width + OUTER * 2, height: size.height + OUTER * 2 }]}>
        <Image accessibilityLabel="자를 사진" source={{ uri: photo.uri }} style={[styles.photo, size]} />
        {toShades(frame, size).map((shade, index) => <View key={index} style={[styles.shade, shade]} />)}
        <View style={[styles.frame, frame]} />
        {EDGES.map(([edge, name]) => (
          <EdgeHandle key={edge} edge={edge} name={name} area={area} size={size} frame={frame} onChange={setArea} />
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.actions}>
        <Text style={styles.hint}>{hint}</Text>
        <ErrorMessage message={error?.message ?? null} />
        <Button label="이대로 쓰기" isBusy={isSaving} onPress={() => onConfirm(area)} />
        <Button variant="plain" label="취소" disabled={isSaving} onPress={onCancel} />
      </ScrollView>
    </SafeAreaView>
  );
}

type Frame = { left: number; top: number; width: number; height: number };

const toFrame = (area: CropArea, { width, height }: Size): Frame => ({
  left: OUTER + area.left * width,
  top: OUTER + area.top * height,
  width: (area.right - area.left) * width,
  height: (area.bottom - area.top) * height,
});

/** 잘려 나갈 부분을 덮는 네 조각. */
const toShades = ({ left, top, width, height }: Frame, size: Size): ViewStyle[] => [
  { left: OUTER, top: OUTER, width: size.width, height: top - OUTER },
  { left: OUTER, top: top + height, width: size.width, height: OUTER + size.height - top - height },
  { left: OUTER, top, width: left - OUTER, height },
  { left: left + width, top, width: OUTER + size.width - left - width, height },
];

function toHandlePosition(edge: Edge, { left, top, width, height }: Frame): ViewStyle {
  const thickness = OUTER + INNER;
  switch (edge) {
    case 'left': return { left: left - OUTER, top, width: thickness, height };
    case 'right': return { left: left + width - INNER, top, width: thickness, height };
    case 'top': return { left, top: top - OUTER, width, height: thickness };
    case 'bottom': return { left, top: top + height - INNER, width, height: thickness };
  }
}

type HandleProps = { edge: Edge; name: string; area: CropArea; size: Size; frame: Frame; onChange: (area: CropArea) => void };

function EdgeHandle({ edge, name, area, size, frame, onChange }: HandleProps) {
  const start = useRef({ x: 0, y: 0, area });
  const isHorizontal = edge === 'left' || edge === 'right';
  const handleAction = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) =>
    onChange(moveEdge(area, edge, actionName === 'increment' ? STEP : -STEP));

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${name} 가장자리`}
      accessibilityValue={{ text: `${isHorizontal ? '왼쪽' : '위'}에서 ${Math.round(area[edge] * 100)}퍼센트` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={handleAction}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent: { pageX, pageY } }) => { start.current = { x: pageX, y: pageY, area }; }}
      onResponderMove={({ nativeEvent: { pageX, pageY } }) => {
        const { x, y, area: startArea } = start.current;
        onChange(moveEdge(startArea, edge, isHorizontal ? (pageX - x) / size.width : (pageY - y) / size.height));
      }}
      style={[styles.handle, toHandlePosition(edge, frame), isHorizontal ? styles.handleHorizontal : styles.handleVertical]}
    >
      <View style={[isHorizontal ? styles.gripVertical : styles.gripHorizontal, styles[edge]]} />
    </View>
  );
}

const GRIP_LENGTH = 40;
const GRIP_WIDTH = 6;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34, paddingHorizontal: 24, paddingTop: 16 },
  stage: { alignSelf: 'center' },
  photo: { position: 'absolute', left: OUTER, top: OUTER },
  shade: { position: 'absolute', backgroundColor: colors.shelf, opacity: 0.75 },
  frame: { position: 'absolute', borderWidth: 2, borderColor: colors.ink },
  handle: { position: 'absolute' },
  handleHorizontal: { justifyContent: 'center' },
  handleVertical: { alignItems: 'center' },
  gripVertical: { position: 'absolute', width: GRIP_WIDTH, height: GRIP_LENGTH, backgroundColor: colors.ink },
  gripHorizontal: { position: 'absolute', width: GRIP_LENGTH, height: GRIP_WIDTH, backgroundColor: colors.ink },
  left: { right: INNER },
  right: { left: INNER },
  top: { bottom: INNER },
  bottom: { top: INNER },
  actions: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8, paddingHorizontal: 24, paddingBottom: 24 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
