import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import { PAGE_URL } from './pageMessage';

export type PageFrameProps = {
  /** 화면 읽기 프로그램이 읽는 이름. */
  title: string;
  testID: string;
  html: string;
  /** 페이지 안의 틀(iframe)이 열어야 하는 바깥 주소. */
  frameOrigin?: string;
  /** 페이지의 receive()에 넘길 글. 페이지가 열린 뒤에만 준다. */
  message?: string | null;
  onMessage: (text: unknown) => void;
  onFail: () => void;
};

const ANY_URL = ['*'];

/** 앱에 넣은 작은 웹 페이지. 지도와 사람 확인에 쓴다. */
export function PageFrame({ title, testID, html, frameOrigin, message = null, onMessage, onFail }: PageFrameProps) {
  const webView = useRef<WebView<object>>(null);
  useEffect(() => {
    if (message !== null) webView.current?.injectJavaScript(`receive(${JSON.stringify(message)});true;`);
  }, [message]);
  // 페이지의 링크를 눌러도 쓰던 화면이 다른 페이지로 바뀌지 않게 한다.
  const isAllowed = (url: string) => url === PAGE_URL || url === 'about:blank' || (frameOrigin !== undefined && (url === 'about:srcdoc' || url.startsWith(`${frameOrigin}/`)));
  return (
    <WebView
      ref={webView}
      testID={testID}
      // 비워 두면 intent:나 tel: 같은 주소를 아래에서 거르지 못하고 다른 앱이 열린다.
      originWhitelist={ANY_URL}
      accessibilityLabel={title}
      source={{ html, baseUrl: PAGE_URL }}
      onMessage={(event) => onMessage(event.nativeEvent.data)}
      onError={onFail}
      onContentProcessDidTerminate={onFail}
      onRenderProcessGone={onFail}
      onShouldStartLoadWithRequest={({ url }) => isAllowed(url)}
      setSupportMultipleWindows={false}
      scrollEnabled={false}
      style={styles.fill}
    />
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
