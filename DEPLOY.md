# Install & submit: Common Thread

**Deadline: Tuesday, Dec 8, 2026, 6:00 pm PT** (Wed Dec 9, 7:30 am IST). Aim to submit by Dec 7.

This folder is a **drop-in** for your `test1981san` project. It replaces `src/`, `devvit.json`, `package.json` and `README.md`, and leaves everything else of yours (`.gitignore`, `eslint.config.js`, `tools/`, CI, `LICENSE`, …) alone.

## 1. Install it (PowerShell)

Stop the running playtest first (Ctrl+C). Then:

```powershell
cd D:\test1981san

# 1) Copy the zip's contents over the project (choose "replace" when asked),
#    e.g. unzip common-thread-port.zip into D:\test1981san.

# 2) Remove the template's example files that are no longer used:
Remove-Item -Recurse -Force src\client\hooks, src\client\game.tsx, src\client\splash.tsx, src\client\index.css, src\server\routes\forms.ts -ErrorAction SilentlyContinue

# 3) Install (adds `tsx` for the unit tests) and check:
npm install
npm run test:types
npm run test:unit
```

## 2. Play it

```powershell
npm run dev
```

Open `https://www.reddit.com/r/test1981san_dev/?playtest=test1981san`, then use the subreddit's **⋯ menu → "Create today's Common Thread post"** (moderators only). Open the new post and play.

## 3. What was and wasn't verified

| Part | Status |
|---|---|
| Game rules, streaks, leaderboard, community submit/vote/rollover | ✅ 10 unit tests |
| Full UI at phone size, light + dark, win/loss/weave/vote/board | ✅ played end-to-end in headless Chromium, no page errors |
| TypeScript under your scaffold's strict tsconfigs | ✅ clean, **but** `@devvit/web` and `hono` were replaced by hand-written stubs because the build sandbox couldn't install them |
| Hono routes, Redis sorted-set calls, flair, comment-as-user, scheduler, `permissions` in `devvit.json` | ⚠️ **not run against the real packages.** Expect `npm run test:types` or `devvit playtest` to flag a few small things |

The likeliest spots are `redis.zRange/zRank/zRem` in `src/server/core/redis-store.ts`, `reddit.submitComment` (the `userGeneratedContent` option) in `src/server/core/reddit.ts`, the `permissions` block in `devvit.json`, and Hono's `c.json` typing in `src/server/routes/api.ts`. Paste any error output to me and I'll fix it.

If `npm run deploy` fails on the **lint** step, paste that output too (lint wasn't run in the sandbox). `npx devvit upload` skips lint if you need to move fast.

## 4. Test checklist (before submitting)

- [ ] Splash shows; **Play** opens the game full-screen
- [ ] Solve a puzzle; **Share result** posts a comment (if that permission isn't granted it falls back to copy)
- [ ] Lose a puzzle; the groups are revealed
- [ ] **Weave** tab: submit a puzzle from account A, vote from account B
- [ ] Run the menu action again after midnight UTC (or temporarily change the day) to see the winning puzzle appear with "woven by u/…"
- [ ] Try the mobile app and dark mode
- [ ] The test subreddit has **user flair enabled**, otherwise streak/Weaver flair silently does nothing

## 5. Upload & submit

```powershell
npm run deploy      # type-check + lint + devvit upload
```

The app listing URL is `https://developers.reddit.com/apps/test1981san`. If you'd rather have it called `common-thread`, scaffold a new project with that name and copy this folder over it; the app name is what appears in the listing link.

Then fill in the Devpost form using `SUBMISSION.md`. You need: the text description, the app listing link, `README.md` (already in the repo root), a public test subreddit (fewer than 200 members), and a link to a post running the game. Optional but worthwhile: a <60 s demo video, a public repo, and the separate Developer Feedback survey.
