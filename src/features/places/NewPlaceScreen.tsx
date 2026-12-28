import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { useKeyboardVisible } from '@/lib/useKeyboardVisible';

import { LocateButton } from './LocateButton';
import { MapNotice, PinMap } from './PinMap';
import type { Coords, Place } from './place';
import { createPlace, MAX_PLACE_NAME } from './placeService';
import { placeStyles } from './placeStyles';
import type { CurrentCoords } from './useCurrentCoords';

const MAP_HEIGHT_RATIO = 0.42;
/** 자판이 열리면 이름 칸이 가려지지 않게 지도를 줄인다. */
const MAP_HEIGHT_RATIO_WITH_KEYBOARD = 0.16;
const PIN_NEEDED = '읽은 자리를 정해 주세요. 지도를 더 확대하거나 지금 있는 곳으로 옮기면 돼요.';

type Props = { initialName: string; location: CurrentCoords; onCreated: (place: Place) => void; onCancel: () => void };

/** 카카오맵에서 핀을 맞춰 장소를 만든다. 위치를 알면 핀은 내 위치에서 시작한다. */
export function NewPlaceScreen({ initialName, location, onCreated, onCancel }: Props) {
  const window = useWindowDimensions();
  const isKeyboardVisible = useKeyboardVisible();
  const [name, setName] = useState(initialName);
  const [moved, setMoved] = useState<{ turn: number; pin: Coords | null } | null>(null);
  // 위치를 새로 찾으면 그 전에 맞춘 자리는 버리고 내 위치를 따른다.
  const pin = moved?.turn === location.turn ? moved.pin : location.coords;
  const isWaiting = location.isLocating && !location.coords && !moved;
  const [hasTriedWithoutPin, setHasTriedWithoutPin] = useState(false);
  const create = useMutation({ mutationFn: (coords: Coords) => createPlace(name, coords) });
  const save = () => {
    setHasTriedWithoutPin(!pin);
    // 만드는 사이에 뒤로 가면 고르지 않도록, 화면이 사라지면 불리지 않는 mutate에 넘긴다.
    if (pin) create.mutate(pin, { onSuccess: (place) => onCreated(place) });
  };
  // 자리를 정하면 안내는 저절로 사라진다.
  const error = hasTriedWithoutPin && !pin ? PIN_NEEDED : create.error?.message ?? null;
  const mapHeight = window.height * (isKeyboardVisible ? MAP_HEIGHT_RATIO_WITH_KEYBOARD : MAP_HEIGHT_RATIO);

  return (
    <SafeAreaView style={placeStyles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        {/* 지도를 움직이는 손짓과 화면을 넘기는 손짓이 섞이지 않도록 지도는 스크롤 밖에 둔다. */}
        {/* 위치를 다시 찾는 동안 맞춘 핀은 찾고 나면 버려지므로, 그동안은 움직이거나 저장하지 못하게 한다. */}
        <View testID="map-area" style={{ height: mapHeight, pointerEvents: location.isLocating ? 'none' : 'auto' }}>
          {isWaiting
            ? <MapNotice text="지금 위치를 찾는 중이에요." />
            : <PinMap key={location.turn} start={location.coords} onMove={(next) => setMoved({ turn: location.turn, pin: next })} />}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[placeStyles.content, styles.form]}>
          <Text accessibilityRole="header" style={placeStyles.title}>장소 만들기</Text>
          <TextField label="장소 이름" value={name} onChangeText={setName} maxLength={MAX_PLACE_NAME} placeholder="예: 우리 집, 학교 도서실" />
          <LocateButton label="지금 있는 곳으로 옮기기" error={location.error} isBusy={location.isLocating} onLocate={location.locate} />
          <Text style={placeStyles.hint}>장소 이름과 핀을 꽂은 자리가 저장돼요. 여기서 읽은 책을 공개하기 전에는 나만 볼 수 있어요. 지도에서 보는 곳은 카카오에 전해져요.</Text>
          <ErrorMessage message={error} />
          <Button label="여기로 정하기" isBusy={create.isPending} disabled={location.isLocating} onPress={save} />
          <Button variant="plain" label="돌아가기" disabled={create.isPending} onPress={onCancel} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, form: { gap: 12 } });
