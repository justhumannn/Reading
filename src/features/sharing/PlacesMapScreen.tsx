import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { ScreenTitle } from '@/components/ScreenTitle';
import { LocateButton } from '@/features/places/LocateButton';
import { MapNotice } from '@/features/places/PinMap';
import { PLACE_CREDIT } from '@/features/places/place';
import { placeStyles } from '@/features/places/placeStyles';
import { useCurrentCoords } from '@/features/places/useCurrentCoords';
import { colors } from '@/theme';

import { BlockedSharers } from './BlockedSharers';
import { PlacesMap } from './PlacesMap';
import { type Bounds, describeSharedPlace, MAX_SHARED_PLACES, type SharedPlace } from './sharedPlace';
import { fetchSharedPlaces } from './sharingService';

const NO_PLACES: SharedPlace[] = [];

function describeResult(count: number): string {
  if (count === 0) return '이 지도 안에는 아직 책이 놓인 곳이 없어요. 읽은 장소에 책을 공개하면 지도에 나와요.';
  return count < MAX_SHARED_PLACES ? `이 지도 안에 책이 놓인 곳 ${count}곳` : `책이 많은 곳부터 ${count}곳`;
}

/** 사람들이 읽은 책을 놓아 둔 장소를 지도와 목록으로 둘러본다. */
export function PlacesMapScreen({ onOpenPlace }: { onOpenPlace: (placeId: string) => void }) {
  const location = useCurrentCoords('map');
  const [bounds, setBounds] = useState<Bounds | null>(null);
  // 지도를 움직이는 동안 핀이 깜빡이지 않도록, 새 결과가 올 때까지 전의 것을 보여준다.
  const { data: places, isError, isFetching, refetch } = useQuery({
    queryKey: ['sharing', 'places', bounds],
    queryFn: bounds ? () => fetchSharedPlaces(bounds) : skipToken,
    placeholderData: keepPreviousData,
  });
  const isWaiting = location.isLocating && !location.coords && !bounds;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={placeStyles.screen}>
      <View style={styles.title}><ScreenTitle>장소</ScreenTitle></View>
      {/* 지도를 움직이는 손짓과 목록을 넘기는 손짓이 섞이지 않도록 지도는 목록 밖에 둔다. */}
      <View style={styles.map}>
        {isWaiting
          ? <MapNotice text="지금 위치를 찾는 중이에요." />
          : <PlacesMap key={location.turn} start={location.coords} places={places ?? NO_PLACES} onView={setBounds} onPick={onOpenPlace} />}
      </View>
      <View style={styles.list}>
        <FlatList
          testID="shared-places"
          data={places ?? NO_PLACES}
          keyExtractor={({ id }) => id}
          contentContainerStyle={placeStyles.content}
          ListHeaderComponent={
            <View style={styles.header}>
              {places && !isError && <Text accessibilityLiveRegion="polite" style={styles.result}>{describeResult(places.length)}</Text>}
              <View style={styles.links}>
                <LocateButton label="내 주변 보기" error={location.error} isBusy={location.isLocating} onLocate={location.locate} />
              </View>
            </View>
          }
          renderItem={({ item }) => <PlaceRow place={item} onPress={() => onOpenPlace(item.id)} />}
          ListFooterComponent={
            <View style={styles.footer}>
              {isFetching && !places && <ActivityIndicator accessibilityLabel="장소를 찾는 중" color={colors.ink} />}
              {isError && !isFetching && (
                <>
                  <ErrorMessage message="책이 놓인 장소를 불러오지 못했어요." />
                  <Button variant="plain" label="다시 시도" onPress={() => refetch()} />
                </>
              )}
              <BlockedSharers />
              <Text style={placeStyles.hint}>지도에서 보는 곳은 카카오에 전해져요.</Text>
              <Text style={placeStyles.credit}>{PLACE_CREDIT}</Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

function PlaceRow({ place, onPress }: { place: SharedPlace; onPress: () => void }) {
  const description = describeSharedPlace(place);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${place.name}, ${description}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Text style={styles.name}>{place.name}</Text>
      <Text style={placeStyles.hint}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 },
  // 제목과 탭 바를 뺀 자리를 나누어, 작은 화면에서도 목록이 눌리지 않게 한다. 목록에 바로 주면 스크롤 뷰의 flexGrow가 이긴다.
  map: { flex: 5 },
  list: { flex: 6 },
  header: { gap: 4, paddingBottom: 8 },
  result: { color: colors.ink, fontSize: 16, lineHeight: 24, fontWeight: '600', fontVariant: ['tabular-nums'] },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  links: { alignItems: 'flex-start', marginLeft: -12 },
  row: { minHeight: 48, justifyContent: 'center', paddingVertical: 10 },
  rowPressed: { opacity: 0.6 },
  name: { color: colors.ink, fontSize: 17, fontWeight: '600', lineHeight: 24 },
  footer: { gap: 8, paddingTop: 12 },
});
