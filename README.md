# 독서 기록 앱

읽은 책을 기록하고 쌓아 보는 Android·iOS 앱입니다. Expo(React Native)와 Supabase로 만듭니다.

## 로컬에서 실행하기

준비물: Node 22.13 이상, Docker Desktop

```bash
npm install
npm run db:start                 # 로컬 Supabase (처음에는 이미지 다운로드로 오래 걸림)
cp .env.example .env.local       # db:start가 출력한 PUBLISHABLE_KEY를 넣는다
npm start
```

- **브라우저에서 보기:** 터미널에서 `w`를 누릅니다. 개발 확인용입니다.
- **로그인 코드 확인:** 로컬에서는 메일이 실제로 발송되지 않습니다. http://127.0.0.1:54324 메일함에서 확인합니다.

### 책 검색 켜기

책 검색은 Supabase 서버 함수(`supabase/functions/books`)를 거칩니다. 앱과 별도의 터미널에서 실행합니다.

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
| `npm run test:integration` | 메일 코드 로그인, 계정 간 기록과 사진 격리, 사진 올리기, 책 검색과 담기 | 필요. `mock:books`와 `functions:mock`도 켜 둔다 |
| `npm run typecheck` | 타입 | 필요 없음 |

## 구조

```
src/app/         화면 경로 (로그인 여부에 따라 접근을 막음)
src/features/    기능별 화면과 로직 (auth, library, search)
src/components/  공용 UI
src/lib/         Supabase 연결, 환경 변수, 보안 저장소
supabase/        DB 마이그레이션, 권한 테스트, 메일 템플릿
supabase/functions/books/  서점 API를 대신 부르는 서버 함수. contract.ts는 앱도 함께 쓴다
tests/           통합 테스트와 모의 서점 서버
```

## 지켜야 할 규칙

- 화면을 만들거나 고칠 때는 [DESIGN.md](DESIGN.md)를 먼저 읽습니다. 색은 책에만 씁니다.
- YES24 등 외부 API 키와 Supabase 비밀 키는 앱에 넣지 않습니다. `EXPO_PUBLIC_` 변수는 앱에 그대로 포함됩니다.
- 서점에서 받은 책 정보는 약관상 영구 저장하지 않습니다. `book_editions`에는 ISBN과 상품 번호만 남깁니다.
- 책 정보를 보여주는 화면에는 `SourceCredit`으로 출처를 표기합니다. 예스24 이용 조건입니다.
- 한 ISBN에 판본이 여럿이면 앱이 대신 고르지 않습니다. 예스24의 리커버는 대체로 ISBN이 따로 있지만, 같은 ISBN으로 표지만 바꿔 낸 책도 있습니다.
- 로그인은 메일 코드로만 합니다. 비밀번호는 DB 트리거가 저장하지 않으므로, 비밀번호 로그인을 추가하려면 `disable_password_login` 마이그레이션부터 되돌려야 합니다.
- 사용자가 찍은 표지와 책등은 비공개 버킷 `book-photos`의 `{사용자}/{기록}/cover.jpg`, `spine.jpg`에만 둡니다. 올리기 전에 반드시 `cropPhoto`를 거쳐 새 JPEG로 만듭니다. 원본에는 촬영 위치가 적혀 있을 수 있습니다.
- 갈래(`library_entries.genre`)는 서점 분류가 아니라 앱의 열 갈래(한국십진분류)입니다. 서점 분류는 서버의 `bookClass.ts`가 어림해 채우고, 사용자가 바꿀 수 있습니다. 한 갈래로 정할 수 없으면 비워 둡니다.
- 탑은 `shelved_on` 순서로 쌓습니다. 다 읽은 날이며, 적지 않았으면 담은 날입니다. 기간 거르기는 다 읽은 날만 봅니다.
- 서재 목록의 책 정보는 `useLibraryBooks`로 받습니다. 책마다 캐시하고 요청은 20권씩 묶어 서점 한도를 아낍니다.
- 새 테이블에는 RLS 정책과 `supabase/tests/database`의 권한 테스트를 함께 추가합니다.

## 호스팅 Supabase로 옮길 때

1. `npx supabase login` 후 `npx supabase link`로 프로젝트를 연결합니다.
2. `npx supabase db push`로 마이그레이션을 적용합니다. 사진 버킷도 함께 만들어집니다.
3. 대시보드의 인증 설정을 `supabase/config.jsonc`와 맞춥니다. 메일 확인(Confirm email)을 켜고, 코드 길이는 6자리, 만료는 600초, 재전송 간격은 60초로 둡니다. `db push`로는 이 설정이 옮겨지지 않습니다.
4. 대시보드의 "Magic link"와 "Confirm sign up" 메일 템플릿을 `supabase/templates/login-code.html` 내용으로 바꿉니다.
5. 실제 사용자에게 메일을 보내려면 별도 SMTP 서비스를 연결합니다.
6. `.env.local`을 호스팅 프로젝트의 주소와 공개용 키로 바꿉니다.
7. `npx supabase functions deploy books`로 서버 함수를 올리고, `npx supabase secrets set --env-file supabase/functions/.env`로 키를 등록합니다.
8. 출시 전에 CAPTCHA를 켜서 코드 대입과 메일 폭탄을 막습니다.
