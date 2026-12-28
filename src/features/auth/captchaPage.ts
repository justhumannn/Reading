import { z } from 'zod';

import { parsePageMessage, SEND_SCRIPT } from '@/components/pageMessage';

/** 사람인지 확인하는 틀이 열리는 곳. */
export const CAPTCHA_ORIGIN = 'https://challenges.cloudflare.com';
/** 이때까지 확인하는 틀을 못 불러오면 실패로 본다. */
const LOAD_TIMEOUT_MS = 15_000;

const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('token'), token: z.string().min(1) }),
  z.object({ type: z.literal('expired') }),
  z.object({ type: z.literal('failed') }),
]);

export const readCaptchaMessage = (text: unknown) => parsePageMessage(text, messageSchema);

export const buildCaptchaPage = (siteKey: string): string => `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; overflow: hidden; background: transparent; }</style>
<script>${SEND_SCRIPT}
function fail() { send({ type: 'failed' }); return true; }
var timer = setTimeout(fail, ${LOAD_TIMEOUT_MS});
function openCaptcha() {
  clearTimeout(timer);
  window.turnstile.render('#captcha', {
    sitekey: '${siteKey}',
    language: 'ko',
    theme: 'light',
    size: 'flexible',
    callback: function (token) { send({ type: 'token', token: token }); },
    'expired-callback': function () { send({ type: 'expired' }); },
    'timeout-callback': fail,
    'unsupported-callback': fail,
    'error-callback': fail
  });
}
</script>
</head>
<body>
<div id="captcha"></div>
<script async src="${CAPTCHA_ORIGIN}/turnstile/v0/api.js?render=explicit&amp;onload=openCaptcha" onerror="fail()"></script>
</body>
</html>`;
