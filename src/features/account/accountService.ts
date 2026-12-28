import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { signOut } from '@/features/auth/authService';
import { supabase } from '@/lib/supabase';

/** 동의를 받아야 하는 문서. 개인정보 처리방침은 알리는 글이라 동의를 따로 저장하지 않는다. */
export type ConsentDocument = 'terms' | 'location';
export type Consents = Partial<Record<ConsentDocument, string>>;
/** 위치를 쓰는 까닭. 주변 장소를 찾거나, 지도를 지금 있는 곳에서 연다. */
export type LocationPurpose = 'nearby' | 'map';

const UNAUTHORIZED = 401;
const ACCOUNT_GONE = 410;
const NO_LOCATION_CONSENT = 'RD002';
const consentRows = z.array(z.object({ document: z.enum(['terms', 'location']), version: z.string() }));

/** 문서마다 마지막으로 동의한 판. */
export async function fetchConsents(): Promise<Consents> {
  const { data, error } = await supabase.from('consents').select('document, version');
  if (error) throw new Error('동의한 내용을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  return Object.fromEntries(consentRows.parse(data).map(({ document, version }) => [document, version]));
}

export async function giveConsent(document: ConsentDocument, version: string): Promise<void> {
  const { error } = await supabase.rpc('give_consent', { p_document: document, p_version: version });
  if (error) throw new Error('동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

export async function withdrawLocationConsent(): Promise<void> {
  const { error } = await supabase.from('consents').delete().eq('document', 'location');
  if (error) throw new Error('동의를 거두지 못했어요. 잠시 후 다시 시도해 주세요.');
}

/** 다른 기기에서 동의를 거뒀다. 이 기기가 기억하는 동의도 버려야 한다. */
export class ConsentWithdrawnError extends Error {
  constructor() {
    super('다른 기기에서 위치 이용 동의를 거뒀어요. 다시 쓰려면 한 번 더 눌러 동의해 주세요.');
  }
}

/** 위치를 썼다는 사실만 남긴다. 어디였는지는 보내지 않는다. */
export async function recordLocationUse(purpose: LocationPurpose): Promise<void> {
  const { error } = await supabase.rpc('record_location_use', { p_purpose: purpose });
  if (!error) return;
  if (error.code === NO_LOCATION_CONSENT) throw new ConsentWithdrawnError();
  throw new Error('위치를 쓰지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
}

/** 기록, 사진, 계정을 모두 지우고 이 기기에서도 로그아웃한다. */
export async function deleteAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  // 지워졌다는 답을 받지 못하고 다시 시도하면 계정이 이미 없으므로, 기기에서 로그아웃만 하면 된다.
  const status = error instanceof FunctionsHttpError ? error.context.status : null;
  if (status === UNAUTHORIZED) throw new Error('로그인이 풀려서 계정을 지우지 못했어요. 로그아웃하고 다시 로그인한 뒤에 지워 주세요.');
  if (error && status !== ACCOUNT_GONE) throw new Error('계정을 지우지 못했어요. 잠시 후 다시 시도해 주세요.');
  const signedOut = await signOut();
  if (!signedOut.ok) throw new Error('계정은 지웠지만 로그아웃하지 못했어요. 앱을 껐다가 다시 켜 주세요.');
}
