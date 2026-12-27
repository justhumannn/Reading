import { act, render, screen, userEvent } from '@testing-library/react-native';
import { type BarcodeScanningResult, useCameraPermissions } from 'expo-camera';
import { AppState, type AppStateStatus, Linking } from 'react-native';

import { ScanScreen } from './ScanScreen';
import { ISBN } from './testBooks';

type CameraProps = { onBarcodeScanned: (result: BarcodeScanningResult) => void; barcodeScannerSettings: { barcodeTypes: string[] } };
let camera: CameraProps | null = null;
jest.mock('expo-camera', () => ({
  useCameraPermissions: jest.fn(),
  CameraView: (props: CameraProps) => { camera = props; return null; },
}));

const usePermissions = useCameraPermissions as jest.Mock;
const request = jest.fn();
const refresh = jest.fn();
const props = { onScanned: jest.fn(), onTypeInstead: jest.fn() };
const scan = (data: string) => act(async () => camera!.onBarcodeScanned({ data } as BarcodeScanningResult));

beforeEach(() => {
  jest.clearAllMocks();
  camera = null;
  usePermissions.mockReturnValue([{ granted: true, canAskAgain: true }, request, refresh]);
});

test('책 바코드를 읽으면 ISBN을 한 번만 넘긴다', async () => {
  await render(<ScanScreen {...props} />);
  await scan(ISBN);
  await scan(ISBN);
  expect(props.onScanned).toHaveBeenCalledTimes(1);
  expect(props.onScanned).toHaveBeenCalledWith(ISBN);
  expect(camera!.barcodeScannerSettings.barcodeTypes).toEqual(['ean13']);
});

test('책이 아닌 바코드는 알려주고 계속 읽는다', async () => {
  await render(<ScanScreen {...props} />);
  await scan('8801234567893');
  expect(screen.getByRole('alert')).toHaveTextContent(/책 바코드가 아니에요/);
  await scan(ISBN);
  expect(props.onScanned).toHaveBeenCalledWith(ISBN);
});

test('권한이 없으면 이유를 설명하고 요청한다', async () => {
  usePermissions.mockReturnValue([{ granted: false, canAskAgain: true }, request, refresh]);
  await render(<ScanScreen {...props} />);
  expect(camera).toBeNull();
  await userEvent.press(screen.getByRole('button', { name: '카메라 켜기' }));
  expect(request).toHaveBeenCalled();
});

test('권한을 거절했으면 설정이나 직접 입력으로 안내한다', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  usePermissions.mockReturnValue([{ granted: false, canAskAgain: false }, request, refresh]);
  await render(<ScanScreen {...props} />);
  await userEvent.press(screen.getByRole('button', { name: '설정 열기' }));
  expect(openSettings).toHaveBeenCalled();
  await userEvent.press(screen.getByRole('button', { name: 'ISBN 직접 입력' }));
  expect(props.onTypeInstead).toHaveBeenCalled();
});

test('설정에서 돌아오면 권한을 다시 확인한다', async () => {
  let onChange: (state: AppStateStatus) => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    onChange = listener as typeof onChange;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  await render(<ScanScreen {...props} />);
  onChange('active');
  expect(refresh).toHaveBeenCalled();
});
