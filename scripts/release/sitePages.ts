import { APP_NAME, buildDocuments, formatVersion, type LegalDocument } from '../../src/features/legal/documents.ts';
import type { Operator } from '../../src/features/legal/operator.ts';
import { colors } from '../../src/theme.ts';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);

const STYLE = `body{max-width:640px;margin:0 auto;padding:32px 24px 64px;background:${colors.shelf};color:${colors.ink};font:17px/1.65 system-ui,sans-serif;word-break:keep-all}
h1{font-size:32px;line-height:1.35;margin:0}h2{font-size:18px;margin:32px 0 8px}p{margin:8px 0}ul,ol{margin:8px 0;padding-left:20px}a{color:inherit}.muted{color:${colors.inkMuted}}`;

const page = (title: string, body: string) => `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} - ${APP_NAME}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escape(title)}</h1>
${body}
</body>
</html>
`;

const list = (items: string[] = []) => (items.length > 0 ? `<ul>${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>` : '');

const documentPage = ({ title, version, sections }: LegalDocument) => page(title, [
  `<p class="muted">${APP_NAME}, ${formatVersion(version)}부터</p>`,
  ...sections.map(({ heading, paragraphs = [], items }) => `<h2>${escape(heading)}</h2>${paragraphs.map((text) => `<p>${escape(text)}</p>`).join('')}${list(items)}`),
].join('\n'));

/** Google Play가 요구하는, 앱이 없어도 계정 삭제를 요청할 수 있는 페이지. */
function deletionPage({ name, email }: Operator): string {
  const address = escape(email ?? '');
  const mail = `mailto:${address}?subject=${encodeURIComponent(`${APP_NAME} 계정 삭제 요청`)}`;
  return page('계정 지우기', `
<p>${escape(name ?? '')}의 독서 기록 앱 ${APP_NAME}의 계정과 정보를 지우는 방법입니다.</p>
<h2>앱에서 바로 지우기</h2>
<ol><li>서재 오른쪽 위의 ‘내 계정’을 누릅니다.</li><li>맨 아래 ‘계정 지우기’를 누르고 확인합니다.</li></ol>
<h2>앱이 없으면 메일로 요청하기</h2>
<p>가입한 이메일로 <a href="${mail}">${address}</a>에 ‘계정 삭제 요청’이라고 보내 주세요. 가입한 주소가 맞는지 확인한 뒤 10일 안에 지우고 답합니다.</p>
<h2>지워지는 것</h2>
<p>이메일, 독서 기록과 독후감, 사진, 직접 등록한 책과 장소, 공개한 책, 동의와 신고 내역이 모두 지워지고 되돌릴 수 없습니다. 따로 남겨 두는 정보는 없습니다. 서버의 접속 기록과 백업은 보관 기간이 지나면 사라집니다.</p>`);
}

/** 스토어에 적을 웹 페이지. 앱이 보여주는 글과 같은 원본에서 만든다. */
export function buildSite(operator: Operator): Record<string, string> {
  const { terms, privacy, location } = buildDocuments(operator);
  const links = [['privacy.html', privacy.title], ['terms.html', terms.title], ['location.html', location.title], ['delete-account.html', '계정 지우기']];
  return {
    'index.html': page(APP_NAME, `<p>읽은 책을 기록하고 쌓아 보는 앱입니다.</p><ul>${links.map(([href, title]) => `<li><a href="${href}">${title}</a></li>`).join('')}</ul><p>문의: ${escape(operator.email ?? '')}</p>`),
    'terms.html': documentPage(terms),
    'privacy.html': documentPage(privacy),
    'location.html': documentPage(location),
    'delete-account.html': deletionPage(operator),
  };
}
