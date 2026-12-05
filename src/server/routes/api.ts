import { Hono } from 'hono';
import type { Context } from 'hono';
import { reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  GuessRequest,
  ShareResponse,
  SubmitRequest,
  VoteRequest,
} from '../../shared/api';
import { GameError } from '../core/game';
import { game } from '../core/instance';
import { commentAsUser, rewardStreak } from '../core/reddit';

export const api = new Hono();

const whoAmI = async (): Promise<string> => {
  const name = await reddit.getCurrentUsername();
  if (!name) throw new GameError(401, 'Log in to Reddit to play.');
  return name;
};

/** Runs a handler and maps GameError to a clean JSON error response. */
const respond = async <T>(c: Context, run: () => Promise<T>) => {
  try {
    return c.json(await run());
  } catch (error) {
    if (error instanceof GameError) {
      return c.json<ErrorResponse>({ error: error.message }, error.status);
    }
    console.error(`API error on ${c.req.path}: ${error}`);
    return c.json<ErrorResponse>(
      { error: 'Something went wrong. Please try again.' },
      500
    );
  }
};

api.get('/peek', (c) => respond(c, async () => game.peek(await whoAmI())));

api.get('/init', (c) => respond(c, async () => game.init(await whoAmI())));

api.get('/leaderboard', (c) =>
  respond(c, async () => ({ day: game.today(), rows: await game.leaderboard() }))
);

api.get('/submissions', (c) =>
  respond(c, async () => ({ items: await game.listSubmissions(await whoAmI()) }))
);

api.post('/guess', (c) =>
  respond(c, async () => {
    const user = await whoAmI();
    const body = await c.req.json<GuessRequest>();
    const result = await game.guess(user, body.items);
    if (result.status === 'won') await rewardStreak(user, result.streak);
    return result;
  })
);

api.post('/vote', (c) =>
  respond(c, async () => {
    const body = await c.req.json<VoteRequest>();
    return game.vote(await whoAmI(), String(body.id));
  })
);

api.post('/submit', (c) =>
  respond(c, async () => {
    const body = await c.req.json<SubmitRequest>();
    return game.submitPuzzle(await whoAmI(), body.groups);
  })
);

api.post('/share', (c) =>
  respond(c, async (): Promise<ShareResponse> => {
    const text = await game.shareText(await whoAmI());
    return { text, commented: await commentAsUser(text) };
  })
);
