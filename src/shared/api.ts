import type { GuessResult, Status } from './engine.js';

// Wire types shared by the Hono server and the client.
// Optional fields are declared `?: T | undefined` so they satisfy exactOptionalPropertyTypes.

export type DayStats = {
  plays: number;
  solved: number;
  /** Winners bucketed by mistakes made: index 0 = flawless ... index 3 = three mistakes. */
  byMistakes: number[];
};

export type RevealedGroup = { index: number; thread: string; items: string[] };

export type InitResponse = {
  day: string;
  user: string;
  author?: string | undefined;
  tiles: string[];
  solved: RevealedGroup[];
  mistakes: number;
  maxMistakes: number;
  status: Status;
  guesses: number[][];
  streak: number;
  stats: DayStats;
  seconds?: number | undefined;
  rank?: number | undefined;
};

export type PeekResponse = {
  day: string;
  user: string;
  streak: number;
  stats: DayStats;
  status: 'new' | Status;
  author?: string | undefined;
};

export type GuessResponse = {
  result: GuessResult['kind'];
  reason?: string | undefined;
  repeat?: boolean | undefined;
  solved: RevealedGroup[];
  mistakes: number;
  status: Status;
  guesses: number[][];
  streak: number;
  seconds?: number | undefined;
  rank?: number | undefined;
  stats: DayStats;
};

export type SubmissionView = {
  id: string;
  author: string;
  votes: number;
  tiles: string[];
  mine: boolean;
  voted: boolean;
};

export type BoardRow = { rank: number; user: string; mistakes: number; seconds: number };

export type GuessRequest = { items: string[] };
export type VoteRequest = { id: string };
export type SubmitRequest = { groups: { thread: string; items: string[] }[] };

export type ShareResponse = { text: string; commented: boolean };
export type ErrorResponse = { error: string };
