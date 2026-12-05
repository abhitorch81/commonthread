import type {
  BoardRow,
  ErrorResponse,
  GuessResponse,
  InitResponse,
  PeekResponse,
  ShareResponse,
  SubmissionView,
  SubmitRequest,
} from '../shared/api.js';

export type { GuessResponse, InitResponse, SubmissionView };

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? { method: 'GET' }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        };
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError('Can’t reach Reddit right now. Check your connection and try again.', 0);
  }
  if (!res.ok) {
    let message = `Something went wrong (${res.status}).`;
    try {
      const body: Partial<ErrorResponse> = await res.json();
      if (typeof body.error === 'string') message = body.error;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status);
  }
  const data: T = await res.json();
  return data;
}

export const api = {
  peek: () => call<PeekResponse>('/api/peek'),
  init: () => call<InitResponse>('/api/init'),
  guess: (items: string[]) => call<GuessResponse>('/api/guess', { items }),
  share: () => call<ShareResponse>('/api/share', {}),
  board: () => call<{ day: string; rows: BoardRow[] }>('/api/leaderboard'),
  submissions: () => call<{ items: SubmissionView[] }>('/api/submissions'),
  vote: (id: string) => call<{ votes: number }>('/api/vote', { id }),
  submit: (groups: SubmitRequest['groups']) => call<{ id: string }>('/api/submit', { groups }),
};
