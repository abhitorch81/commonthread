import { context, reddit } from '@devvit/web/server';

// Reddit-native extras. Every call is best-effort: a failure here (flair disabled,
// permission not granted) must never break gameplay.

export const setFlair = async (username: string, text: string): Promise<void> => {
  const { subredditName } = context;
  if (!subredditName) return;
  try {
    await reddit.setUserFlair({ subredditName, username, text });
  } catch (error) {
    console.warn(`setUserFlair failed for ${username}: ${error}`);
  }
};

export const rewardStreak = async (username: string, streak: number): Promise<void> => {
  if (streak < 2) return;
  await setFlair(username, `🔥 ${streak}-day thread streak`);
};

export const crownWeaver = async (username: string): Promise<void> => {
  await setFlair(username, '🧵 Thread Weaver');
};

/** Posts the player's spoiler-free result grid as a comment from their own account. */
export const commentAsUser = async (text: string): Promise<boolean> => {
  const { postId } = context;
  if (!postId) return false;
  try {
    await reddit.submitComment({
      id: postId,
      text,
      runAs: 'USER',
     
    });
    return true;
  } catch (error) {
    console.warn(`submitComment as user failed: ${error}`);
    return false;
  }
};
