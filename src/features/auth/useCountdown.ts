import { useCallback, useEffect, useState } from 'react';

const ONE_SECOND_MS = 1000;

/**
 * start(초)를 부르면 0까지 줄어드는 남은 시간을 돌려준다.
 * 끝나는 시각을 기준으로 계산하므로, 메일 앱에 다녀오느라 타이머가 멈춰도 어긋나지 않는다.
 */
export function useCountdown() {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const secondsLeft = Math.max(0, Math.ceil((endsAt - now) / ONE_SECOND_MS));
  const isRunning = secondsLeft > 0;

  const start = useCallback((seconds: number) => {
    const startedAt = Date.now();
    setNow(startedAt);
    setEndsAt(startedAt + seconds * ONE_SECOND_MS);
  }, []);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => setNow(Date.now()), ONE_SECOND_MS);
    return () => clearInterval(timer);
  }, [isRunning]);

  return { secondsLeft, start };
}
