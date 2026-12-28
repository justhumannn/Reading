import type { Operator } from './operator.ts';

/** 문서를 쓸 때 끼워 넣는 값. */
export type LegalContext = { appName: string; minAge: number; operator: Record<keyof Operator, string> };
