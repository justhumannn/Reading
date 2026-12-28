import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

export function useKeyboardVisible(): boolean {
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', () => setIsVisible(true)),
      Keyboard.addListener('keyboardDidHide', () => setIsVisible(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return isVisible;
}
