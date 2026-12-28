/**
 * 약관과 처리방침에 적히는 운영자 정보. 앱과 웹 페이지에 그대로 공개된다.
 * 출시하기 전에 모두 채운다. 비어 있으면 스토어용 빌드가 멈춘다(npm run release:check).
 */
export type Operator = {
  /** 앱을 운영하는 사람이나 단체의 이름. 스토어의 개발자 이름과 같아야 한다. */
  name: string | null;
  /** 신고, 문의, 계정 삭제 요청을 받는 메일 주소. */
  email: string | null;
  /** 위치기반서비스 이용약관에 적어야 하는 주소. */
  address: string | null;
  phone: string | null;
  /** 호스팅 Supabase의 지역. 예: '대한민국(서울)' */
  serverRegion: string | null;
  /** 로그인 코드를 보내는 메일 서비스의 회사 이름과 나라. */
  mailProvider: string | null;
};

export const OPERATOR: Operator = {
  name: null,
  email: null,
  address: null,
  phone: null,
  serverRegion: null,
  mailProvider: null,
};

export const OPERATOR_LABELS: Record<keyof Operator, string> = {
  name: '운영자 이름',
  email: '문의 메일',
  address: '운영자 주소',
  phone: '운영자 전화번호',
  serverRegion: '서버 지역',
  mailProvider: '메일 발송 서비스',
};

export const missingOperatorFields = (operator: Operator): string[] =>
  (Object.keys(OPERATOR_LABELS) as (keyof Operator)[]).filter((key) => !operator[key]?.trim()).map((key) => OPERATOR_LABELS[key]);
