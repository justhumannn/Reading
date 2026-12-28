import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors } from '@/theme';

import type { Place } from './place';
import { PlacePicker } from './PlacePicker';

type Props = { value: Place | null; onChange: (place: Place | null) => void };

export function PlaceField({ value, onChange }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const select = (place: Place) => {
    onChange(place);
    close();
  };
  return (
    <View style={styles.row}>
      <Text style={styles.label}>읽은 장소</Text>
      {value && <Text style={styles.value}>{value.name}</Text>}
      <Button variant="plain" label={value ? '장소 바꾸기' : '장소 고르기'} onPress={() => setIsOpen(true)} />
      {value && <Button variant="plain" label="장소 지우기" onPress={() => onChange(null)} />}
      {isOpen && <PlacePicker onSelect={select} onCancel={close} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  value: { flexShrink: 1, color: colors.ink, fontSize: 16, lineHeight: 24 },
});
