import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { PageFrame } from '@/components/PageFrame';
import { parseMapKey } from '@/lib/publicKeys';
import { colors, radius } from '@/theme';

import { buildMapPage, readMapMessage } from './kakaoMapPage';
import type { Coords } from './place';
import { placeStyles } from './placeStyles';

type Props = {
  /** 처음 보여줄 자리. 모르면 전국을 보여준다. 나중에 바꿔도 지도는 움직이지 않는다. */
  start: Coords | null;
  /** 핀이 가리키는 자리. 지도가 너무 넓으면 null. */
  onMove: (coords: Coords | null) => void;
};

/** 핀은 가운데에 두고 카카오맵을 움직인다. 작은 핀을 손가락으로 끄는 것보다 자리를 맞추기 쉽다. */
export function PinMap({ start, onMove }: Props) {
  const mapKey = parseMapKey(process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY);
  const [first] = useState(start);
  const [hasFailed, setHasFailed] = useState(false);
  const html = useMemo(() => (mapKey ? buildMapPage(mapKey, first) : null), [mapKey, first]);

  if (!html) return <MapNotice text="카카오맵 키가 없어요. README를 보고 .env.local에 넣어 주세요." />;
  if (hasFailed) return <MapNotice text="지도를 불러오지 못했어요. 지도 없이도 지금 있는 곳으로 정할 수 있어요." onRetry={() => setHasFailed(false)} />;

  const fail = () => {
    setHasFailed(true);
    // 보이지 않는 지도에서 맞춘 자리 대신, 처음 자리로 되돌린다.
    onMove(first);
  };
  const handleMessage = (text: unknown) => {
    const message = readMapMessage(text);
    if (message === 'failed') fail();
    else if (message !== undefined) onMove(message);
  };
  return (
    <View style={styles.fill}>
      <PageFrame title="지도" testID="map-frame" html={html} onMessage={handleMessage} onFail={fail} />
      <View style={styles.pin}>
        <View style={styles.head} />
        <View style={styles.stem} />
      </View>
    </View>
  );
}

export function MapNotice({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.notice}>
      <Text style={placeStyles.hint}>{text}</Text>
      {onRetry && <Button variant="plain" label="지도 다시 불러오기" onPress={onRetry} />}
    </View>
  );
}

const PIN_WIDTH = 22;
const PIN_HEIGHT = 40;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // 핀의 아래 끝이 지도 한가운데에 오게 한다.
  pin: { position: 'absolute', left: '50%', top: '50%', width: PIN_WIDTH, height: PIN_HEIGHT, marginLeft: -PIN_WIDTH / 2, marginTop: -PIN_HEIGHT, alignItems: 'center', pointerEvents: 'none' },
  head: { width: PIN_WIDTH, height: PIN_WIDTH, borderRadius: radius, borderWidth: 2, borderColor: colors.label, backgroundColor: colors.ink },
  stem: { flex: 1, width: 4, backgroundColor: colors.ink },
  notice: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, padding: 24, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.emptySlot },
});
