# 독서 기록 앱

읽은 책을 기록하고 쌓아 보는 Android·iOS 앱입니다. Expo(React Native)와 Supabase로 만듭니다.

## 로컬에서 실행하기

준비물: Node 22.18 이상, Docker Desktop

```bash
npm install
npm run db:start                 # 로컬 Supabase (처음에는 이미지 다운로드로 오래 걸림)
cp .env.example .env.local       # db:start가 출력한 PUBLISHABLE_KEY를 넣는다
npm start
```

- **브라우저에서 보기:** 터미널에서 `w`를 누릅니다. 개발 확인용입니다.
- **로그인 코드 확인:** 로컬에서는 메일이 실제로 발송되지 않습니다. http://127.0.0.1:54324 메일함에서 확인합니다.

### 책 검색 켜기

책 검색과 공개된 표지는 Supabase 서버 함수(`supabase/functions/books`, `covers`)를 거칩니다. 앱과 별도의 터미널에서 실행합니다.

**인증키 없이 모의 데이터로:** 터미널 두 개에서 각각 실행합니다. `밤의 서재`, `모의 전집`, ISBN `9791100000014`로 검색해 볼 수 있습니다.

```bash
npm run mock:books
```

```bash
npm run functions:mock
```

**실제 서점 데이터로:** 키는 서버만 읽는 `supabase/functions/.env`에 넣습니다. 이 파일은 git에 올라가지 않습니다.

```bash
cp supabase/functions/.env.example supabase/functions/.env
```

1. [예스24 개발자 센터](https://developers.yes24.com)에서 키를 발급받아 `YES24_API_KEY`에 넣습니다. 무료 한도는 하루 20,000회입니다.
2. 선택: [국립중앙도서관 Open API](https://www.nl.go.kr/NL/contents/N31101030500.do) 키를 `NL_API_KEY`에 넣으면 예스24에 없는 책도 찾습니다.
3. `npm run functions:serve`를 실행합니다.

### 카카오맵 키 넣기

장소를 만들 때 핀을 맞추는 지도는 카카오맵 JavaScript SDK를 씁니다. 키가 없어도 이름으로 찾기와 지금 내 위치로 정하기는 됩니다. 카카오계정만 있으면 키를 받을 수 있고 결제 수단은 필요 없습니다. 카카오계정을 만들 때 보호자 동의가 필요한 것은 만 14세 미만입니다.

1. [카카오 디벨로퍼스](https://developers.kakao.com)에 로그인해 앱을 만듭니다.
2. 앱의 **카카오맵 > 사용 설정**을 ON으로 바꿉니다. 무료 사용량은 계정에서 처음 켠 앱 하나에만 주어집니다.
3. **앱 > 플랫폼 키 > JavaScript 키**의 JavaScript SDK 도메인에 `http://localhost:8081`(브라우저)과 `https://localhost`(휴대폰 앱)를 둘 다 넣습니다. 브라우저 주소는 포트 번호까지 같아야 합니다.
4. **JavaScript 키**만 `.env.local`에 넣습니다. REST API 키와 어드민 키는 쓰지 않으니 넣지 마세요.

   ```
   EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY=
   ```
5. `npx expo start --clear`로 다시 켭니다.

JavaScript 키는 앱에 그대로 포함되는 값입니다. 유료 API를 켜지 않으면 무료 사용량(하루 30만 건)을 넘어도 요금이 나오지 않고 지도만 멈춥니다.

### 장소 데이터 넣기

장소는 공공데이터 파일을 내려받아 DB에 넣어 씁니다. 넣지 않아도 직접 만든 장소는 쓸 수 있습니다.

1. 공공데이터포털에서 [상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do)와 [전국도서관표준데이터](https://www.data.go.kr/data/15013109/standard.do)의 CSV를 내려받아 압축을 풉니다. 상가정보는 분기마다 새로 나옵니다.
2. `.env.import`를 만들어 주소와 비밀 키를 넣습니다. 로컬 값은 `npx supabase status`가 보여줍니다. 이 파일은 git에 올라가지 않습니다. 비밀 키는 모든 권한이 있으니 `.env.local`에는 넣지 마세요.

   ```
   SUPABASE_URL=http://127.0.0.1:54321
   SUPABASE_SECRET_KEY=
   ```
3. 파일을 넣습니다.

```bash
npm run places:import -- shop ~/Downloads/상가정보/*.csv --all
```

```bash
npm run places:import -- library ~/Downloads/전국도서관표준데이터.csv --all
```

`--all`은 전국 파일을 빠짐없이 넣을 때만 붙입니다. 이번 파일에 없는 장소를 지우고, 책이 놓인 곳은 닫힌 곳으로 남깁니다. 상가는 카페, 서점, 독서실처럼 책을 읽을 만한 업종만 넣습니다. 업종은 `scripts/places/toPlace.ts`에서 고칩니다.

### 휴대폰(Expo Go)에서 보기

휴대폰에서 `127.0.0.1`은 휴대폰 자신을 가리킵니다. Mac과 같은 와이파이에 연결한 뒤, `.env.local`의 주소를 Mac의 IP로 바꾸고 `npm start`를 다시 실행하세요.

```bash
ipconfig getifaddr en0           # 예: 192.168.0.10 → http://192.168.0.10:54321
```

## 테스트

| 명령 | 확인하는 것 | 로컬 Supabase |
|---|---|---|
| `npm test` | 화면과 로직 | 필요 없음 |
| `npm run test:coverage` | 커버리지 80% 이상 | 필요 없음 |
| `npm run test:db` | 테이블 제약 조건과 접근 권한 | 필요 |
| `npm run test:integration` | 메일 코드 로그인, 계정 간 기록과 사진 격리, 사진 올리기, 장소 만들기와 찾기, 책 공개와 신고·차단, 책 검색과 담기 | 필요. `mock:books`와 `functions:mock`도 켜 둔다 |
| `npm run typecheck` | 타입 | 필요 없음 |

## 구조

```
src/app/         화면 경로 (로그인 여부에 따라 접근을 막음)
src/features/    기능별 화면과 로직 (auth, library, places, search, sharing)
src/components/  공용 UI
src/lib/         Supabase 연결, 환경 변수, 보안 저장소
supabase/        DB 마이그레이션, 권한 테스트, 메일 템플릿
supabase/functions/books/  서점 API를 대신 부르는 서버 함수. contract.ts는 앱도 함께 쓴다
supabase/functions/covers/ 공개된 책의 표지를 이름과 시각 없이 내주는 서버 함수
scripts/places/  공공데이터 CSV를 장소 표에 넣는 스크립트
tests/           통합 테스트와 모의 서점 서버
```

## 지켜야 할 규칙

- 화면을 만들거나 고칠 때는 [DESIGN.md](DESIGN.md)를 먼저 읽습니다. 색은 책에만 씁니다.
- YES24 등 외부 API 키와 Supabase 비밀 키는 앱에 넣지 않습니다. `EXPO_PUBLIC_` 변수는 앱에 그대로 포함됩니다.
- 서점에서 받은 책 정보는 약관상 영구 저장하지 않습니다. `book_editions`에는 ISBN과 상품 번호만 남깁니다.
- 책 정보를 보여주는 화면에는 `SourceCredit`으로 출처를 표기합니다. 예스24 이용 조건입니다.
- 한 ISBN에 판본이 여럿이면 앱이 대신 고르지 않습니다. 예스24의 리커버는 대체로 ISBN이 따로 있지만, 같은 ISBN으로 표지만 바꿔 낸 책도 있습니다.
- 로그인은 메일 코드로만 합니다. 비밀번호는 DB 트리거가 저장하지 않으므로, 비밀번호 로그인을 추가하려면 `disable_password_login` 마이그레이션부터 되돌려야 합니다.
- 사용자가 찍은 표지와 책등은 비공개 버킷 `book-photos`의 `{사용자}/{기록}/cover.jpg`, `spine.jpg`에만 둡니다. 경로와 올린 시각으로 누구의 책인지 알 수 있으므로, 공개한 표지도 파일을 직접 열어 주지 않고 서버 함수 `covers`가 내용만 내줍니다. 올리기 전에 반드시 `cropPhoto`를 거쳐 새 JPEG로 만듭니다. 원본에는 촬영 위치가 적혀 있을 수 있습니다.
- 갈래(`library_entries.genre`)는 서점 분류가 아니라 앱의 열 갈래(한국십진분류)입니다. 서점 분류는 서버의 `bookClass.ts`가 어림해 채우고, 사용자가 바꿀 수 있습니다. 한 갈래로 정할 수 없으면 비워 둡니다.
- 탑은 `shelved_on` 순서로 쌓습니다. 다 읽은 날이며, 적지 않았으면 담은 날입니다. 기간 거르기는 다 읽은 날만 봅니다.
- 서재 목록의 책 정보는 `useLibraryBooks`로 받습니다. 책마다 캐시하고 요청은 20권씩 묶어 서점 한도를 아낍니다.
- 휴대폰의 현재 위치는 장소를 찾는 데만 쓰고 DB에 남기지 않습니다. 사용자가 핀을 꽂아 만든 장소의 자리만 저장합니다. 좌표는 앱으로 내보내지 않습니다.
- 사용자가 만든 장소는 본인만 검색하고 고릅니다. 그곳에 둔 책을 공개한 동안에만 이름과 핀 자리가 남에게도 보입니다. 책을 하나도 두지 않은 채 하루가 지난 장소는 새벽에 지워집니다.
- 책은 처음에 공개되지 않고, 한 권씩 직접 공개합니다. 공개한 장소를 `library_entries.shared_place_id`에 적으며, 읽은 장소와 달라지면 공개가 저절로 풀립니다.
- 공개된 책은 책과 장소만 이름 없이 보여줍니다. 사용자 번호, 별점, 독후감, 날짜를 내보내는 함수를 만들지 않습니다. 다만 한 사람을 차단했을 때 함께 사라지는 책을 살피면 같은 사람의 책인지 짐작할 수 있습니다.
- 공개된 책을 읽는 함수는 반드시 `shared_entries` 뷰를 거칩니다. 가려진 책, 차단한 사람의 책, 신고한 책을 이 뷰가 빼 줍니다.
- 지도 페이지에는 장소의 번호, 자리, 권수만 보냅니다. 사용자가 지은 이름은 앱의 목록에서만 보여줍니다.
- 장소 검색 함수는 색인을 쓰려고 RLS를 거치지 않습니다. 고칠 때는 `created_by` 조건을 반드시 지킵니다.
- 카카오와 네이버의 장소 검색 결과는 약관상 저장할 수 없으므로 쓰지 않습니다. 카카오맵에서 핀으로 맞춘 자리를 저장해도 되는 것은 [장소 검색이나 주소 변환을 섞지 않기 때문](https://devtalk.kakao.com/t/153370)입니다. 카카오맵에 `services` 라이브러리를 붙이지 말고, 지도에 적힌 가게 이름을 읽어 저장하지 마세요.
- 카카오맵은 JavaScript SDK를 앱 안의 WebView로 띄웁니다. 네이티브 SDK는 Expo Go에 들어 있지 않아 쓰지 않습니다. 앱과 브라우저가 `kakaoMapPage.ts`의 같은 페이지를 씁니다.
- 지도를 열면 보고 있는 자리가 카카오로 전해집니다. 개인정보 처리방침에 적어야 합니다. 카카오 로고와 저작권 표시는 가리지 않습니다.
- 새 테이블에는 RLS 정책과 `supabase/tests/database`의 권한 테스트를 함께 추가합니다.

## 신고 살펴보기

서로 다른 세 사람이 신고한 책은 모두에게 가려집니다. 신고된 책을 지우고 다시 담아도 전 신고를 이어서 셉니다. 아직 살펴보지 않은 신고는 대시보드의 SQL Editor에서 봅니다. 책을 지웠으면 `entry_id`가 비어 있습니다.

```sql
select reported_user_id, entry_id, snapshot, array_agg(reason), min(created_at)
from public.content_reports where reviewed_at is null
group by reported_user_id, entry_id, snapshot order by count(*) desc;
```

문제가 없으면 신고를 살펴본 것으로 표시하고 다시 보이게 합니다. 지운 책의 신고는 `entry_id = '기록 번호'` 대신 `reported_user_id = '사용자 번호' and entry_id is null`로 찾습니다.

```sql
update public.content_reports set reviewed_at = now() where entry_id = '기록 번호' and reviewed_at is null;
update public.library_entries set hidden_at = null where id = '기록 번호';
```

문제가 있으면 그대로 둡니다. 신고를 살펴본 것으로 표시하면 지우고 다시 담은 책이 가려지지 않습니다. 세 사람이 되기 전에 가리려면 `hidden_at`에 `now()`를 넣습니다.

## 호스팅 Supabase로 옮길 때

1. `npx supabase login` 후 `npx supabase link`로 프로젝트를 연결합니다.
2. `npx supabase db push`로 마이그레이션을 적용합니다. 사진 버킷도 함께 만들어집니다.
3. 대시보드의 인증 설정을 `supabase/config.jsonc`와 맞춥니다. 메일 확인(Confirm email)을 켜고, 코드 길이는 6자리, 만료는 600초, 재전송 간격은 60초로 둡니다. `db push`로는 이 설정이 옮겨지지 않습니다.
4. 대시보드의 "Magic link"와 "Confirm sign up" 메일 템플릿을 `supabase/templates/login-code.html` 내용으로 바꿉니다.
5. 실제 사용자에게 메일을 보내려면 별도 SMTP 서비스를 연결합니다.
6. `.env.local`을 호스팅 프로젝트의 주소와 공개용 키로 바꿉니다.
7. `npx supabase functions deploy books covers`로 서버 함수를 올리고, `npx supabase secrets set --env-file supabase/functions/.env`로 키를 등록합니다.
8. `.env.import`를 호스팅 주소와 비밀 키로 바꿔 장소 데이터를 넣습니다.
9. 출시 전에 CAPTCHA를 켜서 코드 대입과 메일 폭탄을 막습니다.
10. 카카오맵의 무료 사용량과 운영정책을 다시 확인합니다. 지도 기능 자체에 돈을 받는 것은 허용되지 않습니다.
11. 위치를 쓰는 서비스이므로 위치정보법에 따른 위치기반서비스사업 신고 대상인지 확인하고, 이용약관과 동의 화면을 준비합니다.
12. 이용자가 올린 글과 사진을 남에게 보여주므로, 부적절한 콘텐츠를 금지하는 이용약관과 문의처를 준비하고 신고를 살펴볼 사람과 주기를 정합니다.
