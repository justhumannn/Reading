import { z } from 'zod';

// 페이지에 그대로 끼워 넣는 값이므로 정해진 글자만 받는다. 출시 확인(scripts/release)도 같은 규칙을 쓴다.
const mapKeySchema = z.string().regex(/^[A-Za-z0-9]+$/);
const siteKeySchema = z.string().regex(/^[\w-]+$/);

/** 카카오맵 JavaScript 키. */
export const parseMapKey = (value: string | undefined): string | null => mapKeySchema.safeParse(value).data ?? null;
/** Cloudflare Turnstile 사이트 키. */
export const parseSiteKey = (value: string | undefined): string | null => siteKeySchema.safeParse(value).data ?? null;
