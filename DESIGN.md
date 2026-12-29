---
version: alpha
name: Reading
description: 읽은 책이 화면 바닥에서부터 쌓이는 한국어 독서 기록 앱
colors:
  shelf: "#E9ECEB"
  label: "#FFFFFF"
  ink: "#16191A"
  ink-pressed: "#3C4244"
  ink-muted: "#555D5F"
  field-border: "#747D7F"
  empty-slot: "#9AA3A4"
  error: "#B3261E"
  class-000-general: "#5F6B73"
  class-100-philosophy: "#5B4B8A"
  class-200-religion: "#E3B23C"
  class-300-social-science: "#1F5FA8"
  class-400-natural-science: "#1C7C54"
  class-500-technology: "#E07A2B"
  class-600-arts: "#D9517A"
  class-700-language: "#2A9DA5"
  class-800-literature: "#BF2B2B"
  class-900-history: "#6E4A35"
typography:
  display:
    fontFamily: Pretendard
    fontSize: 42px
    fontWeight: 800
    lineHeight: 56px
  title:
    fontFamily: Pretendard
    fontSize: 32px
    fontWeight: 800
    lineHeight: 44px
  body:
    fontFamily: system
    fontSize: 16px
    lineHeight: 24px
rounded:
  all: 2px
spacing:
  field-gap: 14px
  screen: 24px
  section: 32px
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.label}"
    rounded: "{rounded.all}"
---

## Overview

읽은 책을 기록하고 책 탑으로 쌓아 보는 앱입니다. 모양은 도서관에서 가져왔습니다. 회백색 철제 서가, 책등에 붙은 흰 청구기호 라벨, 갈래마다 다른 책등 색입니다.

**한 문장 원칙: 색은 책에만 쓴다.** 버튼과 글자는 먹색이고, 화면에 색이 보이면 그것은 책입니다.

값의 원본은 `src/theme.ts`입니다. 값을 바꾸면 이 문서도 함께 고칩니다.

## Colors

- **shelf:** 모든 화면의 바탕.
- **label:** 입력칸과 책등 라벨. 무언가를 적는 자리에만 씁니다.
- **ink / ink-muted:** 글자와 주요 버튼 / 보조 설명.
- **error:** 고쳐야 할 것을 알리는 글자에만 씁니다.
- **class-000 ~ 900:** 한국십진분류(KDC)의 열 갈래. 책등, 갈래 필터, 갈래 통계에만 씁니다. 색만으로 구분하지 않도록 갈래 이름을 함께 적습니다. 화면에는 `label`(예: 사회·경제)을 씁니다.

글자는 4.5:1, 입력칸 테두리는 3:1 이상이어야 하며 `src/theme.test.ts`가 검사합니다.

## Typography

- **Pretendard ExtraBold:** 앱이 정한 제목에만 씁니다. 파일과 라이선스(OFL)는 `assets/fonts`에 있습니다.
- **시스템 글꼴:** 본문, 버튼, 입력칸, 책 제목, 사용자가 쓴 글. 드문 한글과 한자, 외국어도 깨지지 않게 하기 위해서입니다.
- 권수, 쪽수, 코드처럼 비교하는 숫자는 `tabular-nums`로 폭을 맞춥니다.

## Layout

로그인하면 아래 탭 다섯 개(홈, 서재, 장소, 기록, 설정)로 화면을 나눕니다. 탭은 `src/app/(tabs)`에 있고, 책 찾기나 독서 기록처럼 한 가지 일을 하는 화면은 탭 위에 덮어 엽니다. 탭 화면은 떠나도 닫히지 않으므로, 다시 들렀을 때 새로 받아야 할 것을 따로 챙깁니다.

책은 화면 맨 아래에서부터 쌓이고 좌우 끝을 넘어갑니다. 홈의 탑은 탭 바에서 24px 띄운 자리부터 쌓입니다. 제목과 입력은 위쪽 왼쪽 정렬, 가운데는 비워 책이 쌓일 공간으로 둡니다. 책이 놓일 빈 자리는 점선으로 그립니다. 글자를 크게 쓰는 사람을 위해 모든 화면은 스크롤되어야 합니다.

## Elevation & Depth

그림자를 쓰지 않습니다. 깊이는 어긋나게 쌓인 책으로만 만듭니다.

## Shapes

모서리는 모두 2px입니다. 책과 라벨처럼 거의 각진 모양입니다.

## Components

- 탭 바: 서가 색 바탕에 먹색 아이콘과 이름을 함께 둡니다. 고른 탭은 색이 아니라 속을 채운 아이콘으로 구별합니다.
- 아이콘: Ionicons만 쓰고, 색은 먹색뿐입니다. 이름 없이 아이콘만 두는 단추에는 `accessibilityLabel`을 붙입니다.
- `ScreenTitle`: 탭 화면의 큰 제목. 홈은 제목 대신 찾기 칸과 기간을 둡니다.
- `HomeHeader`: 찾기 칸, 바코드, 기간, 보기 방식(책 탑·표지).
- `CoverCell`: 표지로 늘어놓은 책. 흔한 휴대폰에서 세 칸이고, 좁거나 글자가 크면 두 칸까지 줄입니다. 표지가 없으면 점선 자리를 그립니다.
- `BookPile`: 책 더미. `isEmpty`면 빈 자리만 그립니다.
- `TowerSpine`: 탑에 눕힌 책. 실제 길이와 두께 비율(250mm가 화면 폭)로 그리고, 책등 사진은 눕혀서 붙입니다. 사진이 없으면 갈래 색 위에 흰 라벨을 붙이고, 갈래도 모르면 테두리만 그립니다. 두께는 32~120px입니다. 책은 틈 없이 맞닿게 놓고 아래에 1px 먹색 선(35%)을 그어 나눕니다. 화면 가운데에서 좌우로 12px까지만 어긋나게 하고, 기울이지 않습니다.
- `ChoiceGroup`: 여럿 중 하나를 고르는 단추. 갈래를 고를 때만 `colorOf`로 책등 색을 세웁니다.
- `Button`: `filled`는 한 화면에 하나, 나머지는 밑줄 있는 `plain`.
- `TextField`: 라벨은 항상 칸 위에. 숫자 코드는 `isCode`, 독후감처럼 긴 글은 `multiline`.
- `CheckRow`: 동의처럼 스스로 표시해야 하는 항목. 처음에는 비워 두고, (필수)와 (선택)을 글자로 적습니다. 표시한 칸은 먹색으로 채웁니다.
- `RatingInput`: 별도 먹색입니다. 빈 별은 테두리만 그려 매긴 별과 모양으로 구별하고, 숫자를 함께 적습니다.
- `PinMap`: 카카오맵 가운데에 먹색 핀을 두고 지도를 움직입니다. 지도 자체의 색은 바꾸지 않고, 카카오 로고와 저작권 표시를 가리지 않습니다. 지도를 열지 못하면 `MapNotice`가 점선 상자에 까닭을 보여줍니다.
- `PlacesMap`: 책이 놓인 장소에 권수를 적은 흰 라벨을 꽂습니다. 책등의 라벨과 같은 모양이고, 누르는 자리는 44px입니다. 책을 한 곳에 모아 센 것이라 갈래 색은 쓰지 않습니다.
- `PhotoCropper`: 책마다 비율이 달라 네 가장자리를 따로 옮깁니다. 잘려 나갈 곳은 서가 색으로 덮습니다.

## Do's and Don'ts

- 새 색이나 글꼴이 필요하면 이 문서와 `src/theme.ts`에 먼저 추가합니다.
- 실제 표지나 책등 사진이 있으면 갈래 색보다 사진을 먼저 보여줍니다.
- 갈래를 모르는 책에 아무 색이나 칠하지 않습니다.
- 쓰지 않는 것: 크림색 바탕과 벽돌색 강조, 버튼이나 장식에 쓰는 색, 둥근 카드와 그림자, 큰 숫자를 나란히 놓은 통계 카드.
