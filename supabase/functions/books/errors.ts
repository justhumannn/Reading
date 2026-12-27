import type { BookErrorCode } from './contract.ts';

/** message는 서버 기록용이다. 앱에는 code만 보낸다. */
export class BookApiError extends Error {
  readonly code: BookErrorCode;

  constructor(code: BookErrorCode, message: string) {
    super(message);
    this.name = 'BookApiError';
    this.code = code;
  }
}
