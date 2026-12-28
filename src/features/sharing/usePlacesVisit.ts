import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { consentsQuery, hasAgreed } from '@/features/account/consents';

/**
 * 탭 화면은 떠나도 닫히지 않는다. 다시 들르면 남이 그사이 공개한 책을 새로 받는다.
 * 그사이 위치 이용 동의가 바뀌었으면 돌려주는 값이 바뀐다. 이 값을 key로 주면 화면을 처음처럼 다시 연다.
 */
export function usePlacesVisit(): number {
  const queryClient = useQueryClient();
  const [turn, setTurn] = useState(0);
  const agreedOnLeave = useRef<boolean | null>(null);
  useFocusEffect(useCallback(() => {
    const isAgreed = () => hasAgreed(queryClient.getQueryData(consentsQuery.queryKey), 'location');
    if (agreedOnLeave.current !== null) {
      void queryClient.invalidateQueries({ queryKey: ['sharing'] });
      if (agreedOnLeave.current !== isAgreed()) setTurn((current) => current + 1);
    }
    return () => { agreedOnLeave.current = isAgreed(); };
  }, [queryClient]));
  return turn;
}
