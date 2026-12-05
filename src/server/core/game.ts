// Store-agnostic game backend. redis-store.ts plugs in Devvit Redis;
// tests plug in an in-memory store (memstore.ts).
import {
  GROUP_COUNT,
  LAUNCH_DAY,
  MAX_MISTAKES,
  allItems,
  daysBetween,
  dayKey,
  judgeGuess,
  nextDay,
  prevDay,
  sameSet,
  seededShuffle,
  shareText,
  validateGroups,
  type Group,
  type GuessResult,
  type Progress,
  type Puzzle,
  type Status,
} from '../../shared/engine.js';
import { SEED_PUZZLES } from '../../shared/puzzles.js';
import type {
  BoardRow,
  DayStats,
  GuessResponse,
  InitResponse,
  PeekResponse,
  RevealedGroup,
  SubmissionView,
} from '../../shared/api.js';

export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  incrBy(key: string, n: number): Promise<number>;
  zAdd(key: string, member: string, score: number): Promise<void>;
  zIncrBy(key: string, member: string, n: number): Promise<number>;
  zRem(key: string, member: string): Promise<void>;
  /** Members sorted by score; desc=true for highest first. */
  zRange(key: string, count: number, desc: boolean): Promise<{ member: string; score: number }[]>;
  zRank(key: string, member: string): Promise<number | undefined>;
};

export type Streak = { count: number; last: string };
export type Submission = {
  id: string;
  author: string;
  createdAt: number;
  groups: Group[];
};

export type ErrorStatus = 400 | 401 | 404 | 409 | 429;

export class GameError extends Error {
  readonly status: ErrorStatus;
  constructor(status: ErrorStatus, message: string) {
    super(message);
    this.status = status;
  }
}

const VOTE_WINDOW_MAX = 25;

export function createCore(store: Store, now: () => number = Date.now) {
  const today = () => dayKey(now());
  const J = <T>(s: string | undefined): T | undefined => (s ? (JSON.parse(s) as T) : undefined);

  const emptyStats = (): DayStats => ({ plays: 0, solved: 0, byMistakes: new Array(MAX_MISTAKES).fill(0) });

  async function getStats(day: string): Promise<DayStats> {
    return J<DayStats>(await store.get(`stats:${day}`)) ?? emptyStats();
  }

  async function seedFor(day: string): Promise<Puzzle> {
    const n = SEED_PUZZLES.length;
    const idx = ((daysBetween(LAUNCH_DAY, day) % n) + n) % n;
    return { day, groups: SEED_PUZZLES[idx]!.groups };
  }

  /** Picks the day's puzzle: the community winner if there is one, otherwise a seed. */
  async function ensurePuzzle(day: string): Promise<Puzzle> {
    const existing = J<Puzzle>(await store.get(`puzzle:${day}`));
    if (existing) return existing;
    let puzzle: Puzzle | undefined;
    const top = await store.zRange('subs:open', VOTE_WINDOW_MAX, true);
    const cands: { sub: Submission; votes: number }[] = [];
    for (const { member, score } of top) {
      const sub = J<Submission>(await store.get(`sub:${member}`));
      if (sub) cands.push({ sub, votes: score });
    }
    cands.sort((a, b) => b.votes - a.votes || a.sub.createdAt - b.sub.createdAt);
    const winner = cands[0];
    if (winner) {
      puzzle = { day, groups: winner.sub.groups, author: winner.sub.author };
      await store.zRem('subs:open', winner.sub.id);
      await store.set(`weaver:${day}`, winner.sub.author);
    } else {
      puzzle = await seedFor(day);
    }
    // Another request may have raced us; first writer wins.
    const raced = J<Puzzle>(await store.get(`puzzle:${day}`));
    if (raced) return raced;
    await store.set(`puzzle:${day}`, JSON.stringify(puzzle));
    return puzzle;
  }

  const reveal = (p: Puzzle, indices: number[]): RevealedGroup[] =>
    indices.map((i) => ({ index: i, thread: p.groups[i]!.thread, items: p.groups[i]!.items }));

  const finished = (st: Status) => st !== 'playing';

  async function loadProgress(user: string, day: string): Promise<Progress> {
    const key = `progress:${day}:${user}`;
    const p = J<Progress>(await store.get(key));
    if (p) return p;
    const fresh: Progress = { found: [], mistakes: 0, guesses: [], seen: [], status: 'playing', startedAt: now() };
    await store.set(key, JSON.stringify(fresh));
    return fresh;
  }

  async function saveProgress(user: string, day: string, p: Progress) {
    await store.set(`progress:${day}:${user}`, JSON.stringify(p));
  }

  const secondsOf = (p: Progress) =>
    p.endedAt ? Math.max(1, Math.min(3599, Math.round((p.endedAt - p.startedAt) / 1000))) : undefined;

  async function streakOf(user: string, day: string): Promise<number> {
    const s = J<Streak>(await store.get(`streak:${user}`));
    if (!s) return 0;
    // A streak survives until the end of the day after the last win.
    return s.last === day || s.last === prevDay(day) ? s.count : 0;
  }

  async function rankOf(user: string, day: string): Promise<number | undefined> {
    const r = await store.zRank(`board:${day}`, user);
    return r === undefined ? undefined : r + 1;
  }

  async function finish(user: string, day: string, p: Progress): Promise<void> {
    p.endedAt = now();
    const stats = await getStats(day);
    stats.plays += 1;
    if (p.status === 'won') {
      stats.solved += 1;
      stats.byMistakes[Math.min(p.mistakes, MAX_MISTAKES - 1)]! += 1;
      const prior = J<Streak>(await store.get(`streak:${user}`));
      const count = prior && prior.last === prevDay(day) ? prior.count + 1 : prior?.last === day ? prior.count : 1;
      await store.set(`streak:${user}`, JSON.stringify({ count, last: day } satisfies Streak));
      const sec = secondsOf(p)!;
      await store.zAdd(`board:${day}`, user, p.mistakes * 1_000_000 + sec);
    } else {
      await store.set(`streak:${user}`, JSON.stringify({ count: 0, last: day } satisfies Streak));
    }
    await store.set(`stats:${day}`, JSON.stringify(stats));
  }

  return {
    today,
    ensurePuzzle,

    async init(user: string, day = today()): Promise<InitResponse> {
      const puzzle = await ensurePuzzle(day);
      const p = await loadProgress(user, day);
      const remaining = allItems(puzzle).filter((it) => {
        const gi = puzzle.groups.findIndex((gg) => gg.items.includes(it));
        return !p.found.includes(gi);
      });
      const lostAll = p.status === 'lost' ? reveal(puzzle, [0, 1, 2, 3].filter((i) => !p.found.includes(i))) : [];
      return {
        day,
        user,
        author: puzzle.author,
        tiles: seededShuffle(remaining, `${day}:tiles`),
        solved: [...reveal(puzzle, p.found), ...lostAll],
        mistakes: p.mistakes,
        maxMistakes: MAX_MISTAKES,
        status: p.status,
        guesses: p.guesses,
        streak: await streakOf(user, day),
        stats: await getStats(day),
        seconds: secondsOf(p),
        rank: p.status === 'won' ? await rankOf(user, day) : undefined,
      };
    },

    /** Lightweight view for the inline splash: never starts the player's timer. */
    async peek(user: string, day = today()): Promise<PeekResponse> {
      const puzzle = await ensurePuzzle(day);
      const p = J<Progress>(await store.get(`progress:${day}:${user}`));
      const status: 'new' | Status = p ? p.status : 'new';
      return {
        day,
        user,
        streak: await streakOf(user, day),
        stats: await getStats(day),
        status,
        author: puzzle.author,
      };
    },

    async guess(user: string, picked: string[], day = today()): Promise<GuessResponse> {
      const puzzle = await ensurePuzzle(day);
      const p = await loadProgress(user, day);
      const base = async (result: GuessResult['kind'], extra: Partial<GuessResponse> = {}): Promise<GuessResponse> => ({
        result,
        solved: reveal(puzzle, p.found),
        mistakes: p.mistakes,
        status: p.status,
        guesses: p.guesses,
        streak: await streakOf(user, day),
        stats: await getStats(day),
        seconds: secondsOf(p),
        ...extra,
      });
      if (finished(p.status)) return base('invalid', { reason: 'Today’s puzzle is already finished.' });
      if (!Array.isArray(picked) || picked.some((x) => typeof x !== 'string')) {
        throw new GameError(400, 'Bad request');
      }
      const key = [...picked].sort().join('|');
      if (p.seen.includes(key)) return base('invalid', { reason: 'Already guessed.', repeat: true });
      const res = judgeGuess(puzzle, picked, p.found);
      if (res.kind === 'invalid') return base('invalid', { reason: res.reason });

      p.seen.push(key);
      p.guesses.push(picked.map((it) => puzzle.groups.findIndex((gg) => gg.items.includes(it))));

      if (res.kind === 'correct') {
        p.found.push(res.group);
        if (p.found.length === GROUP_COUNT) {
          p.status = 'won';
          await finish(user, day, p);
        }
      } else {
        p.mistakes += 1;
        if (p.mistakes >= MAX_MISTAKES) {
          p.status = 'lost';
          await finish(user, day, p);
        }
      }
      await saveProgress(user, day, p);

      const out = await base(res.kind);
      if (p.status === 'lost') {
        out.solved = [...out.solved, ...reveal(puzzle, [0, 1, 2, 3].filter((i) => !p.found.includes(i)))];
      }
      if (p.status === 'won') out.rank = await rankOf(user, day);
      return out;
    },

    async shareText(user: string, day = today()): Promise<string> {
      const p = await loadProgress(user, day);
      if (!finished(p.status)) throw new GameError(400, 'Finish today’s puzzle first.');
      return shareText({
        day,
        guesses: p.guesses,
        status: p.status,
        mistakes: p.mistakes,
        seconds: secondsOf(p),
        streak: await streakOf(user, day),
      });
    },

    async leaderboard(day = today()): Promise<BoardRow[]> {
      const rows = await store.zRange(`board:${day}`, 20, false);
      return rows.map((r, i) => ({
        rank: i + 1,
        user: r.member,
        mistakes: Math.floor(r.score / 1_000_000),
        seconds: r.score % 1_000_000,
      }));
    },

    async submitPuzzle(user: string, rawGroups: unknown): Promise<{ id: string }> {
      const day = today();
      if (await store.get(`submitted:${day}:${user}`)) {
        throw new GameError(429, 'You can weave one puzzle per day. Come back tomorrow!');
      }
      const v = validateGroups(rawGroups);
      if (!v.ok) throw new GameError(400, v.error);
      const id = `${String(now()).padStart(13, '0')}-${Math.random().toString(36).slice(2, 7)}`;
      const sub: Submission = { id, author: user, createdAt: now(), groups: v.groups };
      await store.set(`sub:${id}`, JSON.stringify(sub));
      await store.zAdd('subs:open', id, 0);
      await store.set(`submitted:${day}:${user}`, id);
      return { id };
    },

    async listSubmissions(user: string): Promise<SubmissionView[]> {
      const top = await store.zRange('subs:open', VOTE_WINDOW_MAX, true);
      const out: SubmissionView[] = [];
      for (const { member, score } of top) {
        const sub = J<Submission>(await store.get(`sub:${member}`));
        if (!sub) continue;
        out.push({
          id: sub.id,
          author: sub.author,
          votes: score,
          tiles: seededShuffle(allItems({ day: '', groups: sub.groups }), sub.id),
          mine: sub.author === user,
          voted: !!(await store.get(`voted:${sub.id}:${user}`)),
        });
      }
      out.sort((a, b) => b.votes - a.votes);
      return out;
    },

    async vote(user: string, id: string): Promise<{ votes: number }> {
      const sub = J<Submission>(await store.get(`sub:${id}`));
      if (!sub) throw new GameError(404, 'That puzzle is no longer open for voting.');
      if (sub.author === user) throw new GameError(400, 'You can’t vote for your own puzzle.');
      if (await store.get(`voted:${id}:${user}`)) throw new GameError(409, 'You already voted for this one.');
      await store.set(`voted:${id}:${user}`, '1');
      return { votes: await store.zIncrBy('subs:open', id, 1) };
    },

    /** True the first time it's called for a day; used so install + scheduler don't double-post. */
    async markPosted(day = today()): Promise<boolean> {
      if (await store.get(`posted:${day}`)) return false;
      await store.set(`posted:${day}`, '1');
      return true;
    },

    /** Called by the daily scheduler: lock in tomorrow's puzzle and report who wove it. */
    async rollover(): Promise<{ day: string; author?: string | undefined }> {
      const day = today();
      const p = await ensurePuzzle(day);
      return { day, author: p.author };
    },

    nextDay,
    sameSet,
  };
}

export type Core = ReturnType<typeof createCore>;
