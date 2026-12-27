import { BookApiError } from './errors.ts';

const TIMEOUT_MS = 6000;

export type SourceConfig = { apiKey: string; baseUrl: string; fetch: typeof fetch };

export function buildUrl(baseUrl: string, path: string, params: Record<string, string>): URL {
  const url = new URL(`${baseUrl}/${path}`);
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  return url;
}

/** 주소에 인증키가 들어가는 API도 있으므로 오류 메시지에는 주소를 남기지 않는다. */
export async function requestJson(source: string, fetcher: typeof fetch, url: URL, headers: Record<string, string> = {}) {
  let response: Response;
  // 다른 주소로 넘기는 응답을 따라가면 인증키 헤더도 함께 넘어간다.
  try {
    response = await fetcher(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new BookApiError('unavailable', `${source} 연결 실패: ${error instanceof Error ? error.name : 'unknown'}`);
  }
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}
