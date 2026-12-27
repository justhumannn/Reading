import { useQuery } from '@tanstack/react-query';
import { Image } from 'react-native';

type Size = { width: number; height: number };

const withoutToken = (url: unknown) => String(url).split('?')[0];

/** 원격 이미지의 원래 크기. 아직 모르거나 불러오지 못하면 null이다. */
export function useImageSize(url: string | null): Size | null {
  const { data } = useQuery({
    queryKey: ['image-size', url],
    // 웹 구현은 Promise를 돌려주지 않고 콜백만 부른다.
    queryFn: () => new Promise<Size>((resolve, reject) => {
      Image.getSize(url ?? '', (width, height) => resolve({ width, height }), reject);
    }),
    enabled: url !== null,
    staleTime: Infinity,
    retry: false,
    // 사진 주소가 새로 발급되어도 책등이 깜빡이지 않게 한다.
    placeholderData: (previous: Size | undefined, query) => (withoutToken(query?.queryKey[1]) === withoutToken(url) ? previous : undefined),
  });
  return url === null ? null : data ?? null;
}
