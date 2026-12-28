import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

/** 실패를 바로 보여주고, 끝난 뒤 타이머를 남기지 않는 캐시로 화면을 그린다. */
export async function renderWithQuery(element: ReactElement): Promise<QueryClient> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } } });
  await render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
  return client;
}
