import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCore, GameError } from './game.js';
import { createMemStore } from './memstore.js';
import { SEED_PUZZLES } from '../../shared/puzzles.js';
import {
  judgeGuess,
  seededShuffle,
  validateGroups,
  shareText,
  LAUNCH_DAY,
  nextDay,
  type Puzzle,
} from '../../shared/engine.js';

const DAY0 = Date.parse(`${LAUNCH_DAY}T12:00:00Z`);
const DAY_MS = 86400000;

test('seed puzzles are all valid and self-consistent', () => {
  assert.ok(SEED_PUZZLES.length >= 14);
  for (const [i, s] of SEED_PUZZLES.entries()) {
    const v = validateGroups(s.groups);
    assert.ok(v.ok, `seed ${i}: ${v.ok ? '' : v.error}`);
    const items = s.groups.flatMap((g) => g.items);
    assert.equal(new Set(items).size, 16, `seed ${i} has duplicate tiles`);
    // Every seed must be solvable only one way: groups are disjoint by construction.
    const p: Puzzle = { day: 'x', groups: s.groups };
    for (const [gi, g] of s.groups.entries()) {
      assert.deepEqual(judgeGuess(p, g.items, []), { kind: 'correct', group: gi });
    }
  }
});

test('judgeGuess: one-away, wrong, invalid', () => {
  const p: Puzzle = { day: 'x', groups: SEED_PUZZLES[0]!.groups };
  const [a, b] = [p.groups[0]!.items, p.groups[1]!.items];
  assert.deepEqual(judgeGuess(p, [a[0]!, a[1]!, a[2]!, b[0]!], []), { kind: 'one-away' });
  assert.deepEqual(judgeGuess(p, [a[0]!, a[1]!, b[0]!, b[1]!], []), { kind: 'wrong' });
  assert.equal(judgeGuess(p, [a[0]!, a[0]!, a[1]!, a[2]!], []).kind, 'invalid');
  assert.equal(judgeGuess(p, a, [0]).kind, 'invalid');
});

test('seededShuffle is deterministic and a permutation', () => {
  const a = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], 'seed');
  const b = seededShuffle([1, 2, 3, 4, 5, 6, 7, 8], 'seed');
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('validateGroups rejects bad community submissions', () => {
  const ok = SEED_PUZZLES[0]!.groups;
  assert.ok(validateGroups(ok).ok);
  assert.equal(validateGroups(ok.slice(0, 3)).ok, false);
  const dup = JSON.parse(JSON.stringify(ok));
  dup[1].items[0] = dup[0].items[0];
  assert.equal(validateGroups(dup).ok, false);
  const long = JSON.parse(JSON.stringify(ok));
  long[0].items[0] = 'A'.repeat(40);
  assert.equal(validateGroups(long).ok, false);
  const html = JSON.parse(JSON.stringify(ok));
  html[0].items[0] = '<script>';
  assert.equal(validateGroups(html).ok, false);
});

async function playPerfect(core: ReturnType<typeof createCore>, user: string, day?: string) {
  const init = await core.init(user, day);
  assert.equal(init.tiles.length, 16);
  // Derive groups via the seed (same day => same puzzle) by solving through server answers.
  const puzzle = await core.ensurePuzzle(init.day);
  let last;
  for (const g of puzzle.groups) last = await core.guess(user, g.items, init.day);
  return last!;
}

test('full win flow, streak, leaderboard, stats, share text', async () => {
  let t = DAY0;
  const core = createCore(createMemStore(), () => t);
  const r = await playPerfect(core, 'alice');
  assert.equal(r.status, 'won');
  assert.equal(r.mistakes, 0);
  assert.equal(r.streak, 1);
  assert.equal(r.rank, 1);
  assert.equal(r.stats.solved, 1);

  const share = await core.shareText('alice');
  assert.match(share, /Solved with 0 mistakes/);
  assert.match(share, /🟨🟨🟨🟨/);

  // Next day: streak continues.
  t += DAY_MS;
  const r2 = await playPerfect(core, 'alice');
  assert.equal(r2.streak, 2);
  // Skip a day: streak resets on display.
  t += 2 * DAY_MS;
  const init = await core.init('alice');
  assert.equal(init.streak, 0);

  const board = await core.leaderboard();
  assert.deepEqual(board, []); // today's board is empty until someone wins today
});

test('losing after four mistakes reveals all groups and resets streak', async () => {
  const core = createCore(createMemStore(), () => DAY0);
  const puzzle = await core.ensurePuzzle(core.today());
  const bad = [
    [puzzle.groups[0]!.items[0]!, puzzle.groups[0]!.items[1]!, puzzle.groups[1]!.items[0]!, puzzle.groups[1]!.items[1]!],
    [puzzle.groups[0]!.items[2]!, puzzle.groups[0]!.items[3]!, puzzle.groups[1]!.items[2]!, puzzle.groups[1]!.items[3]!],
    [puzzle.groups[2]!.items[0]!, puzzle.groups[2]!.items[1]!, puzzle.groups[3]!.items[0]!, puzzle.groups[3]!.items[1]!],
    [puzzle.groups[2]!.items[2]!, puzzle.groups[2]!.items[3]!, puzzle.groups[3]!.items[2]!, puzzle.groups[3]!.items[3]!],
  ];
  let r;
  for (const b of bad) r = await core.guess('bob', b);
  assert.equal(r!.status, 'lost');
  assert.equal(r!.mistakes, 4);
  assert.equal(r!.solved.length, 4);
  assert.equal(r!.streak, 0);
  const again = await core.guess('bob', puzzle.groups[0]!.items);
  assert.equal(again.result, 'invalid');
});

test('one-away costs a mistake; repeats are free', async () => {
  const core = createCore(createMemStore(), () => DAY0);
  const p = await core.ensurePuzzle(core.today());
  const g0 = p.groups[0]!.items;
  const guess = [g0[0]!, g0[1]!, g0[2]!, p.groups[1]!.items[0]!];
  const a = await core.guess('cy', guess);
  assert.equal(a.result, 'one-away');
  assert.equal(a.mistakes, 1);
  const b = await core.guess('cy', guess);
  assert.equal(b.result, 'invalid');
  assert.equal(b.repeat, true);
  assert.equal(b.mistakes, 1);
});

test('server never leaks unsolved answers in init', async () => {
  const core = createCore(createMemStore(), () => DAY0);
  const init = await core.init('dana');
  assert.equal(init.solved.length, 0);
  assert.equal(JSON.stringify(init).includes('Pasta shapes'), false);
  assert.equal(JSON.stringify(init).includes('Greek letters'), false);
});

test('community submissions: submit, vote, win tomorrow, rate limit', async () => {
  let t = DAY0;
  const core = createCore(createMemStore(), () => t);
  const groups = [
    { thread: 'Fruit', items: ['kiwi', 'fig', 'lime', 'plum'] },
    { thread: 'Tools', items: ['saw', 'drill', 'lathe', 'vice'] },
    { thread: 'Colours', items: ['red', 'blue', 'pink', 'gold'] },
    { thread: 'Dances', items: ['jive', 'polka', 'reel', 'twist'] },
  ];
  const { id } = await core.submitPuzzle('weaver1', groups);
  await assert.rejects(() => core.submitPuzzle('weaver1', groups), (e: unknown) => e instanceof GameError && e.status === 429);
  await assert.rejects(() => core.vote('weaver1', id), (e: unknown) => e instanceof GameError && e.status === 400);
  assert.equal((await core.vote('v1', id)).votes, 1);
  await assert.rejects(() => core.vote('v1', id), (e: unknown) => e instanceof GameError && e.status === 409);
  const list = await core.listSubmissions('v1');
  assert.equal(list.length, 1);
  assert.equal(list[0]!.voted, true);
  assert.equal(list[0]!.tiles.length, 16);

  // Tomorrow's puzzle is picked from the winning submission.
  t += DAY_MS;
  const tomorrow = await core.rollover();
  assert.equal(tomorrow.author, 'weaver1');
  const init = await core.init('someone');
  assert.equal(init.author, 'weaver1');
  assert.ok(init.tiles.includes('KIWI'));
  assert.equal((await core.listSubmissions('v1')).length, 0);
  // Day after falls back to a seed.
  t += DAY_MS;
  assert.equal((await core.rollover()).author, undefined);
});

test('shareText formatting', () => {
  const s = shareText({ day: '2026-11-27', guesses: [[0, 0, 1, 1], [0, 0, 0, 0]], status: 'won', mistakes: 1, seconds: 75, streak: 3 });
  assert.match(s, /Solved with 1 mistake in 1:15/);
  assert.match(s, /3-day streak/);
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
});
