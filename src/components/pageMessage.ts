import type { z } from 'zod';

/**
 * 앱에 넣은 페이지의 주소. 카카오 디벨로퍼스의 'JavaScript SDK 도메인'과 Cloudflare Turnstile의 도메인에 등록한 것과 같아야 한다.
 * http이면 페이지가 받는 그림도 http가 되어 휴대폰이 막는다.
 */
export const PAGE_URL = 'https://localhost/';

/** 넣은 페이지가 보낸 말. 우리가 보낸 말이 아니면 undefined. */
export function parsePageMessage<T>(text: unknown, schema: z.ZodType<T>): T | undefined {
  if (typeof text !== 'string') return undefined;
  try {
    return schema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}

/** 페이지에서 앱으로 말을 보내는 코드. 앱과 따로 실행되므로 옛 WebView를 위해 ES5로 쓴다. */
export const SEND_SCRIPT = `
function send(message) {
  var text = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
  else window.parent.postMessage(text, window.location.origin);
}`;
