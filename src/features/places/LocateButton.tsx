import { Linking, Platform } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';

import { LocationError } from './currentLocation';

type Props = { label: string; error: Error | null; isBusy: boolean; onLocate: () => void };

/** 지금 위치를 찾는 단추와, 찾지 못한 까닭. */
export function LocateButton({ label, error, isBusy, onLocate }: Props) {
  const canOpenSettings = error instanceof LocationError && error.needsSettings && Platform.OS !== 'web';
  return (
    <>
      <Button variant="plain" label={label} isBusy={isBusy} onPress={onLocate} />
      <ErrorMessage message={error?.message ?? null} />
      {canOpenSettings && <Button variant="plain" label="휴대폰 설정 열기" onPress={() => Linking.openSettings()} />}
    </>
  );
}
