import { reddit } from '@devvit/web/server';
import { game } from './instance';
import { crownWeaver } from './reddit';

/** Locks in today's puzzle and creates its interactive post. */
export const createDailyPost = async () => {
  const { day, author } = await game.rollover();
  const title = author
    ? `🧵 Common Thread · ${day} · woven by u/${author}`
    : `🧵 Common Thread · ${day}`;
  const post = await reddit.submitCustomPost({ title });
  if (author) await crownWeaver(author);
  return post;
};
