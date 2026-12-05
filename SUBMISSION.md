# Devpost submission draft: Common Thread

## Project name
Common Thread

## Tagline (≤ 60 chars)
A daily puzzle that Reddit writes for itself.

## Text description (paste into "About the project")

**Common Thread** is a daily grouping puzzle built for Reddit. Each day, 16 tiles hide four groups of four that share a common thread (a category, a pun, a hidden word). Find all four before you run out of mistakes. Colours reveal difficulty, from easy Amber to tricky Orchid, and a "One away…" nudge keeps near-misses exciting.

**The twist: the community writes tomorrow's puzzle.** In the Weave tab, any redditor can build a puzzle in under a minute. The community votes, and the most-voted puzzle goes live at midnight UTC. Its author is credited in the post title and earns the 🧵 *Thread Weaver* flair. That gives the game a never-ending supply of fresh, human, weird, subreddit-flavoured content, and a reason for communities to come back and compete for the crown. If nobody submits, one of 14 hand-written seed puzzles runs, so the game never goes dark.

**Built to feel native and sticky**
- 🔥 Win streaks shown on your subreddit user flair
- 💬 One tap shares a spoiler-free emoji grid as a comment on the day's post
- 🏆 A daily leaderboard (fewest mistakes, then fastest time) and a "how everyone did" chart
- 📅 A scheduled job posts a fresh interactive post every day

**Polish.** Mobile-first, light and dark themes, reduced-motion support, animated tiles, a result sheet with a countdown to the next puzzle, and graceful error handling. Answers live on the server, so there is no cheating and the leaderboard is fair. All community text is validated and rendered as plain text.

**Built with** Devvit Web (interactive posts), vanilla TypeScript, Express, and Redis. The rules engine is a pure, unit-tested core, and the UI is covered by a headless-browser end-to-end test.

## How it was built during the hackathon
New project, started during the Submission Period (Nov 2026).

## Judging criteria mapping
- **Delightful UX:** tile FLIP animations, one-away hint, instant share, result sheet, dark mode
- **Polish:** unit + e2e tests, error states, reduced motion, server-side validation
- **Reddity:** community-authored puzzles, voting, flair, comment-sharing, subreddit identity
- **Daily content:** daily post scheduler, community pipeline plus a 14-puzzle fallback

## Links to provide
- App listing: `https://developers.reddit.com/apps/test1981san` (or your renamed app)
- Test subreddit: `https://reddit.com/r/<your-test-sub>`
- Demo post: `https://reddit.com/r/<your-test-sub>/comments/<id>`
- Repo (optional): `<github url>`
- Demo video (optional, < 60 s): see script below

## 55-second demo video script
| Time | Show | Voiceover/caption |
|---|---|---|
| 0–5 s | Reddit feed → splash | "Common Thread: a new puzzle every day." |
| 5–20 s | Pick tiles, "One away…", then a group locks in with colour | "Find four groups of four." |
| 20–30 s | Win sheet, streak 🔥, share → comment appears in thread | "Share your result, keep your streak." |
| 30–45 s | Weave tab: submit a puzzle, vote on one | "And the community writes tomorrow's puzzle." |
| 45–55 s | Next-day post titled "woven by u/…", flair on the author | "The best puzzle wins. Come back tomorrow." |

Record on a phone for the mobile-first look. The rules require footage on the device it was built for, uploaded to YouTube/Vimeo/Facebook Video/Youku.

## Feedback prize (separate $200 pool)
Fill in the Developer Feedback survey with concrete notes from your first deploy (for example, docs gaps or API confusion hit while wiring Redis, flair or comments). Actionable detail is what's scored.
