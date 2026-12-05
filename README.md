# 🧵 Common Thread

**A daily grouping puzzle for Reddit, woven by the community.**

Every day there are 16 tiles hiding four groups of four. Each group shares one *common thread*: a category, a pun, a hidden word. Find them all before you run out of mistakes. Tomorrow's puzzle isn't written by us. **It's written and voted in by redditors.**

## How to play

1. Open today's post and tap **Play**.
2. Tap four tiles you think belong together, then **Submit**.
3. **Correct:** the group locks in with its colour and name. **One away:** three of your four were right (it still costs a mistake). **Wrong:** shake and a mistake.
4. You have **4 mistakes**. Solve all four groups to win.
5. Colours show difficulty: 🟨 Amber (easiest) → 🟩 Moss → 🟦 Sky → 🟪 Orchid (trickiest).

When you finish, share your emoji grid straight to the post's comments, with no spoilers:

```
🧵 Common Thread 2026-12-01
Solved with 1 mistake in 1:42
🔥 5-day streak

🟨🟨🟨🟩
🟨🟨🟨🟨
🟩🟩🟩🟩
🟦🟦🟦🟦
🟪🟪🟪🟪
```

## Why it's Reddit-native

- **Community-authored daily content.** The **Weave** tab lets anyone submit a puzzle (one per day). Everyone votes. The most-voted puzzle goes live at midnight UTC, credited in the post title and title bar, and its author earns the **🧵 Thread Weaver** user flair. If no one submits, one of 14 hand-written seed puzzles runs, so the game never goes dark.
- **Streaks with flair.** Win on consecutive days to build a 🔥 streak, shown on your user flair in the subreddit.
- **Comments as the social layer.** Share your result as a comment, so people compare grids in the thread.
- **Daily leaderboard.** Ranked by fewest mistakes, then fastest time, on the **Board** tab, with a live "how everyone did" distribution.
- **A new post every day.** A scheduled job creates the day's interactive post automatically.

## Design notes

- **No cheating.** The server holds the answers. The client only receives tiles and never the groups; every guess is validated server-side, and unsolved groups are revealed only after a win or loss.
- **Fair daily ranking.** Everyone gets the same puzzle and the same starting tile order each UTC day; the timer is server-side.
- **Polished and accessible.** Mobile-first layout, light and dark themes, reduced-motion support, keyboard focus states, FLIP tile animations, auto-fitting tile text.
- **Safe community content.** Submissions are validated for length, uniqueness and allowed characters; all user text is rendered as plain text (never as HTML).

## Tech

- **Devvit Web** (interactive posts): an inline splash screen plus an expanded game view
- Vanilla **TypeScript** client with no UI framework, so it's tiny and fast to load
- **Hono** server on Devvit's Node runtime, with state in **Redis** (progress, streaks, leaderboard sorted sets, submissions and votes)
- A **scheduler** task creates each day's post at 00:00 UTC
- Game rules live in a pure, store-agnostic core (`src/server/core/game.ts`) with a unit test suite

```
src/
  shared/engine.ts        rules, validation, seeded shuffle, share text (pure)
  shared/puzzles.ts       14 hand-written seed puzzles
  shared/api.ts           request/response types shared by client and server
  server/core/game.ts     game backend over an abstract Store
  server/core/redis-store.ts, memstore.ts   Redis (prod) and in-memory (tests) stores
  server/core/reddit.ts   flair + comment helpers (best-effort)
  server/core/post.ts     creates the daily interactive post
  server/routes/          api, menu, triggers, scheduler (Hono)
  client/                 splash + game UI (vanilla TS/CSS)
```

## Develop

```bash
npm install
npm run test:types      # tsc --build
npm run test:unit       # game rules, streaks, voting, rollover
npm run dev             # devvit playtest on your test subreddit
npm run deploy          # type-check + lint + devvit upload
```

## What was built during the hackathon

Everything: this is a new project created for Reddit's Game of the Day 2026 hackathon.
