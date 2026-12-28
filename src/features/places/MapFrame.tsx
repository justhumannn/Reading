import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import { MAP_PAGE_URL } from './kakaoMapPage';

export type MapFrameProps = { html: string; onMessage: (text: unknown) => void; onFail: () => void };

export function MapFrame({ html, onMessage, onFail }: MapFrameProps) {
  return (
    <WebView
      testID="map-frame"
      source={{ html, baseUrl: MAP_PAGE_URL }}
      onMessage={(event) => onMessage(event.nativeEvent.data)}
      onError={onFail}
      onContentProcessDidTerminate={onFail}
      onRenderProcessGone={onFail}
      // 지도의 로고를 눌러도 핀을 맞추던 화면이 다른 페이지로 바뀌지 않게 한다.
      onShouldStartLoadWithRequest={({ url }) => url === MAP_PAGE_URL || url === 'about:blank'}
      setSupportMultipleWindows={false}
      scrollEnabled={false}
      style={styles.fill}
    />
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
