# CLAUDE.md

읽은 책을 기록하고 쌓아 보는 Android·iOS 앱. Expo(React Native), TypeScript, Supabase로 만든다.

이 문서는 코드를 쓰는 방식을 다룬다. 아래 두 문서의 내용은 여기에 옮겨 적지 않으므로, 일을 시작하기 전에 해당하는 곳을 읽는다.

- [README.md](README.md): 실행 방법, 폴더 구조, **지켜야 할 규칙**(개인정보, 약관, 공개 범위, DB). 기능을 고치기 전에 읽는다.
- [DESIGN.md](DESIGN.md): 색, 글꼴, 간격, 컴포넌트. 화면을 고치기 전에 읽는다.

## 명령

```bash
npm run typecheck
npm test                         # 화면, 로직, 서버 함수, 스크립트
npm test -- src/lib/date.test.ts # 파일 하나만
npm run test:coverage            # 80% 이상
npm run test:db                  # 로컬 Supabase 필요 (npm run db:start)
npm run test:integration         # 위에 더해 mock:books, functions:mock도 켜 둔다
```

코드를 고치면 `typecheck`와 `npm test`를, SQL을 고치면 `test:db`도 돌린다. 린터와 포매터는 없으므로 주변 코드의 모양에 직접 맞춘다.

## 말

- 주석, 테스트 이름, 문서, 커밋 메시지는 한국어로 쓴다. 코드의 이름은 영어로 쓴다.
- 주석과 테스트 이름은 ‘~한다’로 끝낸다.
- 화면에 나오는 글은 쉬운 말의 ‘~해요’로 쓴다. 오류는 무슨 일이 있었는지와 어떻게 하면 되는지를 함께 적는다. 예: `저장하지 못했어요. 잠시 후 다시 시도해 주세요.`

## 주석

- 코드가 하는 일이 아니라 **그렇게 한 까닭**을 적는다. 까닭이 뻔하면 적지 않는다.
- 뜻이 바로 보이지 않는 함수, 타입, 필드, 상수에는 `/** */`, 함수 안에서는 `//`를 쓴다.
- TODO를 남기지 않는다.

```ts
// 계정부터 지우면 사진을 지우다 실패했을 때 다시 시도할 사람이 없다.
await removeAllPhotos(userId);
await deleteUser(userId);
```

## TypeScript

- 들여쓰기 두 칸, 작은따옴표, 세미콜론, 여러 줄일 때 끝 쉼표. JSX 속성은 큰따옴표를 쓴다.
- 짧은 객체, 타입, 스타일은 한 줄에 둔다. 줄 길이는 정해 두지 않았지만 대체로 120자 안쪽이다.
- `interface`와 `enum` 대신 `type`과 문자열 유니언, `as const`를 쓴다. `any`와 `@ts-ignore`는 쓰지 않는다.
- `noUncheckedIndexedAccess`가 켜져 있다. 배열에서 꺼낸 값은 없을 수 있다고 보고 다룬다.
- export는 이름으로 한다. `export default`는 경로 파일(`src/app`)에서만 쓴다.
- 컴포넌트와 주요 함수는 `function`으로, 한 줄짜리 도우미는 화살표 함수로 쓴다. export하는 서비스 함수에는 반환 타입을 적는다.
- 받은 값을 바꾸지 않고 새 값을 만든다(`{ ...draft, status }`). 중첩 대신 일찍 돌려준다.
- 뜻이 있는 숫자와 문자열은 파일 위쪽에 `UPPER_SNAKE_CASE` 상수로 두고, 시간에는 단위를 붙인다(`BATCH_WAIT_MS`).
- 참·거짓은 `is`, `has`처럼 읽히는 이름으로 쓴다. 변환은 `toX`, 서버에서 가져오기는 `fetchX`, 검사하며 읽기는 `parseX`, 테스트 데이터는 `makeX`로 쓴다.
- 날짜는 `Date`가 아니라 `YYYY-MM-DD` 글자로 다루고 `src/lib/date.ts`의 함수를 쓴다.

import는 바깥 패키지, `@/`, `./` 순서로 묶고 묶음 사이를 한 줄 띄운다. 타입은 `import type`이나 `type` 표시를 붙인다. 다른 기능 폴더는 `@/features/...`로, 같은 폴더는 `./`로 가져온다.

`supabase/functions`와 `scripts`는 Deno나 Node가 직접 실행하므로 상대 경로에 `.ts`를 붙이고 `@/`를 쓰지 않는다. 이들이 가져다 쓰는 `src`의 파일(`src/theme.ts`, `src/lib/publicKeys.ts`, `src/features/legal`의 문서들)도 마찬가지다.

## 파일을 나누는 방식

- 기능별로 `src/features/<기능>`에 모으고, 테스트는 바로 옆에 둔다. 여러 기능이 쓰는 UI만 `src/components`로, 기능과 무관한 도구만 `src/lib`로 옮긴다.
- 파일 하나에 한 가지 일만 둔다. 테스트가 아닌 파일은 대개 200줄을 넘지 않는다.

| 파일 | 하는 일 |
|---|---|
| `src/app/**` | 주소의 값을 검사하고 이동을 이어 준다. 로직과 스타일을 두지 않는다(`_layout.tsx`는 예외) |
| `XxxScreen.tsx` | 화면. 라우터를 모르고, 이동은 `onDone`, `onOpenEntry` 같은 props로 받는다 |
| `xxxService.ts` | Supabase와 서버 함수를 부르는 곳 |
| `useXxx.ts` | 화면 여럿이 쓰거나 화면에서 떼어 낼 만한 상태와 쿼리 |
| `recordDraft.ts`, `shelf.ts` 등 | React를 모르는 순수한 계산. 화면 없이 테스트한다 |
| `testEntries.ts` 등 | 테스트가 함께 쓰는 `makeX` 데이터 |

## 화면

- props 타입은 컴포넌트 바로 위에 `type Props`로 둔다. 짧으면 그 자리에 적는다.
- 스타일은 파일 맨 아래 `StyleSheet.create`에 둔다. 색, 글꼴, 모서리는 `@/theme`에서 가져오고 색 값을 직접 적지 않는다.
- 한 파일에서만 쓰는 작은 컴포넌트는 export하지 않고 본문 아래에 둔다.
- 불러오는 중, 실패, 비어 있음을 모두 그린다. 실패에는 `ErrorMessage`와 ‘다시 시도’ 버튼을 함께 둔다.
- 누르는 것에는 `accessibilityRole`과 이름을, 상태가 있으면 `accessibilityState`를 붙인다. 화면을 채우는 `ActivityIndicator`에는 무엇을 기다리는지 적는다.
- `useMemo`, `useCallback`은 값이 바뀌면 동작이 달라지는 곳(context, effect, WebView의 HTML)에만 쓴다.
- 웹에서만 다르게 그릴 것은 `.web.tsx`로 나눈다.

## 데이터

- 서버의 데이터는 TanStack Query로 다루고 `useState`로 옮겨 담지 않는다. 폼은 고친 칸만 들고 있다가 저장된 값 위에 덮는다(`RecordForm.tsx`).
- 쿼리 키는 `['library', 'entry', id]`처럼 넓은 이름에서 좁은 이름으로 적는다. 바꾼 뒤에는 `['library']`처럼 앞부분으로 무효화하고, 공개된 책에 영향을 주면 `['sharing']`도 무효화한다.
- 바깥에서 온 값(DB, 서버 함수, 주소, 환경 변수, 사용자 입력)은 zod로 검사한다. DB의 `snake_case`는 스키마의 `transform`에서 `camelCase`로 바꾸고, 타입은 스키마에서 뽑는다(`entry.ts`).
- 접근 권한은 RLS가 지킨다. 조회에 사용자 조건을 따로 걸지 않는다.

## 오류

- 조회가 실패하면 받은 `error`를 던지고, 문구는 대개 화면이 정한다. 저장처럼 사용자가 누른 일은 서비스가 화면에 그대로 보여줄 문구로 `Error`를 던진다.
- 입력 오류처럼 흔히 일어나는 실패는 `{ ok: true, ... } | { ok: false, message }`로 돌려준다.
- 오류를 삼키지 않는다. 일부러 무시하면 까닭을 주석으로 적는다.
- DB가 앱에 까닭을 알려야 하면 `RD001`처럼 정한 코드로 던지고, 서비스에서 이름 있는 상수로 견준다.
- 앱에는 `console`을 남기지 않는다. 서버 함수는 `logError`로만 남긴다.

## 서버 함수

- `handler.ts`에 로직을 두고 바깥일은 `createHandler(deps)`로 받는다. Deno, 환경 변수, Supabase 연결은 `index.ts`에 두어 핸들러를 Jest로 테스트한다.
- 응답은 `{ success, data, error }` 모양이다. 실패에는 `error.code`만 담고 자세한 내용은 기록으로만 남긴다.
- 책 검색에서 앱과 함께 쓰는 형식은 `supabase/functions/books/contract.ts`에만 정의한다.

## SQL

- 이미 커밋한 마이그레이션은 고치지 않고 새 파일을 만든다. 이름은 `20270103000000_add_reading_days.sql`처럼 쓰고, 마지막 파일보다 뒤의 시각을 붙인다.
- 예약어까지 소문자로 쓰고 `public.`을 붙인다. 함수 인자는 `p_`로 시작하고, 정책 이름은 `"본인이 읽은 날 조회"`처럼 한국어로 쓴다.
- 새 테이블은 RLS를 켜고 `revoke all`로 모두 거둔 다음 필요한 권한만, 되도록 열 단위로 준다.
- 함수에는 `set search_path = ''`를 붙인다. `security definer` 함수는 실행 권한을 거두고 필요한 역할에만 다시 준다.
- 지켜야 할 조건은 앱에서만 막지 않고 제약 조건이나 트리거로도 막는다.

## 테스트

- `it`이 아니라 `test`를 쓰고, 이름에는 겪는 일을 한 문장으로 적는다. 예: `'같은 책을 여러 날 읽으면 날마다 표지를 띄운다'`
- `describe`는 한 파일에 주제가 여럿일 때만 쓴다. 스냅숏은 쓰지 않는다.
- 화면은 되도록 `getByRole`과 보이는 이름으로 찾고 `userEvent`로 누른다. `testID`는 표지 그림이나 목록처럼 이름으로 찾을 수 없는 것에만 쓴다.
- 화면 테스트는 서비스 모듈을 `jest.mock`으로 바꾸고 `beforeEach`에서 `jest.resetAllMocks()`를 부른다. 쿼리를 쓰는 화면은 `renderWithQuery`로 그린다.
- 잘 되는 경우만이 아니라 실패, 빈 값, 경계를 함께 확인한다. DB 테스트는 남의 것을 볼 수도 고칠 수도 없는지 확인한다.

## 커밋

- 제목은 `feat: 책장 보기와 보유 중 상태 추가`처럼 `<종류>: <한국어 설명>`으로 쓴다. 종류는 feat, fix, refactor, docs, test, chore, perf, ci이다.
- 본문에는 바뀐 동작과 까닭을 적는다. 여럿이면 `- ` 목록으로 쓰고, 앞에 `홈:`, `DB:`처럼 어디인지 적어도 좋다.
- 동작이나 화면이 바뀌면 README.md와 DESIGN.md도 같은 커밋에서 고친다.
- 작업 폴더에 다른 변경이 있으면 섞지 않고, 맡은 파일만 골라 커밋한다.
