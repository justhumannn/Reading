import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { consentsQuery } from '@/features/account/consents';
import { DOCUMENT_VERSIONS } from '@/features/legal/documents';

import { usePlacesVisit } from './usePlacesVisit';

let mockFocus: () => () => void;
jest.mock('expo-router', () => ({ useFocusEffect: (effect: typeof mockFocus) => { mockFocus = effect; } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const AGREED = { location: DOCUMENT_VERSIONS.location };

async function visit() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData(consentsQuery.queryKey, {});
  client.setQueryData(['sharing', 'places'], []);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = await renderHook(usePlacesVisit, { wrapper });
  let leave: () => void = () => undefined;
  const isStale = () => client.getQueryState(['sharing', 'places'])?.isInvalidated;
  return {
    result, client, isStale,
    enter: () => act(async () => { leave = mockFocus(); }),
    leave: () => act(async () => leave()),
  };
}

test('다시 들르면 공개된 책을 새로 받지만, 보던 지도는 그대로 둔다', async () => {
  const { result, enter, leave, isStale } = await visit();
  await enter();
  expect(isStale()).toBe(false);
  await leave();
  await enter();
  expect(isStale()).toBe(true);
  expect(result.current).toBe(0);
});

test('다른 화면에서 위치 이용 동의를 바꾸면 화면을 새로 연다', async () => {
  const { result, client, enter, leave } = await visit();
  await enter();
  await leave();
  client.setQueryData(consentsQuery.queryKey, AGREED);
  await enter();
  expect(result.current).toBe(1);
  await leave();
  client.setQueryData(consentsQuery.queryKey, {});
  await enter();
  expect(result.current).toBe(2);
});

test('이 화면에서 동의했을 때는 새로 열지 않는다', async () => {
  const { result, client, enter, leave } = await visit();
  await enter();
  client.setQueryData(consentsQuery.queryKey, AGREED);
  await leave();
  await enter();
  expect(result.current).toBe(0);
});
