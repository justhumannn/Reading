import { type ReactNode, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PageFrame } from '@/components/PageFrame';
import { parseSiteKey } from '@/lib/publicKeys';

import { buildCaptchaPage, CAPTCHA_ORIGIN, readCaptchaMessage } from './captchaPage';

const WIDGET_HEIGHT = 65;

type Captcha = {
  /** 아직 요청을 보낼 수 없는 까닭. 보낼 수 있으면 null. */
  blockedBy: string | null;
  /** 한 번만 쓸 수 있는 증표. 쓰고 나면 renew를 부른다. */
  token: string | undefined;
  renew: () => void;
  widget: ReactNode;
};

/** 자동 프로그램이 로그인 메일을 마구 보내지 못하게, 사람인지 확인한다. 사이트 키가 없으면 하지 않는다. */
export function useCaptcha(): Captcha {
  const siteKey = parseSiteKey(process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY);
  const html = useMemo(() => (siteKey ? buildCaptchaPage(siteKey) : null), [siteKey]);
  const [turn, setTurn] = useState(0);
  const [token, setToken] = useState<string>();
  const [hasFailed, setHasFailed] = useState(false);
  if (!html) return { blockedBy: null, token: undefined, renew: () => undefined, widget: null };

  const renew = () => {
    setToken(undefined);
    setHasFailed(false);
    setTurn((last) => last + 1);
  };
  const fail = () => {
    setToken(undefined);
    setHasFailed(true);
  };
  const handleMessage = (text: unknown) => {
    const message = readCaptchaMessage(text);
    if (message?.type === 'token') setToken(message.token);
    else if (message?.type === 'expired') renew();
    else if (message?.type === 'failed') fail();
  };
  const widget = hasFailed ? (
    <View>
      <ErrorMessage message="사람인지 확인하지 못했어요. 인터넷 연결을 확인해 주세요." />
      <Button variant="plain" label="다시 확인하기" onPress={renew} />
    </View>
  ) : (
    <View style={styles.widget}>
      <PageFrame key={turn} title="사람인지 확인" testID="captcha-frame" html={html} frameOrigin={CAPTCHA_ORIGIN} onMessage={handleMessage} onFail={fail} />
    </View>
  );
  const waiting = hasFailed ? '사람인지 먼저 확인해야 해요. 아래의 ‘다시 확인하기’를 눌러 주세요.' : '사람인지 확인하고 있어요. 확인이 끝나면 다시 눌러 주세요.';
  return { blockedBy: token === undefined ? waiting : null, token, renew, widget };
}

const styles = StyleSheet.create({ widget: { height: WIDGET_HEIGHT } });
