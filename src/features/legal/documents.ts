import { locationTerms } from './locationTerms.ts';
import { OPERATOR, OPERATOR_LABELS, type Operator } from './operator.ts';
import { privacyPolicy } from './privacyPolicy.ts';
import { termsOfUse } from './termsOfUse.ts';

export type LegalSection = { heading: string; paragraphs?: string[]; items?: string[] };
export type LegalDocument = { title: string; version: string; sections: LegalSection[] };
export type LegalDocumentId = 'terms' | 'privacy' | 'location';

/**
 * 문서의 시행일이자 판. 내용을 바꾸면 날짜도 바꾼다.
 * 이용약관과 위치기반서비스 이용약관은 날짜가 바뀌면 앱이 다시 동의를 받는다.
 */
export const DOCUMENT_VERSIONS: Record<LegalDocumentId, string> = { terms: '2027-01-01', privacy: '2027-01-01', location: '2027-01-01' };

export const APP_NAME = 'Reading';
export const MIN_AGE = 14;

/** 아직 정하지 않은 자리는 빈칸으로 두지 않고 무엇이 빠졌는지 보여준다. */
function fillBlanks(operator: Operator): Record<keyof Operator, string> {
  const fill = (key: keyof Operator) => operator[key]?.trim() || `[${OPERATOR_LABELS[key]}]`;
  return { name: fill('name'), email: fill('email'), address: fill('address'), phone: fill('phone'), serverRegion: fill('serverRegion'), mailProvider: fill('mailProvider') };
}

export function buildDocuments(operator: Operator): Record<LegalDocumentId, LegalDocument> {
  const context = { appName: APP_NAME, minAge: MIN_AGE, operator: fillBlanks(operator) };
  return {
    terms: { title: '이용약관', version: DOCUMENT_VERSIONS.terms, sections: termsOfUse(context) },
    privacy: { title: '개인정보 처리방침', version: DOCUMENT_VERSIONS.privacy, sections: privacyPolicy(context) },
    location: { title: '위치기반서비스 이용약관', version: DOCUMENT_VERSIONS.location, sections: locationTerms(context) },
  };
}

export const DOCUMENTS = buildDocuments(OPERATOR);

export function formatVersion(version: string): string {
  const [year, month, day] = version.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
}
