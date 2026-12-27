import { usePreventRemove } from 'expo-router';
import { useState } from 'react';

import { confirm } from './confirm';

/** 저장하지 않은 내용이 있으면 화면을 떠나기 전에 묻는다. 돌려주는 leave로 이동하면 묻지 않는다. */
export function useLeaveGuard(hasChanges: boolean): (navigate: () => void) => void {
  const [isLeaving, setIsLeaving] = useState(false);
  const disablePrevention = usePreventRemove(hasChanges && !isLeaving, async ({ repeat }) => {
    const isConfirmed = await confirm({ title: '저장하지 않고 나갈까요?', message: '고친 내용이 사라져요.', confirmLabel: '나가기' });
    if (!isConfirmed) return;
    setIsLeaving(true);
    repeat();
  });
  return (navigate) => {
    setIsLeaving(true);
    disablePrevention();
    navigate();
  };
}
