import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors, fonts, radius } from '@/theme';

import { toIsbn13 } from './contract';

type Props = { onScanned: (isbn13: string) => void; onTypeInstead: () => void };

export function ScanScreen({ onScanned, onTypeInstead }: Props) {
  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const [message, setMessage] = useState<string | null>(null);
  // 카메라는 같은 바코드를 초당 여러 번 읽는다.
  const isDone = useRef(false);

  // 설정에서 권한을 켜고 돌아온 경우를 알아챈다.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPermission();
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  const handleScan = ({ data }: BarcodeScanningResult) => {
    if (isDone.current) return;
    const isbn13 = toIsbn13(data);
    if (!isbn13) {
      setMessage('책 바코드가 아니에요. 978이나 979로 시작하는 바코드를 비춰 주세요.');
      return;
    }
    isDone.current = true;
    onScanned(isbn13);
  };

  if (!permission) return <View style={styles.screen} />;
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {permission.granted ? (
          <>
            <CameraView style={styles.camera} barcodeScannerSettings={{ barcodeTypes: ['ean13'] }} onBarcodeScanned={handleScan} />
            <Text style={styles.hint}>책 뒤표지의 바코드를 화면 안에 비춰 주세요.</Text>
            <ErrorMessage message={message} />
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.title}>카메라를 켜 주세요</Text>
            <Text style={styles.hint}>책 바코드를 읽는 데만 쓰고, 사진은 저장하지 않아요.</Text>
            {permission.canAskAgain
              ? <Button label="카메라 켜기" onPress={requestPermission} />
              : <Button label="설정 열기" onPress={() => Linking.openSettings()} />}
          </>
        )}
        <Button variant="plain" label="ISBN 직접 입력" onPress={onTypeInstead} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.shelf },
  content: { flexGrow: 1, gap: 14, paddingHorizontal: 24, paddingVertical: 8 },
  camera: { flexGrow: 1, minHeight: 280, maxHeight: 420, borderRadius: radius, overflow: 'hidden' },
  title: { color: colors.ink, fontFamily: fonts.heading, fontSize: 24, lineHeight: 34 },
  hint: { color: colors.inkMuted, fontSize: 16, lineHeight: 24 },
});
