import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { ConsentWithdrawnError, type LocationPurpose, recordLocationUse } from '@/features/account/accountService';
import { askLocationConsent, consentsQuery, hasLocationConsent } from '@/features/account/consents';

import { getCurrentCoords, LocationError, shouldLocateOnOpen } from './currentLocation';
import type { Coords } from './place';

export type CurrentCoords = {
  coords: Coords | null;
  /** 위치를 찾을 때마다 1씩 는다. 같은 자리에서 다시 찾아도 지도를 되돌릴 수 있다. */
  turn: number;
  error: Error | null;
  isLocating: boolean;
  locate: () => void;
};

/** 약관에 동의했으면 화면을 열자마자 GPS로 찾는다. 동의하지 않았거나 전에 거절했으면 단추를 누를 때까지 묻지 않는다. */
export function useCurrentCoords(purpose: LocationPurpose): CurrentCoords {
  const queryClient = useQueryClient();
  // 다시 찾는 동안이나 실패했을 때도 마지막으로 찾은 위치를 지킨다.
  const [found, setFound] = useState<{ coords: Coords | null; turn: number }>({ coords: null, turn: 0 });
  const { error, isPending, mutate } = useMutation({
    mutationFn: async () => {
      if (!(await hasLocationConsent(queryClient)) && !(await askLocationConsent(queryClient))) {
        throw new LocationError('위치기반서비스 이용약관에 동의해야 지금 위치를 쓸 수 있어요.');
      }
      const coords = await getCurrentCoords();
      await recordLocationUse(purpose);
      return coords;
    },
    onError: (cause) => {
      if (cause instanceof ConsentWithdrawnError) void queryClient.invalidateQueries({ queryKey: consentsQuery.queryKey });
    },
    onSuccess: (coords) => setFound(({ turn }) => ({ coords, turn: turn + 1 })),
  });
  // 허용했는지 확인하는 동안에도 찾는 중으로 쳐서, 지도를 전국으로 열었다가 다시 열지 않게 한다.
  const [isChecking, setIsChecking] = useState(true);
  useEffect(() => {
    let isOpen = true;
    const canLocateNow = async () => (await hasLocationConsent(queryClient)) && shouldLocateOnOpen();
    // 허용했는지 알 수 없으면 허용하지 않은 것과 같다. 단추를 누르면 다시 확인한다.
    canLocateNow().catch(() => false).then((shouldLocate) => {
      if (!isOpen) return;
      setIsChecking(false);
      if (shouldLocate) mutate();
    });
    return () => { isOpen = false; };
  }, [mutate, queryClient]);
  return { ...found, error, isLocating: isPending || isChecking, locate: () => mutate() };
}
