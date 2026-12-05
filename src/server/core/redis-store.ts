import { redis } from '@devvit/web/server';
import type { Store } from './game';

/** Devvit Redis implementation of the game's Store. */
export const createRedisStore = (): Store => ({
  async get(key) {
    return (await redis.get(key)) ?? undefined;
  },
  async set(key, value) {
    await redis.set(key, value);
  },
  async incrBy(key, n) {
    return await redis.incrBy(key, n);
  },
  async zAdd(key, member, score) {
    await redis.zAdd(key, { member, score });
  },
  async zIncrBy(key, member, n) {
    return await redis.zIncrBy(key, member, n);
  },
  async zRem(key, member) {
    await redis.zRem(key, [member]);
  },
  async zRange(key, count, desc) {
    const rows = await redis.zRange(key, 0, Math.max(0, count - 1), {
      by: 'rank',
      reverse: desc,
    });
    return rows.map((r) => ({ member: r.member, score: r.score }));
  },
  async zRank(key, member) {
    return (await redis.zRank(key, member)) ?? undefined;
  },
});
