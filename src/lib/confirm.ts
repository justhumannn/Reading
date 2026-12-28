import { Alert, Platform } from 'react-native';

type Question = {
  title: string;
  message: string;
  confirmLabel: string;
  /** iOS가 단추를 붉게 보여준다. 되돌릴 수 있는 일이면 false. */
  isDestructive?: boolean;
};

/** 되돌리기 어렵거나 허락이 필요한 일을 하기 전에 묻는다. 웹은 Alert를 지원하지 않아 브라우저 창으로 묻는다. */
export function confirm({ title, message, confirmLabel, isDestructive = true }: Question): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: isDestructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
