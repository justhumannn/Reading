import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { getCurrentCoords, shouldLocateOnOpen } from './currentLocation';
import type { Coords } from './place';

export type CurrentCoords = {
  coords: Coords | null;
  /** 위치를 찾을 때마다 1씩 는다. 같은 자리에서 다시 찾아도 지도를 되돌릴 수 있다. */
  turn: number;
  error: Error | null;
  isLocating: boolean;
  locate: () => void;
};

/** 화면을 열면 바로 GPS로 찾는다. 전에 거절했으면 단추를 누를 때까지 다시 묻지 않는다. */
export function useCurrentCoords(): CurrentCoords {
  // 다시 찾는 동안이나 실패했을 때도 마지막으로 찾은 위치를 지킨다.
  const [found, setFound] = useState<{ coords: Coords | null; turn: number }>({ coords: null, turn: 0 });
  const { error, isPending, mutate } = useMutation({
    mutationFn: getCurrentCoords,
    onSuccess: (coords) => setFound(({ turn }) => ({ coords, turn: turn + 1 })),
  });
  // 허용했는지 확인하는 동안에도 찾는 중으로 쳐서, 지도를 전국으로 열었다가 다시 열지 않게 한다.
  const [isChecking, setIsChecking] = useState(true);
  useEffect(() => {
    let isOpen = true;
    // 허용했는지 알 수 없으면 허용하지 않은 것과 같다. 단추를 누르면 다시 확인한다.
    shouldLocateOnOpen().catch(() => false).then((shouldLocate) => {
      if (!isOpen) return;
      setIsChecking(false);
      if (shouldLocate) mutate();
    });
    return () => { isOpen = false; };
  }, [mutate]);
  return { ...found, error, isLocating: isPending || isChecking, locate: () => mutate() };
}
