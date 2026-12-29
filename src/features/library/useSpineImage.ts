import { useState } from 'react';

import { useImageSize } from '@/lib/useImageSize';

/** 책등 사진의 주소와 크기. 그리다 실패한 사진은 없는 것으로 본다. */
export function useSpineImage(imageUrl: string | null) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = imageUrl === failedUrl ? null : imageUrl;
  return { url, size: useImageSize(url), onError: () => setFailedUrl(url) };
}
