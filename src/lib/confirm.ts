import { Alert, Platform } from 'react-native';

type Question = { title: string; message: string; confirmLabel: string };

/** 되돌릴 수 없는 일을 하기 전에 묻는다. 웹은 Alert를 지원하지 않아 브라우저 창으로 묻는다. */
export function confirm({ title, message, confirmLabel }: Question): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
