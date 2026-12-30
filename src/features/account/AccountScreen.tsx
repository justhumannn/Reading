import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { ExternalLink } from '@/components/ExternalLink';
import { ScreenTitle } from '@/components/ScreenTitle';
import { signOut } from '@/features/auth/authService';
import { DOCUMENT_VERSIONS, DOCUMENTS, type LegalDocumentId } from '@/features/legal/documents';
import { OPERATOR } from '@/features/legal/operator';
import { colors, fonts } from '@/theme';

import { giveConsent, withdrawLocationConsent } from './accountService';
import { consentsQuery, hasAgreed } from './consents';
import { DeleteAccountButton } from './DeleteAccountButton';

const DOCUMENT_IDS: LegalDocumentId[] = ['terms', 'privacy', 'location'];

type Props = { email: string; onOpenDocument: (id: LegalDocumentId) => void };

export function AccountScreen({ email, onOpenDocument }: Props) {
  const leave = useMutation({
    mutationFn: async () => {
      const result = await signOut();
      if (!result.ok) throw new Error(result.message);
    },
  });
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenTitle>마이 페이지</ScreenTitle>
        <Section title="계정 설정">
          <Text selectable style={styles.body}>{email}</Text>
          <Button variant="plain" label="로그아웃" isBusy={leave.isPending} onPress={() => leave.mutate()} />
          <ErrorMessage message={leave.error?.message ?? null} />
        </Section>
        <Section title="위치 이용"><LocationConsent /></Section>
        <Section title="약관과 문의">
          {DOCUMENT_IDS.map((id) => <Button key={id} variant="plain" label={DOCUMENTS[id].title} onPress={() => onOpenDocument(id)} />)}
          {OPERATOR.email && <View style={styles.link}><ExternalLink label={`문의: ${OPERATOR.email}`} url={`mailto:${OPERATOR.email}`} /></View>}
          <Text style={styles.hint}>{`버전 ${Constants.expoConfig?.version ?? ''}`}</Text>
        </Section>
        <Section title="정보 출처"><DataSources /></Section>
        <Section title="계정 지우기">
          <Text style={styles.hint}>기록과 사진을 모두 지워요. 되돌릴 수 없어요.</Text>
          <DeleteAccountButton />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <View style={styles.items}>{children}</View>
    </View>
  );
}

/** 예스24와 공공데이터의 이용 조건에 따른 출처. 책과 장소 화면에는 적지 않으므로 여기서 지우면 안 된다. */
function DataSources() {
  return (
    <>
      <View style={styles.link}><ExternalLink label="책 정보 제공: 예스24" url="https://www.yes24.com" /></View>
      <Text style={styles.hint}>책 정보 제공: 국립중앙도서관</Text>
      <Text style={styles.hint}>장소 정보: 소상공인시장진흥공단 상가정보, 전국도서관표준데이터</Text>
    </>
  );
}

function LocationConsent() {
  const queryClient = useQueryClient();
  const { data: consents } = useQuery(consentsQuery);
  const isAgreed = hasAgreed(consents, 'location');
  const change = useMutation({
    mutationFn: () => (isAgreed ? withdrawLocationConsent() : giveConsent('location', DOCUMENT_VERSIONS.location)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: consentsQuery.queryKey }),
  });
  return (
    <>
      <Text accessibilityLiveRegion="polite" style={styles.body}>{isAgreed ? '위치기반서비스 이용약관에 동의했어요.' : '위치기반서비스 이용약관에 동의하지 않았어요.'}</Text>
      <Text style={styles.hint}>{isAgreed ? '동의를 거두면 주변 장소를 찾을 수 없고, 위치를 쓴 기록도 지워져요.' : '동의하면 지금 있는 곳 주변의 장소를 찾을 수 있어요.'}</Text>
      <Button variant="plain" label={isAgreed ? '동의 거두기' : '동의하기'} isBusy={change.isPending} disabled={!consents} onPress={() => change.mutate()} />
      <ErrorMessage message={change.error?.message ?? null} />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 32, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  section: { gap: 8 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  // 버튼은 안쪽 여백만큼 당기고, 글은 그만큼 다시 밀어 왼쪽을 맞춘다.
  items: { alignItems: 'flex-start', marginLeft: -12 },
  body: { paddingLeft: 12, color: colors.ink, fontSize: 16, lineHeight: 24 },
  hint: { paddingLeft: 12, color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
  link: { paddingLeft: 12 },
});
