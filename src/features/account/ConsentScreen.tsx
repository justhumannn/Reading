import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CheckRow } from '@/components/CheckRow';
import { ErrorMessage } from '@/components/ErrorMessage';
import { signOut } from '@/features/auth/authService';
import { DOCUMENT_VERSIONS, type LegalDocumentId, MIN_AGE } from '@/features/legal/documents';
import { colors, fonts } from '@/theme';

import { type Consents, giveConsent } from './accountService';
import { consentsQuery } from './consents';
import { DeleteAccountButton } from './DeleteAccountButton';

type Props = { consents: Consents; onOpenDocument: (id: LegalDocumentId) => void };

/** 가입한 뒤 처음 한 번, 그리고 약관이 바뀌었을 때 보여준다. 동의하기 전에는 다른 화면으로 갈 수 없다. */
export function ConsentScreen({ consents, onOpenDocument }: Props) {
  const queryClient = useQueryClient();
  const isReturning = consents.terms !== undefined;
  const [isOldEnough, setIsOldEnough] = useState(false);
  const [agreesToTerms, setAgreesToTerms] = useState(false);
  const [agreesToLocation, setAgreesToLocation] = useState(false);
  const [hasMissed, setHasMissed] = useState(false);
  const canStart = isOldEnough && agreesToTerms;

  const agree = useMutation({
    mutationFn: async () => {
      // 이용약관에 동의하면 화면이 넘어가므로, 고른 동의를 먼저 저장한다.
      if (agreesToLocation) await giveConsent('location', DOCUMENT_VERSIONS.location);
      await giveConsent('terms', DOCUMENT_VERSIONS.terms);
      await queryClient.invalidateQueries({ queryKey: consentsQuery.queryKey });
    },
  });
  const leave = useMutation({
    mutationFn: async () => {
      const result = await signOut();
      if (!result.ok) throw new Error(result.message);
    },
  });
  const start = () => {
    setHasMissed(!canStart);
    if (canStart) agree.mutate();
  };
  const error = hasMissed && !canStart ? '필수 항목 두 가지에 표시해 주세요.' : (agree.error ?? leave.error)?.message ?? null;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>{isReturning ? '약관이 바뀌었어요' : '시작하기 전에'}</Text>
        <Text style={styles.hint}>{isReturning ? '바뀐 약관을 읽고 다시 동의해 주세요.' : '기록은 나만 볼 수 있어요. 책을 장소에 공개할 때만 다른 사람에게 보여요.'}</Text>
        <View style={styles.group}>
          <CheckRow label={`(필수) 만 ${MIN_AGE}세 이상이에요`} isChecked={isOldEnough} onChange={setIsOldEnough} />
          <CheckRow label="(필수) 이용약관에 동의해요" isChecked={agreesToTerms} onChange={setAgreesToTerms} />
          <CheckRow label="(선택) 위치기반서비스 이용약관에 동의해요" isChecked={agreesToLocation} onChange={setAgreesToLocation} />
          <Text style={styles.hint}>위치에 동의하지 않아도 이름으로 장소를 찾을 수 있어요. 나중에 바꿀 수도 있어요.</Text>
        </View>
        <View style={styles.links}>
          <Button variant="plain" label="이용약관 읽기" onPress={() => onOpenDocument('terms')} />
          <Button variant="plain" label="위치기반서비스 이용약관 읽기" onPress={() => onOpenDocument('location')} />
          <Button variant="plain" label="개인정보 처리방침 읽기" onPress={() => onOpenDocument('privacy')} />
        </View>
        <ErrorMessage message={error} />
        <Button label="시작하기" isBusy={agree.isPending} onPress={start} />
        <View style={styles.links}>
          <Button variant="plain" label="동의하지 않고 로그아웃" disabled={agree.isPending || leave.isPending} onPress={() => leave.mutate()} />
          <DeleteAccountButton />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 14, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 32 },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 32, lineHeight: 44 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
  group: { gap: 4, marginTop: 18 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  links: { alignItems: 'flex-start', marginLeft: -12 },
});
