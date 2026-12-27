import { focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

/** 앱으로 돌아오면 오래된 목록과 만료된 사진 주소를 새로 받게 한다. 웹은 브라우저가 알려 주므로 필요 없다. */
export function watchAppFocus(): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') focusManager.setFocused(state === 'active');
  });
  return () => subscription.remove();
}
