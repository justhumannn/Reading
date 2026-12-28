import { skipToken, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { colors } from '@/theme';

import { LocateButton } from './LocateButton';
import { NewPlaceScreen } from './NewPlaceScreen';
import { type Coords, describePlace, nameMyLocation, type Place } from './place';
import { fetchNearbyPlaces, fetchRecentPlaces, MAX_PLACE_QUERY, searchPlaces } from './placeService';
import { placeStyles } from './placeStyles';
import { useCurrentCoords } from './useCurrentCoords';

type Props = { onSelect: (place: Place) => void; onCancel: () => void };

/** 찾는 말이 있으면 이름으로, 없으면 내 주변에서 찾는다. 둘 다 모르면 찾을 것이 없다. */
function toLookup(query: string, coords: Coords | null) {
  if (query !== '') return { title: '찾은 장소', empty: `‘${query}’에 맞는 장소가 없어요.`, load: () => searchPlaces(query, coords) };
  if (coords) return { title: '가까운 장소', empty: '500m 안에 아는 장소가 없어요.', load: () => fetchNearbyPlaces(coords) };
  return null;
}

function usePlaceSections(query: string, coords: Coords | null) {
  const lookup = toLookup(query, coords);
  const found = useQuery({ queryKey: ['places', query, coords], queryFn: lookup?.load ?? skipToken, retry: false });
  const recent = useQuery({ queryKey: ['places', 'recent'], queryFn: query === '' ? fetchRecentPlaces : skipToken, retry: false });
  const foundPlaces = (lookup && found.data) ?? [];
  const recentPlaces = query === '' ? (recent.data ?? []).filter(({ id }) => foundPlaces.every((place) => place.id !== id)) : [];
  // 이름으로 찾는 동안에는 화면에 없는 '전에 고른 장소'의 오류를 보여주지 않는다.
  const failed = found.isError ? found : query === '' && recent.isError ? recent : null;
  return {
    // key가 없으면 가까운 장소가 늦게 올 때 '전에 고른 장소'의 줄이 새로 그려져, 누르던 손짓을 놓친다.
    sections: [{ key: 'found', title: lookup?.title ?? '', data: foundPlaces }, { key: 'recent', title: '전에 고른 장소', data: recentPlaces }].filter(({ data }) => data.length > 0),
    emptyText: lookup && found.isSuccess && foundPlaces.length === 0 ? lookup.empty : null,
    isFetching: found.isFetching || recent.isFetching,
    error: failed?.error ?? null,
    retry: () => failed?.refetch(),
  };
}

/** 화면 전체를 덮는 창. 고르거나 닫을 때까지 쓰던 기록은 뒤에 그대로 남는다. */
export function PlacePicker({ onSelect, onCancel }: Props) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  // 만들고 있는 장소의 처음 이름. 목록을 보고 있으면 null.
  const [newName, setNewName] = useState<string | null>(null);
  const location = useCurrentCoords();
  const { coords } = location;
  const { sections, emptyText, isFetching, error, retry } = usePlaceSections(query, coords);

  const showNearby = () => {
    setText('');
    setQuery('');
    location.locate();
  };
  const startFromMyLocation = () => {
    setNewName(nameMyLocation(new Date()));
    if (!coords && !location.isLocating) location.locate();
  };
  const stopCreating = () => setNewName(null);
  return (
    // Android의 뒤로 가기는 장소를 만들던 중이면 목록으로만 돌아간다.
    <Modal animationType="slide" onRequestClose={newName === null ? onCancel : stopCreating}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {newName !== null ? (
          <NewPlaceScreen initialName={newName} location={location} onCreated={onSelect} onCancel={stopCreating} />
        ) : (
          <SafeAreaView style={placeStyles.screen}>
            <SectionList
              testID="places"
              sections={sections}
              stickySectionHeadersEnabled={false}
              keyExtractor={(place) => place.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={placeStyles.content}
              ListHeaderComponent={
                <View style={styles.header}>
                  <Text accessibilityRole="header" style={placeStyles.title}>어디에서 읽었나요?</Text>
                  <TextField label="장소 이름이나 주소" value={text} onChangeText={setText} onSubmitEditing={() => setQuery(text.trim())} autoCorrect={false} maxLength={MAX_PLACE_QUERY} returnKeyType="search" />
                  <Button label="찾기" onPress={() => setQuery(text.trim())} />
                  <Button variant="plain" label="지금 내 위치로 정하기" onPress={startFromMyLocation} />
                  <LocateButton label="내 주변 장소 다시 찾기" error={location.error} isBusy={location.isLocating} onLocate={showNearby} />
                  <Text style={placeStyles.hint}>현재 위치는 주변 장소를 찾을 때 쓰고, 장소를 직접 만들 때만 저장해요.</Text>
                </View>
              }
              renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.heading}>{section.title}</Text>}
              renderItem={({ item }) => <PlaceRow place={item} onPress={() => onSelect(item)} />}
              ListFooterComponent={
                <View style={styles.footer}>
                  {isFetching && sections.length === 0 && <ActivityIndicator accessibilityLabel="장소를 찾는 중" color={colors.ink} />}
                  {error && !isFetching && (
                    <>
                      <ErrorMessage message={error.message} />
                      <Button variant="plain" label="다시 시도" onPress={retry} />
                    </>
                  )}
                  {emptyText && <Text style={placeStyles.hint}>{emptyText}</Text>}
                  <Button variant="plain" label="찾는 곳이 없으면 직접 만들기" onPress={() => setNewName(query)} />
                  <Button variant="plain" label="닫기" onPress={onCancel} />
                  <Text style={styles.credit}>장소 정보: 소상공인시장진흥공단 상가정보, 전국도서관표준데이터</Text>
                </View>
              }
            />
          </SafeAreaView>
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function PlaceRow({ place, onPress }: { place: Place; onPress: () => void }) {
  const description = describePlace(place);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${place.name}, ${description}`} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Text style={styles.name}>{place.name}</Text>
      <Text style={placeStyles.hint}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12, paddingBottom: 8 },
  heading: { color: colors.ink, fontSize: 15, fontWeight: '600', marginTop: 12 },
  row: { minHeight: 48, justifyContent: 'center', paddingVertical: 10 },
  rowPressed: { opacity: 0.6 },
  name: { color: colors.ink, fontSize: 17, fontWeight: '600', lineHeight: 24 },
  footer: { gap: 8, paddingTop: 12 },
  credit: { color: colors.inkMuted, fontSize: 14, lineHeight: 20, marginTop: 12 },
});
