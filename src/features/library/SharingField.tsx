import { StyleSheet, Text, View } from 'react-native';

import { ChoiceGroup } from '@/components/ChoiceGroup';
import { ErrorMessage } from '@/components/ErrorMessage';
import type { Place } from '@/features/places/place';
import { confirm } from '@/lib/confirm';
import { colors } from '@/theme';

type Sharing = 'private' | 'shared';
const OPTIONS: readonly (readonly [Sharing, string])[] = [['private', '나만 보기'], ['shared', '이 장소에 공개']];

type Props = { place: Place; value: boolean; isHidden: boolean; onChange: (isShared: boolean) => void };

/** 읽은 장소에 책을 놓을지 고른다. 직접 만든 장소는 집일 수도 있으므로, 자리가 드러난다고 한 번 더 묻는다. */
export function SharingField({ place, value, isHidden, onChange }: Props) {
  const choose = async (sharing: Sharing) => {
    if (sharing === 'shared' && !value && place.source === 'user') {
      const isConfirmed = await confirm({
        title: '이 자리를 모두에게 공개할까요?',
        message: `장소 이름(${place.name})과 지도에서 핀을 꽂은 자리가 보여요. 집이나 학교처럼 나를 알아볼 수 있는 곳은 공개하지 마세요.`,
        confirmLabel: '공개하기',
      });
      if (!isConfirmed) return;
    }
    onChange(sharing === 'shared');
  };
  return (
    <View style={styles.field}>
      <Text style={styles.label}>공개 범위</Text>
      <ChoiceGroup label="공개 범위" options={OPTIONS} value={value ? 'shared' : 'private'} onChange={choose} />
      <Text style={styles.hint}>
        {value ? '내 이름 없이 책과 장소만 모두에게 보여요. 내가 찍은 표지와 장소 사진도 보이지만 별점, 독후감, 읽은 날은 보이지 않아요.' : '공개하면 이 장소를 찾아본 사람에게 여기서 읽은 책이 보여요.'}
      </Text>
      <ErrorMessage message={isHidden ? '신고가 여러 번 들어와, 살펴볼 때까지 다른 사람에게 보이지 않아요.' : null} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  hint: { color: colors.inkMuted, fontSize: 14, lineHeight: 20 },
});
