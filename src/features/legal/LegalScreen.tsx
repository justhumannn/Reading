import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '@/theme';

import { DOCUMENTS, formatVersion, type LegalDocumentId } from './documents';

/** 약관과 처리방침. 로그인하지 않아도 읽을 수 있다. */
export function LegalScreen({ documentId }: { documentId: LegalDocumentId }) {
  const { title, version, sections } = DOCUMENTS[documentId];
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={styles.version}>{`${formatVersion(version)}부터`}</Text>
        {sections.map(({ heading, paragraphs = [], items = [] }) => (
          <View key={heading} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>{heading}</Text>
            {paragraphs.map((text) => <Text key={text} selectable style={styles.body}>{text}</Text>)}
            {items.map((text) => (
              <View key={text} style={styles.item}>
                <Text aria-hidden style={styles.body}>·</Text>
                <Text selectable style={[styles.body, styles.itemText]}>{text}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 },
  version: { marginTop: 4, color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
  section: { gap: 8, marginTop: 32 },
  heading: { color: colors.ink, fontSize: 17, fontWeight: '700', lineHeight: 26 },
  body: { color: colors.ink, fontSize: 16, lineHeight: 26 },
  item: { flexDirection: 'row', gap: 8 },
  itemText: { flex: 1 },
});
