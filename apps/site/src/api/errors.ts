import type { ProblemDetails } from './contract.ts';

const ERRORS = {
  'bad-request': {
    status: 400,
    title: 'The request is not valid',
    remedy: 'Correct what `detail` names.',
  },
  'not-found': {
    status: 404,
    title: 'Not found',
    remedy:
      'Check the spelling. For a status, it means only that no identifier or full name matches. Search the titles in downloads/latest/index.json.',
  },
  ambiguous: {
    status: 409,
    title: 'This identifier can mean several problems',
    remedy: 'Pick one from `candidates`, and ask again with its `ref`.',
  },
  'data-changed': {
    status: 409,
    title: 'The data changed since the last page',
    remedy: 'Start the list again, without a cursor.',
  },
  removed: {
    status: 410,
    title: 'This was removed',
    remedy: 'Stop using the ID. It is never given to anything else.',
  },
  'too-many-requests': {
    status: 429,
    title: 'Too many requests',
    remedy: 'Wait 10 seconds. To read everything, use the downloads.',
  },
  'server-error': {
    status: 500,
    title: 'Something went wrong on our side',
    remedy: 'Try again in a minute.',
  },
} as const;
type ErrorCode = keyof typeof ERRORS;

/** For the guide. */
export const ERROR_TABLE = Object.entries(ERRORS).map(([code, { status, title, remedy }]) => ({
  code,
  status,
  title,
  remedy: remedy.replaceAll('`', ''),
}));

/** An answer that is an error, in the form of RFC 9457. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly extra: Partial<ProblemDetails>;

  constructor(code: ErrorCode, detail: string, extra: Partial<ProblemDetails> = {}) {
    super(detail);
    this.code = code;
    this.status = ERRORS[code].status;
    this.extra = extra;
  }

  toResponse(): Response {
    const body: ProblemDetails = {
      type: `https://whatssettled.com/api#error-${this.code}`,
      title: ERRORS[this.code].title,
      status: this.status,
      detail: this.message,
      ...this.extra,
    };
    return Response.json(body, {
      status: this.status,
      headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
    });
  }
}
