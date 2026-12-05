import { Hono } from 'hono';
import { game } from '../core/instance';
import { createDailyPost } from '../core/post';

export const scheduler = new Hono();

// Fires at 00:00 UTC (see devvit.json). Creates the day's post once, even if the
// app-install trigger or a moderator already did.
scheduler.post('/daily-post', async (c) => {
  try {
    if (!(await game.markPosted())) {
      return c.json({ status: 'skipped', message: 'Already posted today' }, 200);
    }
    const post = await createDailyPost();
    return c.json({ status: 'ok', message: `Created post ${post.id}` }, 200);
  } catch (error) {
    console.error(`Daily post failed: ${error}`);
    return c.json({ status: 'error', message: 'Failed to create daily post' }, 500);
  }
});
