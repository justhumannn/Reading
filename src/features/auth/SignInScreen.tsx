import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookPile } from '@/components/BookPile';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { MIN_AGE } from '@/features/legal/documents';
import { colors, fonts } from '@/theme';

import { LOGIN_CODE_LENGTH, requestLoginCode, verifyLoginCode } from './authService';
import { useCaptcha } from './useCaptcha';
import { useCountdown } from './useCountdown';

const RESEND_COOLDOWN_SECONDS = 60;

export function SignInScreen({ onOpenPrivacy }: { onOpenPrivacy: () => void }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const cooldown = useCountdown();
  const captcha = useCaptcha();
  // 버튼과 키보드의 완료 키가 잇따라 눌려도 요청은 한 번만 보낸다.
  const isRequestInFlight = useRef(false);

  const runOnce = async <T extends { ok: boolean }>(request: () => Promise<T>): Promise<T | null> => {
    if (isRequestInFlight.current) return null;
    isRequestInFlight.current = true;
    setIsBusy(true);
    const result = await request();
    isRequestInFlight.current = false;
    setIsBusy(false);
    return result;
  };

  const sendCode = async (address: string) => {
    if (captcha.blockedBy) {
      setErrorMessage(captcha.blockedBy);
      return;
    }
    const result = await runOnce(() => requestLoginCode(address, captcha.token));
    if (!result) return;
    captcha.renew();
    setErrorMessage(result.ok ? null : result.message);
    if (!result.ok) return;
    setSentTo(result.email);
    setCode('');
    cooldown.start(RESEND_COOLDOWN_SECONDS);
  };

  const submitCode = async (address: string) => {
    const result = await runOnce(() => verifyLoginCode(address, code));
    if (!result) return;
    // 성공하면 SessionProvider가 상태를 바꾸고 화면이 서재로 넘어간다.
    setErrorMessage(result.ok ? null : result.message);
  };

  const goBackToEmail = () => {
    setSentTo(null);
    setErrorMessage(null);
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>읽은 만큼{'\n'}쌓이는 서재</Text>
            {sentTo === null ? (
              <View style={styles.form}>
                <TextField
                  label="이메일"
                  value={email}
                  onChangeText={setEmail}
                  onSubmitEditing={() => sendCode(email)}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="send"
                />
                <ErrorMessage message={errorMessage} />
                <Button label="로그인 코드 받기" isBusy={isBusy} onPress={() => sendCode(email)} />
                <Text style={styles.hint}>{`처음이라면 이 이메일로 바로 가입돼요. 만 ${MIN_AGE}세 이상만 가입할 수 있어요.`}</Text>
                <View style={styles.links}><Button variant="plain" label="개인정보 처리방침" onPress={onOpenPrivacy} /></View>
              </View>
            ) : (
              <View style={styles.form}>
                <Text style={styles.hint}>{`${sentTo}\n메일로 숫자 ${LOGIN_CODE_LENGTH}자리를 보냈어요.`}</Text>
                <TextField
                  label="로그인 코드"
                  isCode
                  value={code}
                  onChangeText={setCode}
                  onSubmitEditing={() => submitCode(sentTo)}
                  autoComplete="one-time-code"
                  autoFocus
                  keyboardType="number-pad"
                  maxLength={LOGIN_CODE_LENGTH}
                  textContentType="oneTimeCode"
                />
                <ErrorMessage message={errorMessage} />
                <Button label="로그인" isBusy={isBusy} onPress={() => submitCode(sentTo)} />
                <Button
                  variant="plain"
                  label={cooldown.secondsLeft > 0 ? `${cooldown.secondsLeft}초 후 다시 받기` : '코드 다시 받기'}
                  disabled={isBusy || cooldown.secondsLeft > 0}
                  onPress={() => sendCode(sentTo)}
                />
                <Button variant="plain" label="다른 이메일 쓰기" disabled={isBusy} onPress={goBackToEmail} />
              </View>
            )}
            {captcha.widget && <View style={styles.captcha}>{captcha.widget}</View>}
          </View>
          <BookPile />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  scrollContent: { flexGrow: 1, justifyContent: 'space-between' },
  content: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 48, paddingBottom: 40 },
  title: { marginBottom: 32, color: colors.ink, fontFamily: fonts.heading, fontSize: 42, lineHeight: 56 },
  form: { gap: 14 },
  captcha: { marginTop: 14 },
  // 버튼의 안쪽 여백만큼 당겨 글자를 왼쪽에 맞춘다.
  links: { alignItems: 'flex-start', marginLeft: -12, marginTop: -8 },
  hint: { color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
});
