import { StyleSheet, Text, View } from 'react-native';

import { BookPile } from '@/components/BookPile';
import { colors, fonts } from '@/theme';

export function EmptyShelf() {
  return (
    <View style={styles.empty}>
      <View style={styles.message}>
        <Text style={styles.title}>아직 쌓은 책이 없어요</Text>
        <Text style={styles.hint}>다 읽은 책이 아래에서부터 한 권씩 쌓여요.</Text>
      </View>
      <BookPile isEmpty />
    </View>
  );
}

/** 보여줄 책이 없을 때의 안내. */
export function EmptyMessage({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={[styles.message, styles.alone]}>
      <Text style={styles.title}>{title}</Text>
      {hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

export function NoMatch({ hasPeriod }: { hasPeriod: boolean }) {
  return <EmptyMessage title="조건에 맞는 책이 없어요" hint={hasPeriod ? '다 읽은 날을 적은 책만 기간으로 찾을 수 있어요.' : undefined} />;
}

const styles = StyleSheet.create({
  empty: { flexGrow: 1, justifyContent: 'flex-end', gap: 28, paddingTop: 32 },
  message: { gap: 6, paddingHorizontal: 24 },
  alone: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingTop: 24 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  hint: { color: colors.inkMuted, fontSize: 16, lineHeight: 24 },
});
