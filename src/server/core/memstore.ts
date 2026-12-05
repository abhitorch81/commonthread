import type { Store } from './game.js';

/** In-memory Store for local dev server and tests. */
export function createMemStore(): Store {
  const kv = new Map<string, string>();
  const z = new Map<string, Map<string, number>>();
  const zset = (k: string) => {
    let s = z.get(k);
    if (!s) z.set(k, (s = new Map()));
    return s;
  };
  const sorted = (k: string, desc: boolean) =>
    [...zset(k).entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => (desc ? b.score - a.score : a.score - b.score) || (a.member < b.member ? -1 : 1));
  return {
    async get(k) {
      return kv.get(k);
    },
    async set(k, v) {
      kv.set(k, v);
    },
    async incrBy(k, n) {
      const v = Number(kv.get(k) ?? 0) + n;
      kv.set(k, String(v));
      return v;
    },
    async zAdd(k, m, s) {
      zset(k).set(m, s);
    },
    async zIncrBy(k, m, n) {
      const v = (zset(k).get(m) ?? 0) + n;
      zset(k).set(m, v);
      return v;
    },
    async zRem(k, m) {
      zset(k).delete(m);
    },
    async zRange(k, count, desc) {
      return sorted(k, desc).slice(0, count);
    },
    async zRank(k, m) {
      const i = sorted(k, false).findIndex((r) => r.member === m);
      return i < 0 ? undefined : i;
    },
  };
}
