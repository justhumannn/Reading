import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Image } from 'react-native';

import { useImageSize } from './useImageSize';

type Done = (width: number, height: number) => void;
const waiting: Record<string, Done> = {};
const load = async (url: string, width: number, height: number) => act(async () => waiting[url]!(width, height));

test('주소만 새로 발급된 사진은 크기를 이어 쓰고, 다른 사진의 크기는 쓰지 않는다', async () => {
  jest.spyOn(Image, 'getSize').mockImplementation(((url: string, done: Done) => { waiting[url] = done; }) as never);
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, rerender } = await renderHook((url: string | null) => useImageSize(url), { initialProps: 'https://store/side' as string | null, wrapper });
  expect(result.current).toBeNull();
  await load('https://store/side', 280, 400);
  await waitFor(() => expect(result.current).toEqual({ width: 280, height: 400 }));

  await rerender('https://mine/spine.jpg?token=1');
  expect(result.current).toBeNull();
  await load('https://mine/spine.jpg?token=1', 40, 400);
  await waitFor(() => expect(result.current).toEqual({ width: 40, height: 400 }));
  await rerender('https://mine/spine.jpg?token=2');
  expect(result.current).toEqual({ width: 40, height: 400 });

  await rerender(null);
  expect(result.current).toBeNull();
});
