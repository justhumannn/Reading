import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { type BookClass, bookClasses, colors, radius } from '@/theme';

import { GENRE_OPTIONS, genreColor } from './genreOptions';

const OPTIONS: readonly (readonly [BookClass | 'none', string])[] = [...GENRE_OPTIONS, ['none', '갈래 없음']];

type Props = { value: BookClass | null; onChange: (genre: BookClass | null) => void };

/** 고칠 일이 드물어 평소에는 고른 갈래만 보여준다. */
export function GenreField({ value, onChange }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.label}>갈래</Text>
        {!isOpen && value && <View style={[styles.color, { backgroundColor: genreColor(value) }]} />}
        {!isOpen && <Text style={styles.value}>{value ? bookClasses[value].label : '갈래 없음'}</Text>}
        <Button variant="plain" label={isOpen ? '갈래 닫기' : '갈래 바꾸기'} onPress={() => setIsOpen(!isOpen)} />
      </View>
      {isOpen && (
        <ChoiceGroup label="갈래" options={OPTIONS} value={value ?? 'none'} onChange={(genre) => onChange(genre === 'none' ? null : genre)} colorOf={genreColor} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  color: { width: 8, height: 20, borderRadius: radius },
  value: { color: colors.ink, fontSize: 16 },
});
