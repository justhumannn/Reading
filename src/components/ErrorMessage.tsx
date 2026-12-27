import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme';

export function ErrorMessage({ message }: { message: string | null }) {
  useEffect(() => {
    // accessibilityLiveRegion은 Android 전용이라 iOS에서는 직접 읽어 준다.
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.text}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { color: colors.error, fontSize: 15, fontWeight: '600', lineHeight: 22 } });
