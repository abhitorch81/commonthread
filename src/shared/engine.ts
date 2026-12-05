// Pure, framework-free game logic shared by client, server and tests.

export const GROUP_COUNT = 4;
export const GROUP_SIZE = 4;
export const MAX_MISTAKES = 4;
export const LAUNCH_DAY = '2026-11-27';

export const COLOR_NAMES = ['Amber', 'Moss', 'Sky', 'Orchid'] as const;
export const COLOR_EMOJI = ['🟨', '🟩', '🟦', '🟪'] as const;

export type Group = { thread: string; items: string[] };
export type Puzzle = { day: string; groups: Group[]; author?: string | undefined };

export type GuessResult =
  | { kind: 'correct'; group: number }
  | { kind: 'one-away' }
  | { kind: 'wrong' }
  | { kind: 'invalid'; reason: string };

export type Status = 'playing' | 'won' | 'lost';

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(arr: readonly T[], seed: string): T[] {
  const rand = mulberry32(hashStr(seed));
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** UTC calendar day as YYYY-MM-DD. */
export function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function dayToMs(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

export function prevDay(day: string): string {
  return dayKey(dayToMs(day) - 86400000);
}

export function nextDay(day: string): string {
  return dayKey(dayToMs(day) + 86400000);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((dayToMs(b) - dayToMs(a)) / 86400000);
}

export function normItem(s: string): string {
  return s.replace(/\s+/g, ' ').trim().toUpperCase();
}

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

const MAX_ITEM_LEN = 14;
const MAX_THREAD_LEN = 40;

export function validateGroups(
  raw: unknown
): { ok: true; groups: Group[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length !== GROUP_COUNT) {
    return { ok: false, error: `A puzzle needs exactly ${GROUP_COUNT} groups.` };
  }
  const seen = new Set<string>();
  const groups: Group[] = [];
  for (let g = 0; g < raw.length; g++) {
    const rg = raw[g] as { thread?: unknown; items?: unknown } | null;
    const thread = typeof rg?.thread === 'string' ? rg.thread.replace(/\s+/g, ' ').trim() : '';
    if (thread.length < 3 || thread.length > MAX_THREAD_LEN) {
      return { ok: false, error: `Group ${g + 1}: the thread name must be 3-${MAX_THREAD_LEN} characters.` };
    }
    if (!Array.isArray(rg?.items) || rg.items.length !== GROUP_SIZE) {
      return { ok: false, error: `Group ${g + 1} needs exactly ${GROUP_SIZE} items.` };
    }
    const items: string[] = [];
    for (const it of rg.items) {
      if (typeof it !== 'string') return { ok: false, error: `Group ${g + 1}: invalid item.` };
      const n = normItem(it);
      if (n.length < 1 || n.length > MAX_ITEM_LEN) {
        return { ok: false, error: `Group ${g + 1}: items must be 1-${MAX_ITEM_LEN} characters.` };
      }
      if (!/^[\p{L}\p{N}][\p{L}\p{N} '&.\-!?]*$/u.test(n)) {
        return { ok: false, error: `Group ${g + 1}: "${n}" has unsupported characters.` };
      }
      if (seen.has(n)) return { ok: false, error: `"${n}" appears more than once.` };
      seen.add(n);
      items.push(n);
    }
    groups.push({ thread, items });
  }
  return { ok: true, groups };
}

export function allItems(p: Puzzle): string[] {
  return p.groups.flatMap((g) => g.items);
}

export function groupOf(p: Puzzle, item: string): number {
  return p.groups.findIndex((g) => g.items.includes(item));
}

export function judgeGuess(p: Puzzle, picked: readonly string[], solved: readonly number[]): GuessResult {
  if (picked.length !== GROUP_SIZE || new Set(picked).size !== GROUP_SIZE) {
    return { kind: 'invalid', reason: 'Pick four different tiles.' };
  }
  const counts = new Array<number>(GROUP_COUNT).fill(0);
  for (const it of picked) {
    const g = groupOf(p, it);
    if (g < 0) return { kind: 'invalid', reason: 'Unknown tile.' };
    if (solved.includes(g)) return { kind: 'invalid', reason: 'That group is already solved.' };
    counts[g]!++;
  }
  const best = Math.max(...counts);
  if (best === GROUP_SIZE) return { kind: 'correct', group: counts.indexOf(best) };
  if (best === GROUP_SIZE - 1) return { kind: 'one-away' };
  return { kind: 'wrong' };
}

export type Progress = {
  found: number[];
  mistakes: number;
  /** Each guess as the group index of each tile picked (for the share grid). */
  guesses: number[][];
  /** Raw guesses as sorted tile lists, to reject repeats without penalty. */
  seen: string[];
  status: Status;
  startedAt: number;
  endedAt?: number;
};

export function shareText(opts: {
  day: string;
  guesses: number[][];
  status: Status;
  mistakes: number;
  seconds?: number | undefined;
  streak?: number | undefined;
}): string {
  const rows = opts.guesses.map((g) => g.map((i) => COLOR_EMOJI[i] ?? '⬜').join('')).join('\n');
  const head = `🧵 Common Thread ${opts.day}`;
  const result =
    opts.status === 'won'
      ? `Solved with ${opts.mistakes} mistake${opts.mistakes === 1 ? '' : 's'}${
          opts.seconds !== undefined ? ` in ${formatTime(opts.seconds)}` : ''
        }`
      : 'Unravelled today';
  const streak = opts.streak && opts.streak > 1 ? `\n🔥 ${opts.streak}-day streak` : '';
  return `${head}\n${result}${streak}\n\n${rows}`;
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
