import { useEffect, useRef } from 'react';

import type { PageFrameProps } from './PageFrame';

/** 브라우저에서는 같은 페이지를 iframe에 넣는다. 써 넣은 문서는 앱과 같은 주소를 쓰므로, 포트까지 포함한 그 주소로 인증한다. */
export function PageFrame({ title, html, message = null, onMessage }: PageFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const handler = useRef(onMessage);
  useEffect(() => { handler.current = onMessage; });
  useEffect(() => {
    const target = frame.current;
    const page = target?.contentDocument;
    if (!page) return;
    const listen = (event: MessageEvent) => { if (event.source === target.contentWindow) handler.current(event.data); };
    window.addEventListener('message', listen);
    page.open();
    page.write(html);
    page.close();
    return () => window.removeEventListener('message', listen);
  }, [html]);
  useEffect(() => {
    const page = frame.current?.contentWindow as (Window & { receive?: (text: string) => void }) | null | undefined;
    if (message !== null) page?.receive?.(message);
  }, [message]);
  return <iframe ref={frame} title={title} style={{ flex: 1, border: 0 }} />;
}
