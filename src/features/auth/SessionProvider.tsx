import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

type SessionState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; session: Session };

type SessionContextValue = { state: SessionState; retry: () => void };

const SessionContext = createContext<SessionContextValue>({ state: { status: 'loading' }, retry: () => undefined });

const toState = (session: Session | null): SessionState =>
  session ? { status: 'signedIn', session } : { status: 'signedOut' };

type Props = {
  children: ReactNode;
  /** 다음 사용자에게 이전 사용자의 데이터가 보이지 않도록 정리할 때 쓴다. */
  onSignedOut: () => void;
};

export function SessionProvider({ children, onSignedOut }: Props) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  // 확인하는 사이 더 새로운 인증 이벤트가 오면 늦게 도착한 결과를 버린다.
  const latestCheck = useRef(0);

  /** 오프라인에서는 저장된 세션이 있어도 갱신에 실패하므로, 로그아웃과 구분한다. */
  const checkStoredSession = useCallback(async () => {
    latestCheck.current += 1;
    const check = latestCheck.current;
    const { data, error } = await supabase.auth.getSession();
    if (check !== latestCheck.current) return;
    setState(isAuthRetryableFetchError(error) ? { status: 'offline' } : toState(data.session));
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' && !session) {
        // 콜백 안에서 인증 함수를 바로 부르면 서로 기다릴 수 있어 다음 차례로 미룬다.
        setTimeout(checkStoredSession, 0);
        return;
      }
      latestCheck.current += 1;
      if (event === 'SIGNED_OUT') onSignedOut();
      setState(toState(session));
    });
    return () => {
      latestCheck.current += 1;
      data.subscription.unsubscribe();
    };
  }, [checkStoredSession, onSignedOut]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => listener.remove();
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    checkStoredSession();
  }, [checkStoredSession]);

  const value = useMemo(() => ({ state, retry }), [state, retry]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
