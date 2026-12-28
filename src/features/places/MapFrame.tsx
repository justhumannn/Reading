import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import { MAP_PAGE_URL } from './kakaoMapPage';

export type MapFrameProps = {
  html: string;
  /** 지도 페이지의 receive()에 넘길 글. 페이지가 열린 뒤에만 준다. */
  message?: string | null;
  onMessage: (text: unknown) => void;
  onFail: () => void;
};

export function MapFrame({ html, message = null, onMessage, onFail }: MapFrameProps) {
  const webView = useRef<WebView<object>>(null);
  useEffect(() => {
    if (message !== null) webView.current?.injectJavaScript(`receive(${JSON.stringify(message)});true;`);
  }, [message]);
  return (
    <WebView
      ref={webView}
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
